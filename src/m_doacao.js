/* ====================== doação por Pix (aberta a todos; o registro fica no banco) ====================== */
/* Dados do Pix: vêm do banco (o Administrador Master altera na Administração); estes são o padrão se estiver sem internet */
const PIX_PADRAO={chave:'apoio@cifrasmart.com.br',nome:'ALESSANDRO M AMORIM',cidade:'CAMPO GRANDE',valores:[10,20,50]};
let PIX=Object.assign({},PIX_PADRAO,store.get('pixCfg',null)||{});
let pixLoad=null;
function pixOk(c){return c&&typeof c.chave==='string'&&c.chave&&typeof c.nome==='string'&&typeof c.cidade==='string'&&Array.isArray(c.valores)}
function loadPix(){return pixLoad||(pixLoad=(async()=>{try{const c=await be.pixConfig();if(pixOk(c)){PIX=c;store.set('pixCfg',c)}}catch(e){}finally{setTimeout(()=>pixLoad=null,60000)}return PIX})())}
/* EMV aceita só letras sem acento no nome e na cidade */
const semAcento=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9 .-]/g,'').replace(/\s+/g,' ').trim().toUpperCase();
const tituloNome=t=>String(t||'').toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase());
/* tipo da chave já gravada (formato normalizado) */
function tipoChave(k){k=String(k||'');
  if(k.includes('@'))return{tipo:'e-mail',chave:k};
  if(/^\+55\d{10,11}$/.test(k))return{tipo:'celular',chave:k};
  if(/^[0-9a-f-]{36}$/.test(k))return{tipo:'chave aleatória',chave:k};
  if(/^\d{11}$/.test(k))return{tipo:'CPF',chave:k};
  if(/^\d{14}$/.test(k))return{tipo:'CNPJ',chave:k};
  return null}
/* o que o Master digita → chave no formato do Pix (ou mensagem do problema) */
function normChave(tipo,t){t=String(t||'').trim();const n=t.replace(/\D/g,'');
  if(tipo==='email')return/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(t)&&t.length<=77?{chave:t.toLowerCase()}:{erro:'Digite um e-mail válido.'};
  if(tipo==='cpf')return n.length===11?{chave:n}:{erro:'O CPF tem 11 números.'};
  if(tipo==='cnpj')return n.length===14?{chave:n}:{erro:'O CNPJ tem 14 números.'};
  if(tipo==='cel'){const c=n.length>=12&&n.startsWith('55')?n:'55'+n;return/^55\d{10,11}$/.test(c)?{chave:'+'+c}:{erro:'Digite o celular com DDD, por exemplo (67) 99999-8888.'}}
  if(tipo==='evp')return/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)?{chave:t.toLowerCase()}:{erro:'A chave aleatória tem 36 caracteres, com hífens.'};
  return{erro:'Escolha o tipo da chave.'}}
const TIPO_COD={'e-mail':'email','CPF':'cpf','CNPJ':'cnpj','celular':'cel','chave aleatória':'evp'};
function chaveVisivel(k){const t=tipoChave(k);if(!t)return k;const c=t.chave;
  if(t.tipo==='CPF')return c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/,'$1.$2.$3-$4');
  if(t.tipo==='CNPJ')return c.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/,'$1.$2.$3/$4-$5');
  if(t.tipo==='celular')return c.replace(/^\+55(\d{2})(\d{4,5})(\d{4})$/,'($1) $2-$3');
  return c}
