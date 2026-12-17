/* ====================== sugestões para o aplicativo (fórum) ====================== */
const F_TIPO={ideia:'Ideia',problema:'Problema',pergunta:'Pergunta'};
const F_SIT={nova:'Nova',analise:'Em análise',planejada:'Planejada',feita:'Feita',recusada:'Não será feita'};
const F_ABERTAS=['nova','analise','planejada'];
let forumState={q:'',tipo:'',sit:'abertas',ord:'apoio'},forumCache=null,forumVotes=new Set();
function fAgo(iso){const d=new Date(iso),s=(Date.now()-d)/1000;if(s<60)return'agora';if(s<3600)return'há '+Math.floor(s/60)+' min';if(s<86400)return'há '+Math.floor(s/3600)+' h';if(s<86400*7){const n=Math.floor(s/86400);return'há '+n+' dia'+(n>1?'s':'')}return d.toLocaleDateString('pt-BR')}
function fChips(t){return'<span class="fchip t-'+t.tipo+'">'+F_TIPO[t.tipo]+'</span><span class="fchip s-'+t.sit+'">'+F_SIT[t.sit]+'</span>'+(t.hid?'<span class="fchip s-oculto">Oculto</span>':'')}
function fVoteBtn(t){const on=forumVotes.has(t.id);return'<button class="fvote'+(on?' on':'')+'" data-v="'+t.id+'" aria-pressed="'+on+'" aria-label="'+(on?'Retirar apoio':'Apoiar')+': '+esc(t.t)+'"><span class="ar">▲</span><b>'+t.votes+'</b><small>'+(on?'apoiado':'apoiar')+'</small></button>'}
async function fVote(id,after){
  if(needLogin('apoiar sugestões'))return;
  const t=(forumCache||[]).find(x=>x.id===id);const on=!forumVotes.has(id);
  on?forumVotes.add(id):forumVotes.delete(id);if(t)t.votes+=on?1:-1;after();
  try{await be.vote(id,on)}catch(e){on?forumVotes.delete(id):forumVotes.add(id);if(t)t.votes-=on?1:-1;after();toast(errMsg(e))}
}
async function loadForum(){
  const [ts,vs]=await Promise.all([be.topics(),logged()?be.myVotes().catch(()=>[]):Promise.resolve([])]);
  forumCache=ts;forumVotes=new Set(vs);return ts;
}
function viewForum(){
  view.innerHTML='<div class="page-pad forum"><h2 class="view">Sugestões para o app</h2>'+
    '<p class="hint" style="margin-top:-6px">Ideias, problemas e perguntas sobre o Cifra Smart. Apoie o que você também quer: os administradores respondem e mostram em que pé está.</p>'+
    '<div class="adm-top"><button class="btn gold" id="fnew">Nova sugestão</button></div>'+
    '<div class="search"><input id="fq" type="search" placeholder="Buscar nas sugestões" aria-label="Buscar nas sugestões" autocomplete="off" value="'+esc(forumState.q)+'"></div>'+
    '<div class="fbar"><div class="chips" role="tablist" aria-label="Tipo">'+[['','Todas'],['ideia','Ideias'],['problema','Problemas'],['pergunta','Perguntas']].map(([k,l])=>'<button class="chip'+(forumState.tipo===k?' on':'')+'" data-tp="'+k+'" role="tab" aria-selected="'+(forumState.tipo===k)+'">'+l+'</button>').join('')+'</div>'+
    '<div class="fsel"><label><span class="sr">Situação</span><select id="fsit"><option value="abertas">Em aberto</option><option value="feita">Feitas</option><option value="recusada">Não serão feitas</option><option value="">Todas</option></select></label>'+
    '<label><span class="sr">Ordenar</span><select id="ford"><option value="apoio">Mais apoiadas</option><option value="recente">Mais recentes</option><option value="ativa">Com atividade recente</option></select></label></div></div>'+
    '<ul class="flist" id="fl"><li class="hint">Carregando…</li></ul></div>';
  $('#fsit').value=forumState.sit;$('#ford').value=forumState.ord;
  const draw=()=>{
    const el=$('#fl');if(!el)return;
    if(!forumCache){el.innerHTML='<li class="empty">'+(navigator.onLine?'Carregando…':'As sugestões precisam de internet. Conecte-se para ver e participar.')+'</li>';return}
    const ws=norm(forumState.q).split(/\s+/).filter(Boolean);
    let list=forumCache.filter(t=>(!forumState.tipo||t.tipo===forumState.tipo)&&(!forumState.sit||(forumState.sit==='abertas'?F_ABERTAS.includes(t.sit):t.sit===forumState.sit))&&(!ws.length||ws.every(w=>norm(t.t+' '+t.txt+' '+t.byName).includes(w))));
    const o=forumState.ord;list.sort(o==='recente'?(a,b)=>b.at.localeCompare(a.at):o==='ativa'?(a,b)=>b.upd.localeCompare(a.upd):(a,b)=>b.votes-a.votes||b.at.localeCompare(a.at));
    el.innerHTML=list.length?list.map(t=>'<li class="ftopic">'+fVoteBtn(t)+'<a href="#/sugestoes/'+t.id+'"><span class="ft">'+esc(t.t)+'</span><span class="fm">'+fChips(t)+'<span>'+esc(t.byName||'Alguém da equipe')+', '+fAgo(t.at)+'</span>'+(t.ncom?'<span class="fc">'+t.ncom+' comentário'+(t.ncom>1?'s':'')+'</span>':'')+(t.resp?'<span class="fr">respondida</span>':'')+'</span></a></li>').join(''):
      '<li class="empty">'+(forumCache.length?'Nada com esses filtros.':'Ainda não há sugestões. Que tal a primeira? Conte o que facilitaria o uso do app no dia a dia do ministério.')+'</li>';
    $$('[data-v]',el).forEach(b=>b.onclick=()=>fVote(b.dataset.v,draw));
  };
  $$('[data-tp]').forEach(b=>b.onclick=()=>{forumState.tipo=b.dataset.tp;$$('[data-tp]').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-selected',x===b)});draw()});
  $('#fq').oninput=e=>{forumState.q=e.target.value;draw()};
  $('#fsit').onchange=e=>{forumState.sit=e.target.value;draw()};
  $('#ford').onchange=e=>{forumState.ord=e.target.value;draw()};
  $('#fnew').onclick=()=>{if(needLogin('enviar sugestões'))return;openTopicForm(null)};
  draw();
  if(navigator.onLine&&be)loadForum().then(draw).catch(e=>{const el=$('#fl');if(el)el.innerHTML='<li class="empty">Não foi possível carregar: '+esc(errMsg(e))+'</li>'});
}
function openTopicForm(t){
  const tp=t?t.tipo:'ideia';
  openModal('<h3>'+(t?'Editar sugestão':'Nova sugestão')+'</h3>'+
    '<div class="field"><span class="lb">Tipo</span><div class="chips segs" role="radiogroup">'+Object.entries(F_TIPO).map(([k,l])=>'<button class="chip'+(k===tp?' on':'')+'" data-k="'+k+'" role="radio" aria-checked="'+(k===tp)+'">'+l+'</button>').join('')+'</div></div>'+
    '<div class="field"><label for="ftt">Título</label><input id="ftt" maxlength="140" value="'+esc(t?t.t:'')+'" placeholder="Em uma frase: o que você quer ou o que aconteceu"></div>'+
    '<div class="field"><label for="ftx">Detalhes</label><textarea id="ftx" rows="6" maxlength="4000" placeholder="Para um problema: em qual tela, o que você fez e o que apareceu. Para uma ideia: em que momento ela ajudaria.">'+esc(t?t.txt:'')+'</textarea></div>'+
    '<div class="btns"><button class="btn gold" id="fok">'+(t?'Salvar':'Publicar sugestão')+'</button><button class="btn ghost" id="fcx">Cancelar</button></div>',
  m=>{let k=tp;$$('[data-k]',m).forEach(b=>b.onclick=()=>{k=b.dataset.k;$$('[data-k]',m).forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-checked',x===b)})});
    $('#fcx',m).onclick=closeModal;$('#ftt',m).focus();
    $('#fok',m).onclick=async()=>{const titulo=$('#ftt',m).value.trim(),texto=$('#ftx',m).value.trim();if(titulo.length<3){toast('Escreva um título com pelo menos 3 letras');$('#ftt',m).focus();return}
      $('#fok',m).disabled=true;
      try{if(t){const n=await be.editTopic(t.id,{tipo:k,titulo,texto});closeModal();toast('Sugestão salva');viewTopic(n.id)}
        else{const n=await be.newTopic({tipo:k,titulo,texto});if(forumCache)forumCache.unshift(n);closeModal();toast('Sugestão publicada');location.hash='#/sugestoes/'+n.id}}
      catch(e){$('#fok',m).disabled=false;toast(errMsg(e))}};
  });
}
async function viewTopic(id){
  view.innerHTML='<div class="page-pad forum"><a class="backlnk" href="#/sugestoes">'+IC.back+' Sugestões</a><div id="ftop"><p class="hint">Carregando…</p></div></div>';
  if(!navigator.onLine||!be){$('#ftop').innerHTML='<p class="empty">As sugestões precisam de internet.</p>';return}
  let t,cs;
  try{[t,cs]=await Promise.all([be.topic(id),be.comments(id)]);if(logged()&&!forumCache)forumVotes=new Set(await be.myVotes().catch(()=>[]))}
  catch(e){$('#ftop').innerHTML='<p class="empty">Não foi possível carregar: '+esc(errMsg(e))+'</p>';return}
  const box=$('#ftop');if(!box)return;
  if(!t){box.innerHTML='<p class="empty">Esta sugestão não existe mais.</p>';return}
  if(forumCache){const i=forumCache.findIndex(x=>x.id===t.id);if(i>=0)forumCache[i]=t}else forumCache=null;
  const mine=PERFIL&&t.by===PERFIL.id,adm=isAdmin();
  const draw=()=>{
    box.innerHTML='<article class="fdet"><div class="fhd">'+fVoteBtn(t)+'<div><h2 class="view">'+esc(t.t)+'</h2><div class="fm">'+fChips(t)+'<span>'+esc(t.byName||'Alguém da equipe')+', '+fAgo(t.at)+'</span></div></div></div>'+
      (t.txt?'<div class="ftxt">'+esc(t.txt)+'</div>':'')+
      (t.resp?'<div class="fresp"><b>Resposta da equipe</b><div>'+esc(t.resp)+'</div></div>':'')+
      ((mine||adm)?'<div class="btns fown">'+(mine?'<button class="btn ghost" id="fed">Editar</button>':'')+'<button class="btn ghost danger" id="fdel">Apagar</button></div>':'')+
      (adm?'<section class="fadm"><h3 class="grp">Andamento (administração)</h3><div class="grid2"><div class="field"><label for="fas">Situação</label><select id="fas">'+Object.entries(F_SIT).map(([k,l])=>'<option value="'+k+'"'+(k===t.sit?' selected':'')+'>'+l+'</option>').join('')+'</select></div></div>'+
        '<div class="field"><label for="far">Resposta para quem sugeriu</label><textarea id="far" rows="3" maxlength="2000" placeholder="Ex.: Entrou na próxima versão. Obrigado!">'+esc(t.resp)+'</textarea></div>'+
        '<div class="btns"><button class="btn gold" id="fasv">Salvar andamento</button><button class="btn ghost" id="fhide">'+(t.hid?'Mostrar para todos':'Ocultar da lista')+'</button></div></section>':'')+
      '</article><h3 class="grp">Comentários <small>'+cs.length+'</small></h3><ul class="fcoms">'+(cs.length?cs.map(c=>'<li'+(c.hid?' class="hid"':'')+'><div class="fm"><b>'+esc(c.byName||'Alguém da equipe')+'</b><span>'+fAgo(c.at)+'</span>'+(c.hid?'<span class="fchip s-oculto">Oculto</span>':'')+
        ((PERFIL&&c.by===PERFIL.id)||adm?'<span class="cact">'+(adm?'<button class="lnk" data-ch="'+c.id+'">'+(c.hid?'Mostrar':'Ocultar')+'</button>':'')+'<button class="lnk danger" data-cd="'+c.id+'">Apagar</button></span>':'')+'</div><div class="ftxt">'+esc(c.txt)+'</div></li>').join(''):'<li class="hint">Ninguém comentou ainda.</li>')+'</ul>'+
      (logged()?'<div class="fnewc"><label for="fct" class="sr">Seu comentário</label><textarea id="fct" rows="3" maxlength="2000" placeholder="Comente, complemente ou conte se aconteceu com você também"></textarea><div class="btns"><button class="btn gold" id="fcs">Comentar</button></div></div>':'<p class="hint"><a href="#" id="flog">Entre com sua conta</a> para apoiar e comentar.</p>');
    $$('[data-v]',box).forEach(b=>b.onclick=()=>{if(needLogin('apoiar sugestões'))return;const on=!forumVotes.has(t.id);on?forumVotes.add(t.id):forumVotes.delete(t.id);t.votes+=on?1:-1;draw();be.vote(t.id,on).catch(e=>{on?forumVotes.delete(t.id):forumVotes.add(t.id);t.votes-=on?1:-1;draw();toast(errMsg(e))})});
    if($('#flog'))$('#flog').onclick=e=>{e.preventDefault();needLogin('apoiar e comentar')};
    if($('#fed'))$('#fed').onclick=()=>openTopicForm(t);
    if($('#fdel'))$('#fdel').onclick=()=>askConfirm('Apagar a sugestão “'+t.t+'” e os comentários dela?',async()=>{try{await be.dropTopic(t.id);if(forumCache)forumCache=forumCache.filter(x=>x.id!==t.id);toast('Sugestão apagada');refreshAdminCounts();location.hash='#/sugestoes'}catch(e){toast(errMsg(e))}});
    if($('#fasv'))$('#fasv').onclick=async()=>{try{t=await be.editTopic(t.id,{situacao:$('#fas').value,resposta:$('#far').value.trim()});toast('Andamento salvo');refreshAdminCounts();draw()}catch(e){toast(errMsg(e))}};
    if($('#fhide'))$('#fhide').onclick=async()=>{try{t=await be.editTopic(t.id,{oculto:!t.hid});toast(t.hid?'Sugestão oculta da lista':'Sugestão visível para todos');refreshAdminCounts();draw()}catch(e){toast(errMsg(e))}};
    $$('[data-cd]',box).forEach(b=>b.onclick=()=>askConfirm('Apagar este comentário?',async()=>{try{await be.dropComment(b.dataset.cd);cs=cs.filter(c=>c.id!==b.dataset.cd);t.ncom=Math.max(0,t.ncom-1);draw()}catch(e){toast(errMsg(e))}}));
    $$('[data-ch]',box).forEach(b=>b.onclick=async()=>{const c=cs.find(x=>x.id===b.dataset.ch);try{await be.editComment(c.id,{oculto:!c.hid});c.hid=!c.hid;draw()}catch(e){toast(errMsg(e))}});
    if($('#fcs'))$('#fcs').onclick=async()=>{const v=$('#fct').value.trim();if(!v){$('#fct').focus();return}$('#fcs').disabled=true;try{const c=await be.comment(t.id,v);cs.push(c);t.ncom++;draw();toast('Comentário publicado')}catch(e){$('#fcs').disabled=false;toast(errMsg(e))}};
  };
  draw();
}
