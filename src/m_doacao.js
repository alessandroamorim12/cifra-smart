/* ====================== doação por Pix (aberta a todos; o registro fica no banco) ====================== */
const PIX={chave:'cifrasmart26@gmail.com',nome:'ALESSANDRO M AMORIM',cidade:'CAMPO GRANDE',valores:[10,20,50]};
/* BR Code do Pix (padrão EMV do Banco Central): campos ID + tamanho + valor, fechados pelo CRC16 */
function pixCampo(id,v){return id+String(v.length).padStart(2,'0')+v}
function pixCRC(s){let c=0xFFFF;for(let i=0;i<s.length;i++){c^=s.charCodeAt(i)<<8;for(let j=0;j<8;j++)c=(c&0x8000)?((c<<1)^0x1021):(c<<1);c&=0xFFFF}return c.toString(16).toUpperCase().padStart(4,'0')}
function pixCodigo(valor,txid){
  const p=pixCampo('00','01')+pixCampo('26',pixCampo('00','br.gov.bcb.pix')+pixCampo('01',PIX.chave))+pixCampo('52','0000')+pixCampo('53','986')+
    (valor?pixCampo('54',(+valor).toFixed(2)):'')+pixCampo('58','BR')+pixCampo('59',PIX.nome)+pixCampo('60',PIX.cidade)+pixCampo('62',pixCampo('05',txid))+'6304';
  return p+pixCRC(p);
}
function novoCodigoDoacao(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let s='CS';const r=new Uint32Array(6);crypto.getRandomValues(r);for(const x of r)s+=A[x%A.length];return s}
const brl=v=>(+v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
let qrLib=null;
function loadQR(){return qrLib||(qrLib=new Promise((ok,no)=>{if(window.qrcode)return ok(window.qrcode);const s=document.createElement('script');s.src='vendor/qrcode.min.js';s.onload=()=>ok(window.qrcode);s.onerror=()=>{qrLib=null;no(new Error('Não deu para carregar o QR Code. Use o código copia e cola.'))};document.head.appendChild(s)}))}
async function qrSVG(text){const q=(await loadQR())(0,'M');q.addData(text);q.make();return q.createSvgTag({cellSize:4,margin:3,scalable:true,alt:'QR Code do Pix'})}

function openDonate(){
  const codigo=novoCodigoDoacao();let valor=0;
  openModal(mHead('Apoiar o Cifra Smart','Sua doação ajuda a manter o app no ar para todo o ministério.')+
    '<div class="don">'+
      '<p class="don-l">Escolha um valor</p>'+
      '<div class="don-vals" role="group" aria-label="Valor da doação">'+PIX.valores.map(v=>'<button type="button" class="chip" data-v="'+v+'">'+brl(v)+'</button>').join('')+
        '<label class="don-outro"><span>Outro valor</span><input id="dv" type="text" inputmode="decimal" autocomplete="off" maxlength="9" placeholder="R$ 0,00" aria-label="Outro valor em reais"></label></div>'+
      '<p class="don-h" id="dvh">Sem valor escolhido: você digita o valor no app do banco.</p>'+
      '<div class="don-qr" id="dqr" aria-live="polite"><p class="hint">Gerando QR Code…</p></div>'+
      '<div class="don-pix"><div><span>Recebedor</span><b>Alessandro M Amorim</b></div><div><span>Chave Pix (e-mail)</span><b>'+esc(PIX.chave)+'</b></div><div><span>Código da doação</span><b>'+codigo+'</b></div></div>'+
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
    $('#dv',m).oninput=e=>{const t=String(e.target.value).replace(/[^\d,.]/g,'');const v=Math.round(parseFloat(t.replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.'))*100)/100;valor=v>=1&&v<=100000?v:0;refresh()};
    $('#dcp',m).onclick=async()=>{
      const t=$('#dcc',m).value;let ok=false;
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
async function drawDonations(){
  const box=$('#dons');if(!box)return;
  let list=[];try{list=await be.doacoes()}catch(e){box.innerHTML='<p class="msg err">'+esc(errMsg(e))+'</p>';return}
  const conf=list.filter(d=>d.status==='confirmada'),pend=list.filter(d=>d.status!=='confirmada');
  const soma=a=>a.reduce((t,d)=>t+(+d.valor||0),0);
  const quem=d=>d.usuario_id?(d.usuario_nome||d.usuario_email||'(conta sem nome)')+(d.usuario_email&&d.usuario_nome?' | '+d.usuario_email:''):(d.nome_informado?d.nome_informado+' (sem conta)':'Anônimo (sem conta)');
  const row=d=>'<div class="u" data-did="'+d.id+'"><div><b>'+(d.valor?brl(d.valor):'valor não informado')+'</b> <span class="pill'+(d.status==='confirmada'?' adm':'')+'">'+(d.status==='confirmada'?'recebida':'aguardando conferência')+'</span>'+
    '<div class="e">'+esc([new Date(d.criado_em).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}),quem(d),'código '+d.codigo].join(' | '))+'</div>'+
    (d.mensagem?'<div class="e">“'+esc(d.mensagem)+'”</div>':'')+'</div>'+
    '<div class="acts">'+(d.status==='confirmada'?'<button class="btn ghost" data-dc="0">Desfazer</button>':'<button class="btn gold" data-dc="1">Confirmar recebimento</button>')+'</div></div>';
  box.innerHTML='<p class="hint">Quem doa informa no app; o dinheiro cai na conta da chave '+esc(PIX.chave)+'. Confira no extrato pelo <b>código da doação</b> (vai no Pix) e marque como recebida.</p>'+
    '<div class="don-sum"><div><span>Recebidas</span><b>'+brl(soma(conf))+'</b><small>'+conf.length+' doaç'+(conf.length===1?'ão':'ões')+'</small></div><div><span>Aguardando conferência</span><b>'+brl(soma(pend))+'</b><small>'+pend.length+' doaç'+(pend.length===1?'ão':'ões')+'</small></div></div>'+
    (list.length?list.map(row).join(''):'<p class="hint">Nenhuma doação registrada ainda.</p>');
  $$('#dons [data-did]').forEach(el=>{const d=list.find(x=>x.id===el.dataset.did);const b=$('[data-dc]',el);
    b.onclick=async()=>{b.disabled=true;try{await be.confirmarDoacao(d.id,b.dataset.dc==='1');toast(b.dataset.dc==='1'?'Doação marcada como recebida':'Confirmação desfeita');await drawDonations();refreshAdminCounts()}catch(e){b.disabled=false;toast(errMsg(e))}};
  });
}
