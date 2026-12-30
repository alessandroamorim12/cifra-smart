/* ====================== registro de eventos (só Administrador Master) ====================== */
function deviceName(){
  const u=navigator.userAgent||'';
  const so=/Android/i.test(u)?'Android':/iPhone|iPad|iPod/i.test(u)?'iPhone/iPad':/Windows/i.test(u)?'Windows':/Mac OS/i.test(u)?'Mac':/Linux/i.test(u)?'Linux':'outro';
  const nav=/Edg\//.test(u)?'Edge':/OPR\//.test(u)?'Opera':/Chrome\//.test(u)?'Chrome':/Firefox\//.test(u)?'Firefox':/Safari\//.test(u)?'Safari':'navegador';
  const app=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)?' (app instalado)':'';
  return so+', '+nav+app;
}
const EV={
  conta_criada:['Criou a conta','conta'],login:['Entrou no app','conta'],logout:['Saiu do app','conta'],senha_alterada:['Trocou a senha','conta'],
  perfil_alterado:['Mudou o perfil','conta'],usuario_bloqueado:['Bloqueou acesso','conta'],usuario_reativado:['Reativou acesso','conta'],
  musica_incluida:['Incluiu música','musica'],musica_editada:['Editou música','musica'],musica_validada:['Validou música','musica'],
  musica_recusada:['Recusou música','musica'],musica_excluida:['Excluiu música','musica'],musica_restaurada:['Restaurou música','musica'],musica_apagada:['Apagou música','musica'],
  sugestao_enviada:['Sugeriu correção','musica'],sugestao_aplicada:['Aplicou sugestão','musica'],sugestao_descartada:['Descartou sugestão','musica'],sugestao_cancelada:['Cancelou a própria sugestão','musica'],
  repertorio_criado:['Criou repertório','repertorio'],repertorio_alterado:['Alterou repertório','repertorio'],tom_repertorio_alterado:['Mudou o tom no repertório','repertorio'],tons_repertorio_bloqueados:['Tentou mudar tom travado','repertorio'],repertorio_renomeado:['Renomeou repertório','repertorio'],
  repertorio_excluido:['Excluiu repertório','repertorio'],repertorio_recebido:['Entrou num repertório pelo link','repertorio'],repertorio_saiu:['Saiu de um repertório','repertorio'],
  participante_removido:['Removeu participante','repertorio'],compartilhamento_encerrado:['Parou de compartilhar','repertorio'],
  audio_enviado:['Enviou áudio','musica'],audio_apagado:['Apagou áudio','musica'],rotulo_criado:['Criou rótulo','rotulo'],rotulo_apagado:['Apagou rótulo','rotulo'],
  compositores_buscados:['Buscou compositores na internet','musica'],compositores_importados:['Importou compositores de planilha','musica'],
  doacao_copiou:['Copiou o código Pix','doacao'],doacao_informada:['Informou uma doação','doacao'],pix_config_alterada:['Alterou os dados do Pix','doacao'],doacao_confirmada:['Confirmou o recebimento de uma doação','doacao'],doacao_desmarcada:['Desfez a confirmação de uma doação','doacao']
};
const EV_GRUPOS=[['','Todas as ações'],['acesso','Contas e acessos',['conta_criada','login','logout']],['perfil','Perfis e bloqueios',['perfil_alterado','usuario_bloqueado','usuario_reativado']],
  ['musica','Músicas',['compositores_buscados','compositores_importados','musica_incluida','musica_editada','musica_excluida','musica_restaurada','musica_apagada','audio_enviado','audio_apagado','rotulo_criado','rotulo_apagado']],
  ['aval','Validações e sugestões',['musica_validada','musica_recusada','sugestao_enviada','sugestao_aplicada','sugestao_descartada','sugestao_cancelada']],
  ['rep','Repertórios',['repertorio_criado','repertorio_alterado','tom_repertorio_alterado','tons_repertorio_bloqueados','repertorio_renomeado','repertorio_excluido','repertorio_recebido','repertorio_saiu','participante_removido','compartilhamento_encerrado']],['doacao','Doações',['doacao_copiou','doacao_informada','doacao_confirmada','doacao_desmarcada','pix_config_alterada']]];
