/* ====================== perfis, avaliação de músicas e repertórios compartilhados ====================== */
const VIS={
  publico:{t:'Público',d:'todos podem ver no app',ic:'globe'},
  link:{t:'Não listado',d:'só quem tiver o link pode ver',ic:'link'},
  privado:{t:'Particular',d:'só você e os administradores veem',ic:'lock'}
};
const defVis=()=>isAdmin()?'publico':'privado';
let PERFIS_CACHE=store.get('perfisNomes',{});
const authorName=id=>PERFIS_CACHE[id]||'';
function visLine(sl){
  if(sl.shared)return'<p class="hint vis-line">'+IC.link+' Compartilhado com você por link. Para mudar, faça uma cópia.</p>';
  if(!canEditSet(sl)||!sl.vis)return'';
  const v=VIS[sl.vis]||VIS.publico;return'<p class="hint vis-line">'+IC[v.ic]+' '+v.t+': '+v.d+'.</p>';
}
function pickVis(sl,done){
  openModal(mHead('Privacidade',sl.name)+'<div class="mg">'+Object.entries(VIS).map(([k,v])=>{
    const off=k==='publico'&&!isAdmin()&&sl.vis!=='publico';
    return'<button type="button" class="mi vis-opt'+((sl.vis||'publico')===k?' on':'')+'" data-v="'+k+'"'+(off?' disabled':'')+'><span class="mi-ic">'+IC[v.ic]+'</span><span class="mi-tx"><b>'+v.t+'</b><small>'+(off?'só administradores publicam para todos':v.d)+'</small></span><span class="mi-go" aria-hidden="true">'+((sl.vis||'publico')===k?IC.check:'')+'</span></button>'}).join('')+'</div>',
  m=>$$('[data-v]',m).forEach(b=>b.onclick=()=>{sl.vis=b.dataset.v;saveSets(sl);closeModal();done&&done();toast('Privacidade: '+VIS[sl.vis].t)}));
}
async function shareSetLink(sl,done){
  if(!navigator.onLine){toast('Sem internet: conecte-se para gerar o link');return}
  try{
    if(!sl.shared){
      if(!canEditSet(sl)){if(!sl.token){toast('Este repertório não tem link. Use o PDF.');return}}
      else{
        if(pendingSets.includes(sl.id))await pushSet(sl);
        if(!sl.token||!sl.vis){const r=await be.setToken(sl.id);if(r){sl.token=r.token;sl.vis=r.visibilidade}}
        if(sl.vis==='privado'){sl.vis='link';saveSets(sl);await pushSet(sl);toast('O repertório passou a Não listado: quem tiver o link pode ver');done&&done()}
        store.set('sets',setlists);
      }
    }
    if(!sl.token){toast('Não consegui gerar o link agora. Tente de novo em instantes.');return}
    const url=APP_URL+'#/c/'+sl.token;const txt=sl.name+(sl.date?' ('+fmtDate(sl.date)+')':'')+': repertório no Cifra Smart';
    if(navigator.share){try{await navigator.share({title:sl.name,text:txt,url});return}catch(e){if(e&&e.name==='AbortError')return}}
    await copyText(url);toast('Link copiado. Cole no WhatsApp ou no e-mail.');
  }catch(e){toast(errMsg(e))}
}
/* abrir um link #/c/<código>: guarda o repertório em "Compartilhados comigo" (funciona sem conta) */
async function openSharedSet(token){
  const had=setlists.find(s=>s.token===token&&!s.del);
  if(had&&!navigator.onLine){location.replace('#/r/'+had.id);return}
  view.innerHTML='<div class="page-pad"><p class="empty">Abrindo o repertório compartilhado…</p></div>';
  try{
    const r=await be.setByToken(token);
    if(!r){view.innerHTML='<div class="page-pad"><p class="empty">Este link não está mais disponível. O dono pode ter tornado o repertório particular ou excluído.</p><p><a class="btn" href="#/r">Ver repertórios</a></p></div>';return}
    if(r.songs.length)mergeSongs(r.songs.filter(x=>!byId.has(x.id)));
    const mine=setlists.find(s=>s.id===r.set.id&&!s.shared);
    if(!mine){setlists=setlists.filter(s=>s.id!==r.set.id).concat(Object.assign(r.set,{shared:true}));if(!sharedTokens.includes(token))sharedTokens.push(token);store.set('sharedTokens',sharedTokens);store.set('sets',setlists)}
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
  cacheSongs=cacheSongs.filter(x=>x.id!==song.id);persistSongs();refreshSongs();
  setlists.forEach(sl=>{if(sl.items.some(it=>it.sid===song.id))sl.items=sl.items.filter(it=>it.sid!==song.id)});store.set('sets',setlists);
  if(r&&r.rotulos&&r.rotulos.length){TAGS=TAGS.filter(t=>!r.rotulos.includes(t.nome));store.set('tags',TAGS)}
  toast('Música recusada e apagada'+(r&&r.rotulos&&r.rotulos.length?', com '+r.rotulos.length+' rótulo(s) novo(s)':''));
  return r;
}
/* sugestão de correção: mostra o que muda antes de aplicar */
function sugDiff(s,g){
  const cur=toRow(s),d=g.data,lab={titulo:'Título',artista:'Artista',tom:'Tom',intro:'Intro',nota:'Observação',rotulos:'Rótulos',categoria:'Categoria'};
  const out=[];
  for(const k of Object.keys(lab)){const a=Array.isArray(cur[k])?cur[k].join(', '):(cur[k]||''),b=Array.isArray(d[k])?d[k].join(', '):(d[k]||'');if(a!==b)out.push('<li><b>'+lab[k]+':</b> <s>'+esc(a||'(vazio)')+'</s> → '+esc(b||'(vazio)')+'</li>')}
  const ca=(cur.cifra||[]).join('\n'),cb=(d.cifra||[]).join('\n');
  if(ca!==cb){const A=cur.cifra||[],B=d.cifra||[];let n=0;const rows=[];for(let i=0;i<Math.max(A.length,B.length)&&rows.length<40;i++){if((A[i]||'')!==(B[i]||'')){n++;rows.push('<div class="dl"><span class="dn">'+(i+1)+'</span><del>'+esc(A[i]||'')+'</del><ins>'+esc(B[i]||'')+'</ins></div>')}}
    out.push('<li><b>Cifra:</b> '+n+' linha(s) diferente(s)<div class="diff">'+rows.join('')+'</div></li>')}
  return out.length?'<ul class="sugd">'+out.join('')+'</ul>':'<p class="hint">Nenhuma diferença em relação à versão atual.</p>';
}
function openSuggestion(g,after){
  const s=byId.get(g.sid);if(!s){toast('A música desta sugestão não existe mais');return}
  openModal(mHead('Sugestão de correção',s.t+(g.byName?', por '+g.byName:''))+sugDiff(s,g)+
    '<div class="btns" style="margin-top:12px"><button class="btn gold" id="sg-ok">Aplicar sugestão</button><button class="btn ghost danger" id="sg-no">Descartar</button></div>',
  m=>{
    $('#sg-ok',m).onclick=async()=>{try{const d=g.data;const n=Object.assign({},s,{t:d.titulo||s.t,a:d.artista||'',k:d.tom||'',intro:d.intro||'',note:d.nota||'',raw:d.cifra||s.raw,tags:d.rotulos||[],c:d.categoria||null});
      await be.saveSongs([n]);await be.dropSuggestion(g.id);n.upd=new Date().toISOString();mergeSongs([n]);closeModal();toast('Sugestão aplicada');after&&after()}catch(e){toast(errMsg(e))}};
    $('#sg-no',m).onclick=async()=>{try{await be.dropSuggestion(g.id);closeModal();toast('Sugestão descartada');after&&after()}catch(e){toast(errMsg(e))}};
  });
}