const lerValor=t=>{t=String(t||'').replace(/[^\d,.]/g,'');if(!t)return NaN;return Math.round(parseFloat(t.replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.'))*100)/100};
/* BR Code do Pix (padrão EMV do Banco Central): campos ID + tamanho + valor, fechados pelo CRC16 */
function pixCampo(id,v){return id+String(v.length).padStart(2,'0')+v}
function pixCRC(s){let c=0xFFFF;for(let i=0;i<s.length;i++){c^=s.charCodeAt(i)<<8;for(let j=0;j<8;j++)c=(c&0x8000)?((c<<1)^0x1021):(c<<1);c&=0xFFFF}return c.toString(16).toUpperCase().padStart(4,'0')}
function pixCodigo(valor,txid,cfg){
  const P=cfg||PIX;const p=pixCampo('00','01')+pixCampo('26',pixCampo('00','br.gov.bcb.pix')+pixCampo('01',P.chave))+pixCampo('52','0000')+pixCampo('53','986')+
    (valor?pixCampo('54',(+valor).toFixed(2)):'')+pixCampo('58','BR')+pixCampo('59',P.nome)+pixCampo('60',P.cidade)+pixCampo('62',pixCampo('05',txid))+'6304';
  return p+pixCRC(p);
}
function novoCodigoDoacao(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let s='CS';const r=new Uint32Array(6);crypto.getRandomValues(r);for(const x of r)s+=A[x%A.length];return s}
const brl=v=>(+v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
let qrLib=null;
function loadQR(){return qrLib||(qrLib=new Promise((ok,no)=>{if(window.qrcode)return ok(window.qrcode);const s=document.createElement('script');s.src='vendor/qrcode.min.js';s.onload=()=>ok(window.qrcode);s.onerror=()=>{qrLib=null;no(new Error('Não deu para carregar o QR Code. Use o código copia e cola.'))};document.head.appendChild(s)}))}
async function qrSVG(text){const q=(await loadQR())(0,'M');q.addData(text);q.make();return q.createSvgTag({cellSize:4,margin:3,scalable:true,alt:'QR Code do Pix'})}

async function openDonate(){
  if(navigator.onLine)await Promise.race([loadPix(),new Promise(r=>setTimeout(r,2500))]);
  const codigo=novoCodigoDoacao();let valor=0;
  openModal(mHead('Apoiar o Cifra Smart','Sua doação ajuda a manter o app no ar para todo o ministério.')+
    '<div class="don">'+
      '<p class="don-l">Escolha um valor</p>'+
      '<div class="don-vals" role="group" aria-label="Valor da doação">'+PIX.valores.map(v=>'<button type="button" class="chip" data-v="'+v+'">'+brl(v)+'</button>').join('')+
        '<label class="don-outro"><span>Outro valor</span><input id="dv" type="text" inputmode="decimal" autocomplete="off" maxlength="9" placeholder="R$ 0,00" aria-label="Outro valor em reais"></label></div>'+
      '<p class="don-h" id="dvh">Sem valor escolhido: você digita o valor no app do banco.</p>'+
      '<div class="don-qr" id="dqr" aria-live="polite"><p class="hint">Gerando QR Code…</p></div>'+
      '<div class="don-pix"><div><span>Recebedor</span><b>'+esc(tituloNome(PIX.nome))+'</b></div><div><span>Chave Pix ('+esc((tipoChave(PIX.chave)||{tipo:'chave'}).tipo)+')</span><b>'+esc(chaveVisivel(PIX.chave))+'</b></div><div><span>Código da doação</span><b>'+codigo+'</b></div></div>'+
      '<div class="btns"><button class="btn gold" id="dcp" type="button">'+IC.copy+' Copiar código Pix</button></div>'+
      '<details class="don-cc"><summary>Ver o código copia e cola</summary><textarea id="dcc" readonly rows="4" aria-label="Código Pix copia e cola"></textarea></details>'+
      '<form id="dfm" class="don-fm"><p class="don-l">Depois de fazer o Pix</p>'+
        (logged()?'<p class="hint">A doação fica registrada no seu nome ('+esc(PERFIL.nome||PERFIL.email||'')+').</p>':'<div class="field"><label for="dnm">Seu nome (opcional)</label><input id="dnm" maxlength="80" autocomplete="name"></div>')+
        '<div class="field"><label for="dms">Mensagem (opcional)</label><input id="dms" maxlength="300"></div>'+
        '<div id="dmsg" class="tp-m" role="alert" hidden></div>'+
        '<button class="btn" id="dok" type="submit">Já fiz a doação</button></form>'+
    '</div>',
  m=>{
    const refresh=async()=>{
      const cc=pixCodigo(valor,codigo);$('#dcc',m).value=cc;
      $('#dvh',m).textContent=valor?'Valor no QR Code: '+brl(valor)+'.':'Sem valor escolhido: você digita o valor no app do banco.';
      $$('.don-vals .chip',m).forEach(b=>b.classList.toggle('on',+b.dataset.v===valor&&!$('#dv',m).value));
      try{$('#dqr',m).innerHTML=await qrSVG(cc)}catch(e){$('#dqr',m).innerHTML='<p class="hint">'+esc(e.message)+'</p>'}
    };
    $$('.don-vals .chip',m).forEach(b=>b.onclick=()=>{$('#dv',m).value='';valor=+b.dataset.v;refresh()});
    $('#dv',m).oninput=e=>{const v=lerValor(e.target.value);valor=v>=1&&v<=100000?v:0;refresh()};
    $('#dcp',m).onclick=async()=>{
      const t=$('#dcc',m).value;let ok=false;
      /* referência de quem tocou em copiar (sem internet, só não registra) */
      if(navigator.onLine)be.doacaoCopiou({valor:valor||null,codigo}).catch(()=>{});
      try{await navigator.clipboard.writeText(t);ok=true}catch(e){}
      if(ok)toast('Código Pix copiado. Cole no app do seu banco, em Pix copia e cola.');
      else{const d=$('.don-cc',m);d.open=true;const ta=$('#dcc',m);ta.focus();ta.select();toast('Selecione o código e copie (Ctrl+C ou segurar e copiar).')}
    };
    $('#dfm',m).onsubmit=async e=>{
      e.preventDefault();const b=$('#dok',m),msg=$('#dmsg',m);msg.hidden=true;
      if(!navigator.onLine){msg.hidden=false;msg.textContent='Sem internet agora. Quando voltar a conexão, toque de novo em “Já fiz a doação”.';return}
      b.disabled=true;
      try{
        await be.doar({valor:valor||null,codigo,nome:$('#dnm',m)?$('#dnm',m).value:'',mensagem:$('#dms',m).value});
        const agora=new Date();
        $('.don',m).innerHTML='<div class="don-ok"><div class="don-ic">'+IC.heart+'</div><h4>Obrigado pela sua doação!</h4><p>Registramos'+(valor?' '+brl(valor):'')+' em '+agora.toLocaleDateString('pt-BR')+' às '+agora.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+', com o código <b>'+codigo+'</b>.</p><p class="hint">Deus abençoe a sua generosidade.</p><div class="btns"><button class="btn gold" type="button" id="dfe">Fechar</button></div></div>';
        $('#dfe',m).onclick=closeModal;
      }catch(err){b.disabled=false;msg.hidden=false;msg.textContent=errMsg(err)}
    };
    refresh();
  });
}

/* Administração: lista de doações (só Administrador Master) */
const DON_ST={copiou:['copiou o código','cop'],informada:['aguardando conferência',''],confirmada:['recebida','adm']};
let donFiltro='todas';
async function drawDonations(){
  const box=$('#dons');if(!box)return;
  let list=[];try{list=await be.doacoes()}catch(e){box.innerHTML='<p class="msg err">'+esc(errMsg(e))+'</p>';return}
  const by=st=>list.filter(d=>d.status===st),conf=by('confirmada'),pend=by('informada'),cop=by('copiou');
  const soma=a=>a.reduce((t,d)=>t+(+d.valor||0),0),n=(a,um,v)=>a.length+' '+(a.length===1?um:v);
  const quem=d=>d.usuario_id?(d.usuario_nome||d.usuario_email||'(conta sem nome)')+(d.usuario_email&&d.usuario_nome?' | '+d.usuario_email:''):(d.nome_informado?d.nome_informado+' (sem conta)':'Anônimo (sem conta)');
  const dt=x=>new Date(x).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
  const row=d=>{const st=DON_ST[d.status]||DON_ST.informada;
    const quando=d.status==='copiou'?'copiou em '+dt(d.copiado_em||d.criado_em):dt(d.informado_em||d.criado_em);
    return '<div class="u" data-did="'+d.id+'"><div><b>'+(d.valor?brl(d.valor):'valor não informado')+'</b> <span class="pill'+(st[1]?' '+st[1]:'')+'">'+st[0]+'</span>'+
    '<div class="e">'+esc([quando,quem(d),'código '+d.codigo].join(' | '))+'</div>'+
    (d.mensagem?'<div class="e">“'+esc(d.mensagem)+'”</div>':'')+'</div>'+
    '<div class="acts">'+(d.status==='confirmada'?'<button class="btn ghost" data-dc="0">Desfazer</button>':'<button class="btn gold" data-dc="1">Confirmar recebimento</button>')+'</div></div>'};
  const FIL=[['todas','Todas',list],['informada','Aguardando',pend],['confirmada','Recebidas',conf],['copiou','Só copiaram',cop]];
  if(!FIL.some(f=>f[0]===donFiltro))donFiltro='todas';
  const vis=FIL.find(f=>f[0]===donFiltro)[2];
  box.innerHTML='<p class="hint">O dinheiro cai na conta da chave Pix '+esc(chaveVisivel(PIX.chave))+'. Confira no extrato pelo <b>código da doação</b> (vai junto no Pix) e marque como recebida. “Copiou o código” é só a referência de quem tocou no botão: quem paga lendo o QR Code só aparece se tocar em “Já fiz a doação”.</p>'+
    '<div class="don-sum"><div><span>Recebidas</span><b>'+brl(soma(conf))+'</b><small>'+n(conf,'doação','doações')+'</small></div><div><span>Aguardando conferência</span><b>'+brl(soma(pend))+'</b><small>'+n(pend,'doação','doações')+'</small></div><div><span>Copiaram o código</span><b>'+cop.length+'</b><small>sem informar a doação</small></div></div>'+
    (list.length?'<div class="don-fil" role="group" aria-label="Mostrar">'+FIL.map(f=>'<button type="button" class="chip'+(f[0]===donFiltro?' on':'')+'" data-df="'+f[0]+'" aria-pressed="'+(f[0]===donFiltro)+'">'+f[1]+' ('+f[2].length+')</button>').join('')+'</div>':'')+
    (vis.length?vis.map(row).join(''):'<p class="hint">'+(list.length?'Nada nesta situação.':'Nenhuma doação registrada ainda.')+'</p>');
  $$('#dons [data-df]').forEach(b=>b.onclick=()=>{donFiltro=b.dataset.df;drawDonations()});
  $$('#dons [data-did]').forEach(el=>{const d=list.find(x=>x.id===el.dataset.did);const b=$('[data-dc]',el);
    b.onclick=async()=>{b.disabled=true;try{await be.confirmarDoacao(d.id,b.dataset.dc==='1');toast(b.dataset.dc==='1'?'Doação marcada como recebida':'Confirmação desfeita');await drawDonations();refreshAdminCounts()}catch(e){b.disabled=false;toast(errMsg(e))}};
  });
}

/* Administração: dados do Pix (só Administrador Master) */
async function drawPixConfig(){
  const box=$('#pixcfg');if(!box)return;
  pixLoad=null;await loadPix();
  const t=tipoChave(PIX.chave)||{tipo:'e-mail'};const cod=TIPO_COD[t.tipo]||'email';
  const opt=(v,l)=>'<option value="'+v+'"'+(v===cod?' selected':'')+'>'+l+'</option>';
  box.innerHTML='<form id="pxf" class="pxf" novalidate><p class="hint">Estes dados aparecem na tela “Apoiar o Cifra Smart” e vão dentro do QR Code. A chave precisa estar cadastrada no seu banco.</p>'+
    '<div class="pxg"><div class="field"><label for="pxt">Tipo da chave</label><select id="pxt">'+opt('email','E-mail')+opt('cpf','CPF')+opt('cnpj','CNPJ')+opt('cel','Celular')+opt('evp','Chave aleatória')+'</select></div>'+
    '<div class="field"><label for="pxk">Chave Pix</label><input id="pxk" autocomplete="off" spellcheck="false" maxlength="77" value="'+esc(chaveVisivel(PIX.chave))+'"></div>'+
    '<div class="field"><label for="pxn">Nome do recebedor <small>(até 25 letras)</small></label><input id="pxn" maxlength="40" autocomplete="off" value="'+esc(PIX.nome)+'"></div>'+
    '<div class="field"><label for="pxc">Cidade <small>(até 15 letras)</small></label><input id="pxc" maxlength="30" autocomplete="off" value="'+esc(PIX.cidade)+'"></div>'+
    '<div class="field"><label for="pxv">Valores sugeridos <small>(separe com ponto e vírgula; até 6)</small></label><input id="pxv" autocomplete="off" inputmode="decimal" value="'+esc(PIX.valores.map(v=>String(v).replace('.',',')).join('; '))+'"></div></div>'+
    '<p class="hint">O campo de valor aberto continua na tela de doação, junto com os valores sugeridos.</p>'+
    '<div id="pxm" class="tp-m" role="alert" hidden></div>'+
    '<div class="btns"><button type="button" class="btn ghost" id="pxq">Testar QR Code</button><button class="btn gold" id="pxs">Salvar dados do Pix</button></div>'+
    '<div id="pxp" class="pxp" hidden></div></form>';
  const ler=()=>{const msg=[];const k=normChave($('#pxt').value,$('#pxk').value);if(k.erro)msg.push(k.erro);
    const nome=semAcento($('#pxn').value),cidade=semAcento($('#pxc').value);
    if(nome.length<3)msg.push('Digite o nome do recebedor.');else if(nome.length>25)msg.push('O nome do recebedor passa de 25 letras. Abrevie, por exemplo ALESSANDRO M AMORIM.');
    if(cidade.length<2)msg.push('Digite a cidade.');else if(cidade.length>15)msg.push('A cidade passa de 15 letras. Abrevie.');
    const partes=$('#pxv').value.split(/;|\n/).map(x=>x.trim()).filter(Boolean),vals=[];
    for(const x of partes){const v=lerValor(x);if(!(v>=1&&v<=100000)){msg.push('Valor sugerido inválido: '+x+'. Use valores entre R$ 1 e R$ 100.000.');break}if(!vals.includes(v))vals.push(v)}
    if(vals.length>6)msg.push('Use no máximo 6 valores sugeridos.');
    vals.sort((a,b)=>a-b);
    return{msg,cfg:{chave:k.chave,nome,cidade,valores:vals}}};
  const erro=m=>{const e=$('#pxm');e.hidden=!m.length;e.innerHTML=m.map(esc).join('<br>')};
  $('#pxt').onchange=()=>{$('#pxk').value='';$('#pxk').focus()};
  $('#pxq').onclick=async()=>{const r=ler();erro(r.msg);if(r.msg.length)return;const p=$('#pxp');p.hidden=false;
    const cc=pixCodigo(r.cfg.valores[0]||0,'CSTESTE',r.cfg);
    p.innerHTML='<p class="hint">Leia com o app do seu banco <b>sem pagar</b>: confira se aparecem o seu nome e a chave '+esc(chaveVisivel(r.cfg.chave))+(r.cfg.valores[0]?' e o valor '+brl(r.cfg.valores[0]):'')+'.</p><div class="don-qr"><p class="hint">Gerando QR Code…</p></div>';
    try{$('.don-qr',p).innerHTML=await qrSVG(cc)}catch(e){$('.don-qr',p).innerHTML='<p class="hint">'+esc(e.message)+'</p>'}};
  $('#pxf').onsubmit=async e=>{e.preventDefault();const r=ler();erro(r.msg);if(r.msg.length)return;
    if(!navigator.onLine){erro(['Sem internet agora. Tente de novo quando a conexão voltar.']);return}
    const b=$('#pxs');b.disabled=true;
    try{const c=await be.salvarPix(r.cfg);if(pixOk(c)){PIX=c;store.set('pixCfg',c)}toast('Dados do Pix salvos. A tela de doação já usa a chave '+chaveVisivel(PIX.chave)+'.');drawPixConfig();drawDonations()}
    catch(err){b.disabled=false;erro([errMsg(err)])}};
}