const evState={periodo:'7',grupo:'',usuario:'',q:''};
function evDetail(e){
  const d=e.detalhes||{},P=x=>PAPEL[x]||x;const out=[];
  if(e.acao==='perfil_alterado')out.push(P(d.de)+' → '+P(d.para));
  if(d.dispositivo)out.push(d.dispositivo);
  if(e.acao==='pix_config_alterada'){const a=d.antes||{},b=d.depois||{};['chave','nome','cidade'].forEach(k=>{if(a[k]!==b[k])out.push(({chave:'Chave',nome:'Recebedor',cidade:'Cidade'})[k]+': '+(a[k]||'—')+' → '+(b[k]||'—'))});if(JSON.stringify(a.valores)!==JSON.stringify(b.valores))out.push('Valores: '+(a.valores||[]).map(brl).join(', ')+' → '+(b.valores||[]).map(brl).join(', '))}
  if(/^doacao_/.test(e.acao))out.push((d.valor?brl(d.valor):'valor não informado')+(d.codigo?' | código '+d.codigo:''));
  if(d.situacao)out.push(d.situacao==='avaliacao'?'entrou em avaliação':'já validada');
  if(d.campos)out.push('mudou: '+d.campos.join(', '));
  if('bpm_depois' in d||'compasso_depois' in d)out.push('andamento: '+(d.bpm_antes?d.bpm_antes+' BPM':'sem')+(d.compasso_antes?' '+d.compasso_antes:'')+' → '+(d.bpm_depois?d.bpm_depois+' BPM':'sem')+(d.compasso_depois?' '+d.compasso_depois:''));
  if(d.titulo_antes)out.push('antes: “'+d.titulo_antes+'”');
  if(d.nome_antes)out.push('antes: “'+d.nome_antes+'”');
  if(d.musicas!=null&&/^repertorio_(alterado|criado)$/.test(e.acao))out.push(d.musicas+' música'+(d.musicas==1?'':'s')+(d.alteracoes>1?', '+d.alteracoes+' alterações seguidas':''));
  if(e.acao==='tom_repertorio_alterado'&&d.mudancas)out.push(d.mudancas.map(m=>m.musica+': '+(m.tom_antes||'?')+(m.capo_antes?' capo '+m.capo_antes:'')+' → '+(m.tom_depois||'?')+(m.capo_depois?' capo '+m.capo_depois:'')).join('; '));
  if(e.acao==='tons_repertorio_bloqueados'&&d.musicas_mantidas)out.push(d.musicas_mantidas+' tom(ns) mantido(s): só quem criou o repertório muda');
  if(d.autor)out.push('sugestão de '+d.autor);
  if(d.enviada_por)out.push('enviada por '+d.enviada_por);
  if(d.rotulos_apagados&&d.rotulos_apagados.length)out.push('rótulos apagados: '+d.rotulos_apagados.join(', '));
  if(d.repertorios_afetados)out.push('saiu de '+d.repertorios_afetados+' repertório(s)');
  if(d.participante)out.push(d.participante);
  if(d.participantes_removidos!=null)out.push(d.participantes_removidos+' participante(s) perderam o acesso');
  if(d.arquivo)out.push(d.arquivo);
  if(d.verificadas!=null)out.push(d.verificadas+' verificadas, '+d.encontradas+' encontradas');
  if(d.fonte&&d.atualizadas!=null)out.push(d.atualizadas+' músicas, de '+d.fonte);
  if(d.perfil&&e.acao==='conta_criada')out.push('entrou como '+P(d.perfil));
  if(d.registro)out.push(d.registro);
  return out.join(' | ');
}
function fmtWhen(iso){const d=new Date(iso);return d.toLocaleDateString('pt-BR')+' '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}
async function viewEvents(){
  view.innerHTML='<div class="page-pad evpage"><a class="backlnk" href="#/admin">'+IC.back+' Administração</a><h2 class="view">Registro de eventos</h2>'+
    '<p class="hint">Tudo o que foi feito no app: quem fez (conta), a ação, data e hora. O registro é gravado pelo próprio banco de dados e só o Administrador Master consegue ver.</p>'+
    '<div class="evfil"><div class="search"><input id="evq" type="search" placeholder="Filtrar por pessoa, e-mail, música, repertório…" aria-label="Filtrar eventos" autocomplete="off"></div>'+
    '<select id="evp" aria-label="Período"><option value="1">Hoje</option><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="">Tudo</option></select>'+
    '<select id="evg" aria-label="Tipo de ação">'+EV_GRUPOS.map(g=>'<option value="'+g[0]+'">'+g[1]+'</option>').join('')+'</select>'+
    '<select id="evu" aria-label="Pessoa"><option value="">Todas as pessoas</option></select>'+
    '<button class="btn ghost" id="evx">Exportar planilha (.csv)</button></div>'+
    '<p class="hint" id="evn"></p><div id="evl" class="evlist"><p class="hint">Carregando…</p></div><div class="btns"><button class="btn" id="evm" hidden>Carregar mais</button></div></div>';
  $('#evp').value=evState.periodo;$('#evg').value=evState.grupo;$('#evq').value=evState.q;
  let rows=[],end=false;
  try{const ps=await be.perfis();ps.sort((a,b)=>(a.nome||a.email||'').localeCompare(b.nome||b.email||''));$('#evu').innerHTML+=ps.map(p=>'<option value="'+p.id+'">'+esc(p.nome||p.email)+'</option>').join('');$('#evu').value=evState.usuario}catch(e){}
  const filt=()=>{const g=EV_GRUPOS.find(x=>x[0]===evState.grupo);const f={limit:200,acao:g&&g[2]?g[2]:null,usuario:evState.usuario||null};
    if(evState.periodo){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(+evState.periodo-1));f.since=d.toISOString()}return f};
  const draw=()=>{
    const ws=norm(evState.q).split(/\s+/).filter(Boolean);
    const vis=rows.filter(e=>!ws.length||ws.every(w=>norm([e.usuario_nome,e.usuario_email,(EV[e.acao]||[e.acao])[0],e.alvo_nome,evDetail(e)].join(' ')).includes(w)));
    $('#evn').textContent=vis.length+' evento'+(vis.length===1?'':'s')+(ws.length?' (de '+rows.length+' carregados)':'')+(end?'':' | há mais antigos');
    let lastDay='';
    $('#evl').innerHTML=vis.length?vis.map(e=>{const day=new Date(e.quando).toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
      const hd=day!==lastDay?'<h4 class="evday">'+esc(day)+'</h4>':'';lastDay=day;const lab=EV[e.acao]||[e.acao,''];
      return hd+'<div class="ev ev-'+lab[1]+'"><time>'+new Date(e.quando).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'})+'</time>'+
        '<div class="evw"><b>'+esc(e.usuario_nome||e.usuario_email||'sistema')+'</b>'+(e.usuario_nome&&e.usuario_email?'<small>'+esc(e.usuario_email)+'</small>':'')+'</div>'+
        '<div class="eva"><span class="evt">'+esc(lab[0])+'</span>'+(e.alvo_nome&&(e.alvo_tipo!=='conta'||e.alvo_id!==e.usuario_id)?' <span class="evo">'+esc(e.alvo_nome)+'</span>':'')+
        (evDetail(e)?'<small>'+esc(evDetail(e))+'</small>':'')+'</div></div>'}).join(''):'<p class="hint">Nenhum evento neste filtro.</p>';
    $('#evm').hidden=end;
  };
  const load=async more=>{
    try{const f=filt();if(more&&rows.length)f.before=rows[rows.length-1].quando;const r=await be.events(f);end=r.length<f.limit;rows=more?rows.concat(r):r;draw()}
    catch(e){$('#evl').innerHTML='<p class="msg err">'+esc(errMsg(e))+'</p>'}
  };
  $('#evq').oninput=e=>{evState.q=e.target.value;draw()};
  $('#evp').onchange=e=>{evState.periodo=e.target.value;load()};
  $('#evg').onchange=e=>{evState.grupo=e.target.value;load()};
  $('#evu').onchange=e=>{evState.usuario=e.target.value;load()};
  $('#evm').onclick=()=>load(true);
  $('#evx').onclick=()=>{const c=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
    const lines=[['Data','Hora','Nome','Login (e-mail)','Ação','Sobre','Detalhes'].map(c).join(';')].concat(rows.map(e=>{const d=new Date(e.quando);return[d.toLocaleDateString('pt-BR'),d.toLocaleTimeString('pt-BR'),e.usuario_nome,e.usuario_email,(EV[e.acao]||[e.acao])[0],e.alvo_nome,evDetail(e)].map(c).join(';')}));
    download('cifra-smart-eventos-'+today()+'.csv','\ufeff'+lines.join('\r\n'),'text/csv;charset=utf-8')};
  load();
}
