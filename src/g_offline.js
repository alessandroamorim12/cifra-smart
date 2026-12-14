/* ====================== off-line: o que está guardado no aparelho ====================== */
/* Dois jeitos de guardar o acervo:
   completo (padrão): todas as músicas ficam no aparelho, a biblioteca inteira funciona sem internet;
   leve: só as músicas dos repertórios baixados; o resto volta a ser buscado quando houver internet. */
const isLeve=()=>store.get('leve',false)===true;
function offlineSongIds(){
  const ids=new Set();
  for(const sl of setlists)if(!sl.del&&offlineSets[sl.id])for(const it of sl.items)ids.add(it.sid);
  return ids;
}
/* grava no aparelho conforme o modo; no modo leve não guarda a marca de sincronização,
   para buscar o acervo inteiro de novo na próxima vez que houver internet */
function persistSongs(){
  if(!isLeve()){store.set('songs',cacheSongs);store.set('songsSync',songsSync);return}
  const keep=offlineSongIds();
  store.set('songs',cacheSongs.filter(s=>keep.has(s.id)));store.del('songsSync');
}
const kb=n=>n<1024*1024?Math.max(1,Math.round(n/1024))+' KB':(n/1048576).toFixed(1).replace('.',',')+' MB';
const lsSize=k=>{try{const v=localStorage.getItem('cs.'+k);return v?v.length*2:0}catch(e){return 0}};

async function viewOffline(){
  const sets=setlists.filter(s=>!s.del&&offlineSets[s.id]).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  const stored=store.get('songs',[]);
  let est=null;try{est=navigator.storage&&navigator.storage.estimate&&await navigator.storage.estimate()}catch(e){}
  let appFiles=0;try{if('caches' in window)for(const k of await caches.keys())appFiles+=(await (await caches.open(k)).keys()).length}catch(e){}
  view.innerHTML='<div class="page-pad"><button class="backlnk" id="oback" type="button">'+IC.back+'<span>Voltar</span></button><h2 class="view">Off-line</h2>'+
    '<p class="hint" style="margin-top:-6px">O que o Cifra Smart guardou neste aparelho para funcionar sem internet.</p>'+
    (est&&est.usage?'<div class="msg">Espaço usado pelo app: <b>'+kb(est.usage)+'</b>'+(est.quota?' de '+kb(est.quota)+' disponíveis para ele':'')+'.</div>':'')+
    '<h3 class="grp">Repertórios baixados <small>'+sets.length+'</small></h3>'+
    (sets.length?'<ul class="list offl">'+sets.map(s=>'<li><a href="#/r/'+s.id+'"><span class="t">'+esc(s.name)+'</span><span class="a">'+esc([fmtDate(s.date),s.items.length+' música'+(s.items.length===1?'':'s'),'baixado em '+fmtDate(String(offlineSets[s.id]).slice(0,10))].filter(Boolean).join(', '))+'</span></a><button class="btn ghost sm" data-rm="'+s.id+'">Remover</button></li>').join('')+'</ul>':
      '<p class="empty">Nenhum repertório baixado. Abra um repertório e use Mais… > Baixar para usar off-line.</p>')+
    '<h3 class="grp">Músicas guardadas <small>'+stored.length+'</small></h3>'+
    '<div class="seg2 big" id="modo"><button data-v="completo" class="'+(isLeve()?'':'on')+'">Acervo completo<small>a biblioteca inteira funciona sem internet</small></button><button data-v="leve" class="'+(isLeve()?'on':'')+'">Só dos repertórios baixados<small>ocupa menos espaço</small></button></div>'+
    '<p class="hint">As '+stored.length+' músicas ocupam '+kb(lsSize('songs'))+'. Os repertórios ocupam '+kb(lsSize('sets'))+'.</p>'+
    (stored.length?'<details class="songsoff"><summary>Ver as músicas guardadas</summary><ul class="list">'+stored.slice().sort((a,b)=>a.t.localeCompare(b.t)).map(s=>'<li><a href="#/m/'+encodeURIComponent(s.id)+'"><span class="t">'+esc(s.t)+'</span><span class="a">'+esc(s.a||'')+'</span></a></li>').join('')+'</ul></details>':'')+
    '<h3 class="grp">Arquivos do app</h3><p class="hint">'+appFiles+' arquivos (telas, fontes, ícones) para abrir o app sem internet.</p>'+
    '<div class="btns"><button class="btn ghost danger" id="zera">Apagar tudo deste aparelho</button></div>'+
    '<p class="hint">Apaga músicas, repertórios baixados e arquivos guardados. Nada é apagado da nuvem; com internet o app baixa de novo o que precisar.</p></div>';
  $('#oback').onclick=()=>{history.length>1?history.back():(location.hash='#/r')};
  $$('[data-rm]').forEach(b=>b.onclick=e=>{e.preventDefault();delete offlineSets[b.dataset.rm];store.set('offlineSets',offlineSets);if(isLeve()&&!Object.keys(offlineSets).length){store.set('leve',false);if(navigator.onLine){songsSync=null;syncAll(true)}}persistSongs();toast(isLeve()?'Repertório removido do aparelho':'Repertório removido. Sem repertórios baixados, o acervo completo volta a ficar no aparelho.');viewOffline()});
  $$('#modo button').forEach(b=>b.onclick=()=>{
    const leve=b.dataset.v==='leve';
    if(leve&&!Object.keys(offlineSets).length){toast('Baixe pelo menos um repertório antes de usar este modo.');return}
    store.set('leve',leve);persistSongs();
    toast(leve?'Pronto: só as músicas dos repertórios baixados ficam no aparelho.':'Pronto: o acervo completo fica no aparelho.');
    if(!leve&&navigator.onLine){songsSync=null;syncAll(true).then(()=>viewOffline())}else viewOffline();
  });
  $('#zera').onclick=()=>askConfirm('Apagar tudo o que o Cifra Smart guardou neste aparelho? Você continua conectado, e com internet o app baixa de novo o que precisar.',async()=>{
    const keepKeys=['tema','perfil','nome','prefs','songState','sets','pendingSets','leve'];
    try{Object.keys(localStorage).filter(k=>k.startsWith('cs.')&&!keepKeys.includes(k.slice(3))).forEach(k=>localStorage.removeItem(k))}catch(e){}
    try{if('caches' in window)for(const k of await caches.keys())await caches.delete(k)}catch(e){}
    location.replace(location.pathname+'#/');location.reload();
  });
}
