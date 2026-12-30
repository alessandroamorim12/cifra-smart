/* ====================== perfis, avaliação de músicas e repertórios compartilhados ====================== */
let PERFIS_CACHE=store.get('perfisNomes',{});
const authorName=id=>PERFIS_CACHE[id]||'';
function visLine(sl){
  const dono=sl.ownerName||authorName(sl.owner);
  if(sl.shared)return'<p class="hint vis-line">'+IC.link+' Compartilhado com você'+(dono?' por '+esc(dono):'')+'. Entre com sua conta para incluir músicas.</p>';
  if(isMemberSet(sl))return'<p class="hint vis-line">'+IC.users+' Compartilhado com você'+(dono?' por '+esc(dono):'')+'. Você também pode incluir e reorganizar músicas.</p>';
  if(!logged())return'';
  return'<p class="hint vis-line">'+IC.lock+' Só você e quem recebeu o link veem e alteram este repertório.</p>';
}
async function shareSetLink(sl,done){
  if(!navigator.onLine){toast('Sem internet: conecte-se para gerar o link');return}
  try{
    if(!sl.token&&canEditSet(sl)){if(pendingSets.includes(sl.id)||!sl.upd)await pushSet(sl);sl.token=await be.setToken(sl.id);store.set('sets',setlists)}
    if(!sl.token){toast('Não consegui gerar o link agora. Tente de novo em instantes.');return}
    const url=APP_URL+'#/c/'+sl.token;const txt=sl.name+(sl.date?' ('+fmtDate(sl.date)+')':'')+': repertório no Cifra Smart. Quem tiver conta também pode incluir músicas.';
    if(navigator.share){try{await navigator.share({title:sl.name,text:txt,url});return}catch(e){if(e&&e.name==='AbortError')return}}
    await copyText(url);toast('Link copiado. Cole no WhatsApp ou no e-mail.');
  }catch(e){toast(errMsg(e))}
}
async function stopSharing(sl,done){
  try{sl.token=await be.stopSharing(sl.id);store.set('sets',setlists);toast('Compartilhamento encerrado. O link antigo não funciona mais.');done&&done()}
  catch(e){toast(errMsg(e))}
}
async function leaveSet(sl){
  try{
    if(isMemberSet(sl))await be.leaveSet(sl.id);
    sharedTokens=sharedTokens.filter(t=>t!==sl.token);store.set('sharedTokens',sharedTokens);
    setlists=setlists.filter(x=>x!==sl);store.set('sets',setlists);toast('Você saiu de “'+sl.name+'”');location.hash='#/r';
  }catch(e){toast(errMsg(e))}
}
/* abrir um link #/c/<código>: com conta vira participante (vê e edita); sem conta, fica em "Compartilhados comigo" neste aparelho */
async function openSharedSet(token){
  const had=setlists.find(s=>s.token===token&&!s.del);
  if(had&&!navigator.onLine){location.replace('#/r/'+had.id);return}
  view.innerHTML='<div class="page-pad"><p class="empty">Abrindo o repertório compartilhado…</p></div>';
  try{
    const r=await be.setByToken(token);
    if(!r){view.innerHTML='<div class="page-pad"><p class="empty">Este link não está mais disponível. Quem criou o repertório pode ter parado de compartilhar ou excluído.</p><p><a class="btn" href="#/r">Ver repertórios</a></p></div>';return}
    if(r.songs.length)mergeSongs(r.songs.filter(x=>!byId.has(x.id)));
    if(r.set.owner&&r.set.ownerName){PERFIS_CACHE[r.set.owner]=r.set.ownerName;store.set('perfisNomes',PERFIS_CACHE)}
    const cur=setlists.find(s=>s.id===r.set.id);
    if(logged()){if(!cur)setlists.push(r.set);else Object.assign(cur,r.set,{shared:false})}
    else{if(cur)Object.assign(cur,r.set,{shared:true});else setlists.push(Object.assign(r.set,{shared:true}));if(!sharedTokens.includes(token))sharedTokens.push(token);store.set('sharedTokens',sharedTokens)}
    store.set('sets',setlists);
    location.replace('#/r/'+r.set.id);
  }catch(e){
    if(had){location.replace('#/r/'+had.id);return}
    view.innerHTML='<div class="page-pad"><p class="empty">Não consegui abrir o link: '+esc(errMsg(e))+'</p></div>';
  }
}
async function approveSong(song,done){
  try{await be.approveSong(song.id);const s=Object.assign({},song,{st:'aprovada',upd:new Date().toISOString()});mergeSongs([s]);toast('Música validada: todos já podem ver');done&&done()}
  catch(e){toast(errMsg(e))}
}
async function rejectSong(song){
  const r=await be.rejectSong(song.id);
  cacheSongs=cacheSongs.filter(x=>x.id!==song.id);persistSongs();refreshSongs();paintAdminDot();
  setlists.forEach(sl=>{if(sl.items.some(it=>it.sid===song.id))sl.items=sl.items.filter(it=>it.sid!==song.id)});store.set('sets',setlists);
  if(r&&r.rotulos&&r.rotulos.length){TAGS=TAGS.filter(t=>!r.rotulos.includes(t.nome));store.set('tags',TAGS)}
  toast('Música recusada e apagada'+(r&&r.rotulos&&r.rotulos.length?', com '+r.rotulos.length+' rótulo(s) novo(s)':''));
  return r;
}
/* sugestão de correção: mostra o que muda antes de aplicar */
function sugDiff(s,g){
  const cur=toRow(s),d=g.data,lab={titulo:'Título',artista:'Artista',compositor:'Composição',capo:'Capotraste',bpm:'Andamento (BPM)',compasso:'Compasso',video:'Vídeo',tom:'Tom',intro:'Intro',nota:'Observação',rotulos:'Rótulos',categoria:'Categoria'};
  const out=[];
  for(const k of Object.keys(lab)){const a=Array.isArray(cur[k])?cur[k].join(', '):(cur[k]||''),b=Array.isArray(d[k])?d[k].join(', '):(d[k]||'');if(a!==b)out.push('<li><b>'+lab[k]+':</b> <s>'+esc(a||'(vazio)')+'</s> → '+esc(b||'(vazio)')+'</li>')}
  const ca=(cur.cifra||[]).join('\n'),cb=(d.cifra||[]).join('\n');
  if(ca!==cb){const A=cur.cifra||[],B=d.cifra||[];let n=0;const rows=[];for(let i=0;i<Math.max(A.length,B.length)&&rows.length<40;i++){if((A[i]||'')!==(B[i]||'')){n++;rows.push('<div class="dl"><span class="dn">'+(i+1)+'</span><del>'+esc(A[i]||'')+'</del><ins>'+esc(B[i]||'')+'</ins></div>')}}
    out.push('<li><b>Cifra:</b> '+n+' linha(s) diferente(s)<div class="diff">'+rows.join('')+'</div></li>')}
  return out.length?'<ul class="sugd">'+out.join('')+'</ul>':'<p class="hint">Nenhuma diferença em relação à versão atual.</p>';
}
function openSuggestion(g,after){
  const s=byId.get(g.sid);if(!s){toast('A música desta sugestão não existe mais');return}
  const d=g.data;const n=Object.assign({},s,{t:d.titulo||s.t,a:d.artista||'',comp:d.compositor!=null?d.compositor:(s.comp||''),k:d.tom||'',capo:d.capo!=null?+d.capo:(s.capo||0),bpm:'bpm' in d?(+d.bpm||null):s.bpm,ts:'compasso' in d?(d.compasso||null):s.ts,video:d.video||s.video||'',intro:d.intro||'',note:d.nota||'',raw:d.cifra||s.raw,tags:d.rotulos||[],c:d.categoria||null});
  const sheet=x=>'<div class="prevwrap"><div class="prevhd"><b>'+esc(x.t)+'</b>'+(x.k?' <span class="pill">Tom '+esc(x.k)+'</span>':'')+(x.a?'<small>'+esc(x.a)+'</small>':'')+'</div><div class="sheet scroll prev">'+songHTML(x,0,x.capo||0)+'</div></div>';
  openModal(mHead('Sugestão de correção',s.t+(g.byName?', enviada por '+g.byName:''))+
    '<div class="chips segs" role="tablist"><button class="chip on" data-tab="nova" role="tab">Como vai ficar</button><button class="chip" data-tab="atual" role="tab">Versão atual</button><button class="chip" data-tab="dif" role="tab">O que mudou</button></div>'+
    '<div id="sgv"></div>'+
    '<div class="btns" style="margin-top:12px"><button class="btn gold" id="sg-ok">Aplicar sugestão</button><button class="btn ghost danger" id="sg-no">Descartar</button></div>',
  m=>{
    const show=t=>{$$('[data-tab]',m).forEach(b=>b.classList.toggle('on',b.dataset.tab===t));$('#sgv',m).innerHTML=t==='nova'?sheet(n):t==='atual'?sheet(s):sugDiff(s,g)};
    $$('[data-tab]',m).forEach(b=>b.onclick=()=>show(b.dataset.tab));show('nova');
    m.querySelector('.box,.sheetbox,.modal-box')&&m.querySelector('.box,.sheetbox,.modal-box').classList.add('wide');
    $('#sg-ok',m).onclick=async()=>{try{await be.resolveSuggestion(g.id,true);n.upd=new Date().toISOString();mergeSongs([n]);closeModal();toast('Sugestão aplicada');refreshAdminCounts();after&&after()}catch(e){toast(errMsg(e))}};
    $('#sg-no',m).onclick=async()=>{try{await be.resolveSuggestion(g.id,false);closeModal();toast('Sugestão descartada');refreshAdminCounts();after&&after()}catch(e){toast(errMsg(e))}};
  });
}
