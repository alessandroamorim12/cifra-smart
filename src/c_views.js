/* ====================== roteador ====================== */
const view=$('#view');let cleanup=null;
let lastKind='';
function route(){
  if(cleanup){cleanup();cleanup=null}
  closeModal();
  const h=location.hash.slice(1)||'/';const [path,qs]=h.split('?');const q=new URLSearchParams(qs||'');const parts=path.split('/').filter(Boolean);
  /* saiu da música ou do palco para outra tela: o pad e o metrônomo param (entre músicas do repertório continuam) */
  {const kind=parts[0]==='m'||parts[0]==='palco'?'musica':'outra';if(lastKind==='musica'&&kind!=='musica')SOM.stopAll();lastKind=kind}
  document.body.classList.remove('immersive','home','palco');const oldZ=$('.lzoom');oldZ&&oldZ.remove();
  const tab=parts[0]==='r'||parts[0]==='palco'||parts[0]==='offline'?'rep':parts[0]==='afinador'?'tun':parts[0]==='missa'?'missa':parts[0]==='biblioteca'||parts[0]==='m'?'lib':'';
  $$('.tabs a').forEach(a=>a.classList.toggle('on',a.dataset.tab===tab));
  window.scrollTo(0,0);
  if(parts[0]==='m'&&parts[1])return viewSong(decodeURIComponent(parts[1]),q);
  if(parts[0]==='r'&&parts[1]==='importar')return viewImportSet();
  if(parts[0]==='c'&&parts[1])return openSharedSet(parts[1]);
  if(parts[0]==='r'&&parts[1])return viewSetlist(parts[1]);
  if(parts[0]==='r')return viewSetlists();
  if(parts[0]==='palco')return viewStage(parts[1],+parts[2]||0);
  if(parts[0]==='afinador')return viewTuner();
  if(parts[0]==='missa')return viewMissa();
  if(parts[0]==='enviar')return canEdit()?viewUpload():viewLibrary();
  if(parts[0]==='offline')return viewOffline();
  if(parts[0]==='admin')return isAdmin()?viewAdmin():viewLibrary();
  if(parts[0]==='eventos')return isMaster()?viewEvents():viewLibrary();
  if(parts[0]==='som'){location.replace(location.pathname+'#/');setTimeout(SOM.open,50);return}
  if(parts[0]==='doar'){location.replace(location.pathname+'#/');setTimeout(openDonate,50);return}
  if(parts[0]==='compartilhar'){location.replace(location.pathname+'#/');setTimeout(shareApp,50);return}
  if(parts[0]==='sugestoes')return parts[1]?viewTopic(decodeURIComponent(parts[1])):viewForum();
  if(parts[0]==='biblioteca')return viewLibrary();
  return viewHome();
}
window.addEventListener('hashchange',()=>{if(!$('#app').hidden)route()});

/* ====================== nuvem de rótulos ====================== */
function cloudHTML(sel,allowAdd){
  const groups=[['missa','Partes da missa'],['categoria','Categorias'],['tempo','Tempo litúrgico'],['outro','Outros momentos']];
  const known=new Set(TAGS.map(t=>t.nome));const extra=[...sel].filter(t=>!known.has(t));
  let h='';
  for(const [g,label] of groups){const list=TAGS.filter(t=>t.grupo===g).sort((a,b)=>a.ordem-b.ordem).map(t=>t.nome).concat(g==='outro'?extra:[]);if(!list.length)continue;
    h+='<div class="cloudgrp">'+label+'</div><div class="cloud">'+list.map(t=>'<button type="button" class="tg'+(sel.has(t)?' on':'')+'" data-t="'+esc(t)+'" aria-pressed="'+sel.has(t)+'">'+esc(t)+'</button>').join('')+'</div>'}
  if(allowAdd)h+='<div class="cloud"><span class="add"><input type="text" placeholder="Novo rótulo" aria-label="Novo rótulo"><button type="button" class="btn ghost" style="padding:6px 12px">Criar</button></span></div>';
  return h;
}
function mountCloud(el,sel,allowAdd,onChange){
  const draw=()=>{el.innerHTML=cloudHTML(sel,allowAdd);
    $$('.tg',el).forEach(b=>b.onclick=()=>{const t=b.dataset.t;sel.has(t)?sel.delete(t):sel.add(t);b.classList.toggle('on',sel.has(t));b.setAttribute('aria-pressed',sel.has(t));onChange&&onChange()});
    const inp=$('.add input',el);if(inp){const add=async()=>{const t=inp.value.trim().replace(/\s+/g,' ');if(!t)return;if(!TAGS.some(x=>norm(x.nome)===norm(t))){TAGS.push({nome:t,grupo:'outro',ordem:200});store.set('tags',TAGS);try{await be.addTag(t,'outro')}catch(e){}}sel.add(TAGS.find(x=>norm(x.nome)===norm(t)).nome);draw();onChange&&onChange()};
      inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();add()}};$('.add button',el).onclick=add}};
  draw();
}
const tagsHTML=(tags,skip)=>{const t=sortTags((tags||[]).filter(x=>x!==skip)).slice(0,3);return t.length?'<span class="tags">'+t.map(x=>'<span>'+esc(x)+'</span>').join('')+'</span>':''};

/* ====================== biblioteca ====================== */
let libState={q:'',cat:'Todas',tags:[]};
function searchIndex(s){return s._ix||(s._ix=norm(s.t+' '+s.a+' '+(s.comp||'')+' '+(s.tags||[]).join(' ')+' '+(s.raw||[]).filter(l=>!isChordLine(l)).join(' ')))}
function primaryGroup(s){if(s.c)return s.c;const t=sortTags(s.tags||[]);return t[0]||'Outros momentos'}
function songRow(s,skip){return'<li><a href="#/m/'+encodeURIComponent(s.id)+'"><span class="t">'+esc(s.t)+(pendingSong(s)?'<span class="flag aval">em avaliação</span>':'')+(isAdmin()&&s.review&&s.review.length?'<span class="flag">conferir</span>':'')+'</span><span class="a">'+esc(s.a)+tagsHTML(s.tags,skip)+'</span><span class="k">'+esc(keyName(s,0))+'</span></a></li>'}
function viewLibrary(){
  if(!SONGS.length){view.innerHTML='<div class="page-pad"><p class="empty">'+(navigator.onLine?'Carregando o acervo…':'Sem internet e sem acervo salvo neste aparelho. Conecte-se uma vez para baixar as músicas.')+'</p>'+(isAdmin()?'<p class="hint">Acervo vazio? Importe o arquivo acervo-inicial.json em <a href="#/admin">Administração</a>.</p>':'')+'</div>';return}
  const rev=SONGS.filter(s=>s.review&&s.review.length).length;
  const pend=SONGS.filter(pendingSong).length;
  const cats=['Todas',...CATS,'Missa',...(pend?['Em avaliação']:[]),...(isAdmin()?['Para revisar']:[])];
  view.innerHTML='<div class="page-pad"><div class="libtop"><div class="search"><input id="q" type="search" placeholder="Buscar por título, trecho da letra, artista, rótulo ou tom (ex.: G, Em)" value="'+esc(libState.q)+'" aria-label="Buscar música"></div>'+(canEdit()?'<a class="btn gold envtop" href="#/enviar" aria-label="Enviar músicas"><span class="fl">Enviar músicas</span><span class="sh">＋ Enviar</span></a>':'')+'</div>'+
    '<div class="chips" role="tablist">'+cats.map(c=>'<button class="chip'+(c===libState.cat?' on':'')+'" data-c="'+esc(c)+'">'+esc(c)+(c==='Para revisar'?'<span class="n">'+rev+'</span>':c==='Em avaliação'?'<span class="n">'+pend+'</span>':'')+'</button>').join('')+'<button class="chip" id="mais">Rótulos…'+(libState.tags.length?'<span class="n">'+libState.tags.length+'</span>':'')+'</button></div>'+
    '<div id="tf"></div><div id="res" class="libres"></div>'+(canEdit()?'<div class="btns" style="margin:22px 0"><a class="btn gold" href="#/enviar" style="text-decoration:none">Enviar músicas</a></div>':'')+'</div>';
  const draw=()=>{
    $('#tf').innerHTML=libState.tags.length?'<div class="cloud" style="margin-top:10px">'+libState.tags.map(t=>'<button class="tg on" data-t="'+esc(t)+'" aria-label="Remover filtro '+esc(t)+'">'+esc(t)+' ✕</button>').join('')+'</div>':'';
    $$('#tf .tg').forEach(b=>b.onclick=()=>{libState.tags=libState.tags.filter(x=>x!==b.dataset.t);viewLibrary()});
    const q=libState.q.trim();let list=SONGS;
    if(!cats.includes(libState.cat))libState.cat='Todas';
    if(libState.cat==='Para revisar')list=list.filter(s=>s.review&&s.review.length);
    else if(libState.cat==='Em avaliação')list=list.filter(pendingSong);
    else if(libState.cat==='Missa')list=list.filter(s=>(s.tags||[]).some(t=>TAGS.some(g=>g.nome===t&&g.grupo==='missa')));
    else if(libState.cat!=='Todas')list=list.filter(s=>s.c===libState.cat||(s.tags||[]).includes(libState.cat));
    if(libState.tags.length)list=list.filter(s=>libState.tags.every(t=>(s.tags||[]).includes(t)));
    if(q){
      if(/^[A-G][#b]?m?$/.test(q)){const k=keyInfo(q);list=list.filter(s=>{const i=keyInfo(keyName(s,0));return i&&i.pc===k.pc&&i.minor===k.minor})}
      else{const ws=norm(q).split(/\s+/);list=list.filter(s=>ws.every(w=>searchIndex(s).includes(w)))}
    }
    let h='';
    if(!list.length)h='<p class="empty">Nenhuma música encontrada. Tente outra palavra da letra ou limpe os filtros.</p>';
    else if(!q&&libState.cat==='Todas'&&!libState.tags.length){
      const order=[...CATS,...TAGS.filter(t=>!CATS.includes(t.nome)).sort((a,b)=>a.ordem-b.ordem).map(t=>t.nome)];
      const groups=new Map();for(const s of list){const g=primaryGroup(s);if(!groups.has(g))groups.set(g,[]);groups.get(g).push(s)}
      const keys=[...groups.keys()].sort((a,b)=>(order.indexOf(a)<0?999:order.indexOf(a))-(order.indexOf(b)<0?999:order.indexOf(b)));
      for(const g of keys)h+='<h3 class="grp">'+esc(g)+'</h3><ul class="list">'+groups.get(g).map(s=>songRow(s,g)).join('')+'</ul>';
    }else h='<p class="hint" style="margin-top:10px">'+list.length+' música'+(list.length===1?'':'s')+'</p><ul class="list">'+list.map(s=>songRow(s,libState.cat)).join('')+'</ul>';
    $('#res').innerHTML=h;
  };
  draw();
  $('#q').addEventListener('input',e=>{libState.q=e.target.value;draw()});
  $$('.chip[data-c]').forEach(b=>b.onclick=()=>{libState.cat=b.dataset.c;$$('.chip[data-c]').forEach(x=>x.classList.toggle('on',x===b));draw()});
  $('#mais').onclick=()=>{const sel=new Set(libState.tags);openModal('<h3>Filtrar por rótulos</h3><p class="hint">Mostra as músicas que têm todos os rótulos marcados.</p><div id="cl"></div><div class="btns" style="margin-top:10px"><button class="btn gold" id="ok">Aplicar</button><button class="btn ghost" id="lp">Limpar</button></div>',m=>{mountCloud($('#cl',m),sel,false);$('#ok').onclick=()=>{libState.tags=[...sel];closeModal();viewLibrary()};$('#lp').onclick=()=>{libState.tags=[];closeModal();viewLibrary()}})};
  mountLibZoom($('#res'));
}

/* ====================== missa ====================== */
let missaQ='';
function viewMissa(){
  const missaTags=TAGS.filter(t=>t.grupo==='missa').sort((a,b)=>a.ordem-b.ordem).map(t=>t.nome);
  const sid=t=>'p-'+norm(t).replace(/[^a-z0-9]+/g,'-');
  view.innerHTML='<div class="page-pad"><h2 class="view">Missa</h2><p class="hint" style="margin-top:-6px">Músicas por parte da celebração. Para montar a missa de um dia, use Repertórios.</p>'+
    '<div class="search"><input id="mq" type="search" placeholder="Buscar música, trecho da letra, artista ou compositor" aria-label="Buscar na missa" autocomplete="off" value="'+esc(missaQ)+'"></div>'+
    '<nav class="partnav" aria-label="Partes da missa" id="mnav"></nav><div id="mres"></div></div>';
  const draw=()=>{
    const ws=norm(missaQ).split(/\s+/).filter(Boolean);
    const ok=s=>!ws.length||ws.every(w=>searchIndex(s).includes(w));
    const parts=missaTags.map(t=>({t,list:SONGS.filter(s=>(s.tags||[]).includes(t)&&ok(s))})).filter(p=>p.list.length);
    $('#mnav').innerHTML=parts.map(p=>'<a href="#" data-go="'+sid(p.t)+'">'+esc(p.t)+'</a>').join('');
    $('#mres').innerHTML=parts.map(p=>'<section class="part"><h3 id="'+sid(p.t)+'">'+esc(p.t)+'<small>'+p.list.length+'</small></h3><ul class="list">'+p.list.map(s=>songRow(s,p.t)).join('')+'</ul></section>').join('')+
      (parts.length?'':ws.length?'<p class="empty">Nenhuma música de missa com “'+esc(missaQ)+'”. <a href="#/biblioteca" id="mlib">Buscar na Biblioteca toda</a></p>':'<p class="empty">Nenhuma música com rótulo de missa ainda. Ao enviar ou editar uma música, marque a parte da missa (Entrada, Ofertório…).</p>');
    $$('#mnav a').forEach(a=>a.onclick=e=>{e.preventDefault();const el=document.getElementById(a.dataset.go);el&&el.scrollIntoView({behavior:'smooth',block:'start'})});
    const ml=$('#mlib');if(ml)ml.onclick=()=>{libState.q=missaQ};
  };
  $('#mq').oninput=e=>{missaQ=e.target.value;draw()};
  draw();
}

document.addEventListener('wheel',e=>{const el=e.target.closest&&e.target.closest('.chips,.partnav,.ctls,.shctl,.cdg');if(!el||el.scrollWidth<=el.clientWidth+2||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;el.scrollLeft+=e.deltaY;e.preventDefault()},{passive:false});

/* ====================== música ====================== */
function viewSong(id,q){
  const song=byId.get(id);if(!song){view.innerHTML='<p class="empty page-pad" id="snf">'+(syncing||!SONGS.length?'Carregando a música…':'Música não encontrada.')+'</p>';return}
  document.body.classList.add('immersive');
  const sid=q.get('r'),idx=+q.get('i');const sl=sid&&setlists.find(x=>x.id===sid);const item=sl&&sl.items[idx];
  /* no repertório: tom travado do repertório + capo (do repertório ou só deste aparelho). Na biblioteca: sempre o tom do acervo. */
  const ctx=()=>item?{keys:canKeys(sl),name:sl.name,repCapo:itemCapo(song,item),mine:capoMine(sl,item)!=null}:null;
  const st=item?{semi:itemSemi(song,item),capo:playCapo(sl,song,item),ctx:ctx()}:{semi:0,capo:song.capo||0};
  let page=0,res=null;
  const save=()=>{
    if(!item)return;
    const keys=canKeys(sl);let ch=false;
    if(keys&&st.semi!==itemSemi(song,item)){setItemTom(song,item,st.semi);ch=true}
    if(st.scope==='limpar'){setCapoEu(sl,item,null)}
    else if(st.scope==='rep'&&keys){if(st.capo!==itemCapo(song,item)){item.capo=st.capo;ch=true}setCapoEu(sl,item,null)}
    else if(st.scope==='eu'||(!keys&&st.capo!==itemCapo(song,item))){setCapoEu(sl,item,st.capo===itemCapo(song,item)?null:st.capo)}
    delete st.scope;st.ctx=ctx();
    if(ch){saveSets(sl);toast('Salvo no repertório “'+sl.name+'”')}
  };
  view.innerHTML='<section class="song">'+
    '<header class="shead" id="shead"><div class="shrow"><button class="back" aria-label="Voltar">'+IC.back+'</button><div class="st"><h1>'+esc(song.t)+'</h1><div class="by">'+esc(song.a||'')+(item?(song.a?', ':'')+'no repertório '+esc(sl.name):'')+'</div>'+(song.comp?'<div class="comp">Composição: '+esc(song.comp)+'</div>':'')+'</div>'+
    (item?'<div class="setnav"><button id="snp" aria-label="Música anterior do repertório"'+(idx>0?'':' disabled')+'>‹</button><span>'+(idx+1)+'/'+sl.items.length+'</span><button id="snn" aria-label="Próxima música do repertório"'+(idx<sl.items.length-1?'':' disabled')+'>›</button></div>':'')+
    '</div><div class="shctl" role="toolbar" aria-label="Controles da música">'+
      '<div class="pill"><button class="step" data-d="-1" aria-label="Baixar meio tom">−</button><button class="keybox" id="kb" aria-label="Escolher tom"></button><button class="step" data-d="1" aria-label="Subir meio tom">+</button></div>'+
      '<button class="pill pb" id="capo" aria-label="Capotraste"></button>'+
      '<div class="pill"><button data-z="-1" aria-label="Diminuir a cifra">A−</button><button class="zl" id="zl" title="Toque para ajustar à tela" aria-label="Ajustar à tela"></button><button data-z="1" aria-label="Aumentar a cifra">A+</button></div>'+
      '<div class="pill hidden" id="pager"><button data-p="-1" aria-label="Página anterior">‹</button><span class="rl" id="pg"></span><button data-p="1" aria-label="Próxima página">›</button></div>'+
      '<button class="pill pb" id="cdt" aria-pressed="false" aria-label="Mostrar desenhos dos acordes"><small>Acordes</small><b>'+IC.grid+'</b></button>'+
      '<button class="pill pb vid'+(song.video?' has':'')+'" id="vid" aria-label="Ouvir ou ver a música no YouTube"><small>Ouvir</small><b>▶</b></button>'+
      '<button class="pill pb som" id="somb" aria-label="Pad e metrônomo"><small>Pad</small><b>♪</b></button>'+
      '<button class="pill pb more" id="smore" aria-label="Mais opções da música" aria-haspopup="dialog">⋯</button>'+
    '</div><div id="nt"></div><div id="cds"></div></header>'+
    '<div class="sheetwrap" id="wrap"><div class="sheet" id="sheet"></div></div></section>';
  const sheet=$('#sheet'),wrap=$('#wrap');
  const render=()=>{
    const orig=keyName(song,0),cur=keyName(song,st.semi);
    const lk=item&&!canKeys(sl),mine=item&&capoMine(sl,item)!=null;
    $('#kb').classList.toggle('chg',!!st.semi);$('#kb').classList.toggle('lockd',!!lk);$('#kb').innerHTML='<small>'+(item?'Tom rep.':'Tom')+(lk?' 🔒':'')+'</small><b>'+esc(cur)+'</b>';$('#kb').title=item?'Tom deste repertório'+(st.semi?' (no acervo: '+orig+')':''):(st.semi?'Tom do acervo: '+orig:'');
    $('#capo').innerHTML='<small>'+(mine?'Seu capo':'Capo')+'</small><b>'+st.capo+'</b>';$('#capo').classList.toggle('on',st.capo>0);$('#capo').classList.toggle('mine',!!mine);
    const notes=[];
    if(item)notes.push('Tom deste repertório: <b>'+esc(cur)+'</b>'+(st.semi?' (no acervo: '+esc(orig)+')':' (o mesmo do acervo)')+(lk?'. Definido por quem criou o repertório.':'.'));
    else if(st.semi)notes.push('Tom mudado só nesta visita. A música da biblioteca continua em '+esc(orig)+'.');
    if(mine)notes.push('Capo só neste aparelho; o repertório usa '+(itemCapo(song,item)?'capo '+itemCapo(song,item):'sem capo')+'.');
    if(st.capo>0)notes.push('<b>Capo na '+st.capo+'ª casa</b>: formas de '+esc(keyName(song,st.semi-st.capo))+', soando em '+esc(cur)+'.');
    else if(song.capo)notes.push('A cifra original usa capo na '+song.capo+'ª casa; aqui sem capo, com os acordes no tom real.');
    if(song.note)notes.push(esc(song.note));
    if(item&&item.note)notes.push('Nota: '+esc(item.note));

    if(isAdmin()&&song.review&&song.review.length)notes.push('<b>Conferir:</b> '+esc(song.review.join('; '))+'.');
    const tg=song.tags&&song.tags.length?'<div class="tagrow" aria-label="Rótulos">'+sortTags(song.tags).map(t=>'<span class="tagchip">'+esc(t)+'</span>').join('')+'</div>':'';
    const pv=pendingSong(song)?'<div class="aval-bar"><span><b>Em avaliação.</b> '+(isAdmin()?'Enviada'+(song.by?' por '+esc(authorName(song.by)):'')+'. Valide para todos verem, ou recuse para apagar.':'Só você e os administradores veem esta música até ela ser validada.')+'</span>'+(isAdmin()?'<span class="acts"><button class="btn gold" id="av-ok">Validar</button><button class="btn ghost danger" id="av-no">Recusar</button></span>':'')+'</div>':'';
    $('#nt').innerHTML=pv+(notes.length?'<div class="note">'+notes.join(' ')+'</div>':'')+tg;
    if($('#av-ok'))$('#av-ok').onclick=()=>approveSong(song,render);
    if($('#av-no'))$('#av-no').onclick=()=>askConfirm('Recusar “'+song.t+'”? A música é apagada, sai dos repertórios e os rótulos novos que vieram só com ela também são apagados.',async()=>{try{await rejectSong(song);location.hash=item?'#/r/'+sl.id:'#/biblioteca'}catch(e){toast(errMsg(e))}});
    $('#cdt').setAttribute('aria-pressed',showDiagrams?'true':'false');$('#cdt').classList.toggle('on',showDiagrams);$('#cdt').setAttribute('aria-label',showDiagrams?'Ocultar desenhos dos acordes':'Mostrar desenhos dos acordes');
    $('#cds').innerHTML=showDiagrams?chordStrip(song,st.semi,st.capo):'';
    sheet.innerHTML=songHTML(song,st.semi,st.capo);layout();
    SOM.song(song,st.semi);
  };
  const head=$('#shead');
  const layout=()=>{
    head.classList.remove('hid');wrap.style.paddingTop=(head.offsetHeight+6)+'px';wrap.scrollTop=0;
    const cs=getComputedStyle(wrap);const w=wrap.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);const h=wrap.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom);
    res=layoutSheet(sheet,{w,h},screenOpts(window.innerWidth,window.innerHeight));
    wrap.classList.toggle('scrolling',res.mode==='scroll');page=Math.min(page,res.pages-1);showPage();$('#zl').textContent=zoomLabel();$('#zl').classList.toggle('on',!!zoomStep);
  };
  const showPage=()=>{sheet.scrollLeft=page*(sheet.clientWidth+GAP);$('#pager').classList.toggle('hidden',res.pages<2);$('#pg').textContent=(page+1)+'/'+res.pages};
  const unwatch=watchSize(view.querySelector('.song'),()=>layout());
  let lastY=0;wrap.addEventListener('scroll',()=>{const y=wrap.scrollTop;if(y<12)head.classList.remove('hid');else if(y>lastY+4||y>60&&y>lastY)head.classList.add('hid');lastY=y},{passive:true});
  const goSong=d=>{if(!item)return false;const j=idx+d;if(j<0||j>=sl.items.length)return false;const it=sl.items[j];location.replace('#/m/'+encodeURIComponent(it.sid)+'?r='+sl.id+'&i='+j);return true};
  const turn=d=>{
    if(res.mode==='scroll'){const atEnd=d>0?wrap.scrollTop+wrap.clientHeight>=wrap.scrollHeight-8:wrap.scrollTop<=4;if(atEnd){goSong(d);return}wrap.scrollBy({top:d*wrap.clientHeight*.8,behavior:'smooth'});return}
    const np=page+d;if(np<0||np>=res.pages){goSong(d);return}page=np;showPage()};
  $('.back').onclick=()=>{if(item){location.hash='#/r/'+sl.id;return}history.length>1?history.back():(location.hash='#/')};
  if(item){$('#snp').onclick=()=>goSong(-1);$('#snn').onclick=()=>goSong(1)}
  $$('.step').forEach(b=>b.onclick=()=>{st.semi=((st.semi+(+b.dataset.d))%12+12)%12;if(st.semi>6)st.semi-=12;save();render()});
  $('#kb').onclick=()=>pickKey(song,st,()=>{save();render()});
  $('#capo').onclick=()=>pickCapo(song,st,()=>{save();render()});
  $('#cdt').onclick=()=>{showDiagrams=!showDiagrams;store.set('diagramas',showDiagrams);render()};
  $('#vid').onclick=()=>songVideo(song,$('#vid'));
  $('#somb').onclick=()=>SOM.toggle();

  $('#smore').onclick=()=>openModal(mHead(song.t,[song.a,'Tom '+keyName(song,st.semi)+(st.capo?', capo '+st.capo:'')].filter(Boolean).join(' | '))+
    mGroup([mItem('m-aa','text','Exibição','notação, acidentes, repetições'),mItem('m-share','share','Compartilhar','link, PDF ou cifra em texto'),mItem('m-pdf','pdf','Baixar PDF','esta música, no tom atual'),mItem('m-add','plus','Adicionar a um repertório','com o tom e o capo atuais')])+
    (canEdit()?mGroup([editsDirect(song)?mItem('m-ed','edit','Editar música','cifra, título e rótulos'):mItem('m-ed','edit','Sugerir correção','um administrador aprova a mudança')]):mGroup([mItem('m-ed','edit','Sugerir correção','entre com sua conta para sugerir')])),
    m=>{$('#m-aa',m).onclick=()=>{closeModal();pickDisplay(render)};$('#m-share',m).onclick=()=>shareSong(song,st);$('#m-pdf',m).onclick=()=>{closeModal();makeSongPdf(song,st)};
      $('#m-add',m).onclick=()=>{closeModal();if(needLogin('adicionar músicas aos repertórios'))return;addToSetlist(song,st)};
      if($('#m-ed',m))$('#m-ed',m).onclick=()=>{closeModal();
        if(!item){openEditor(song);return}
        openModal('<h3>Editar a música da biblioteca?</h3><p>Essa edição muda <b>'+esc(song.t)+'</b> para todos, em todos os repertórios.</p><p class="hint">Para mudar só o tom ou o capo do repertório “'+esc(sl.name)+'”, use os botões Tom e Capo no alto da música.</p><div class="btns"><button class="btn gold" id="edy">Editar a música da biblioteca</button><button class="btn ghost" id="edn">Cancelar</button></div>',
          mm=>{$('#edn',mm).onclick=closeModal;$('#edy',mm).onclick=()=>{closeModal();openEditor(song)}})}});
  $$('#pager [data-p]').forEach(b=>b.onclick=()=>turn(+b.dataset.p));
  $$('.shctl [data-z]').forEach(b=>b.onclick=()=>{setZoom(zoomStep+(+b.dataset.z));page=0;layout()});
  $('#zl').onclick=()=>{setZoom(0);page=0;layout()};
  const key=e=>{if($('#modal').hidden===false||/input|textarea|select/i.test(e.target.tagName))return;if(['ArrowRight','PageDown',' ','ArrowDown'].includes(e.key)){e.preventDefault();turn(1)}else if(['ArrowLeft','PageUp','ArrowUp'].includes(e.key)){e.preventDefault();turn(-1)}};
  let t;const rs=()=>{clearTimeout(t);t=setTimeout(layout,120)};
  document.addEventListener('keydown',key);window.addEventListener('resize',rs);
  cleanup=()=>{unwatch();closeMini();SOM.song(null);document.removeEventListener('keydown',key);window.removeEventListener('resize',rs)};
  render();
}

/* ====================== editor ====================== */
/* id do YouTube a partir de link (youtu.be, watch?v=, shorts, embed) ou do próprio id */
function ytId(u){if(!u)return'';if(/^[A-Za-z0-9_-]{11}$/.test(u))return u;const m=/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/.exec(u);return m?m[1]:''}
function openEditor(song){
  if(!canEdit()){if(!needLogin('editar músicas'))toast('Entre com sua conta para editar músicas');return}
  const isNew=!song;const asSug=!!song&&!editsDirect(song);const s=song||{t:'',a:'',k:'',intro:'',raw:[],tags:[]};
  const sel=new Set(s.tags||[]);
  openModal('<h3>'+(isNew?'Nova música':asSug?'Sugerir correção':'Editar música')+'</h3>'+(isNew&&!isAdmin()?'<p class="msg">A música entra <b>em avaliação</b>: só você e os administradores a veem até ela ser validada.</p>':asSug?'<p class="msg">Esta música já foi validada. Sua alteração vai como <b>sugestão</b> para um administrador aprovar.</p>':'')+'<p class="hint">Acordes na linha de cima e letra na de baixo, alinhados pela coluna. Também aceita colar ChordPro, como <code>[G]Canto ao Se[D]nhor</code>.</p>'+
    '<div class="grid2"><div class="field"><label for="ft">Título</label><input id="ft" value="'+esc(s.t)+'"></div><div class="field"><label for="fa">Artista ou comunidade</label><input id="fa" value="'+esc(s.a)+'"></div><div class="field"><label for="fc">Composição (quem escreveu)</label><input id="fc" value="'+esc(s.comp||'')+'" placeholder="ex.: Pe. Zezinho"></div>'+
    '<div class="field"><label for="fk">Tom (como a música soa)</label><input id="fk" value="'+esc(s.k?keyName(s,0):'')+'" placeholder="Ex.: D, Em"></div>'+
    '<div class="field"><label for="fcp">Capotraste</label><select id="fcp">'+capoOpts(s.capo||0)+'</select></div>'+
    '<div class="field"><label for="fbpm">Andamento padrão (BPM)</label><input id="fbpm" type="text" inputmode="numeric" maxlength="3" value="'+(s.bpm||'')+'" placeholder="Ex.: 72 (vazio = sem padrão)"></div>'+
    '<div class="field"><label for="fts">Compasso</label><select id="fts"><option value="">Sem padrão</option>'+['2/4','3/4','4/4','6/8'].map(c=>'<option'+(s.ts===c?' selected':'')+'>'+c+'</option>').join('')+'</select></div>'+
    '<p class="fhint ftone" id="fsnd" role="status"></p>'+
    '<div class="field"><label for="fi">Intro</label><input id="fi" value="'+esc(s.intro)+'"></div>'+
    '<div class="field"><label for="fv">Vídeo ou áudio (link do YouTube)</label><input id="fv" inputmode="url" value="'+esc(s.video?'https://youtu.be/'+s.video:'')+'" placeholder="Deixe vazio que o app procura"></div></div>'+
    '<div class="field"><label>Rótulos (toque para marcar; pode marcar vários)</label><div id="cl"></div></div>'+
    '<div class="field"><label for="fr">Cifra</label><textarea id="fr" spellcheck="false">'+esc((s.raw||[]).join('\n'))+'</textarea></div>'+
    '<div class="btns"><button class="btn gold" id="sv">'+(asSug?'Enviar sugestão':'Salvar música')+'</button>'+(song&&isAdmin()?'<button class="btn ghost danger" id="dl">Excluir música</button>':'')+'<button class="btn ghost" id="cx">Cancelar</button></div>',
  m=>{
    mountCloud($('#cl',m),sel,true);
    const fill=txt=>{if(/\[[A-G][^\]]*\]|\{\s*title/i.test(txt)){const r=chordproToRaw(txt);$('#fr').value=r.raw.join('\n');if(r.meta.t&&!$('#ft').value)$('#ft').value=r.meta.t;if(r.meta.a&&!$('#fa').value)$('#fa').value=r.meta.a;if(r.meta.k&&!$('#fk').value)$('#fk').value=r.meta.k}else $('#fr').value=txt};
    $('#fr').addEventListener('paste',e=>{const txt=(e.clipboardData||window.clipboardData).getData('text');if(/\[[A-G][^\]]*\]/.test(txt)){e.preventDefault();fill(txt)}});
    /* o tom manda: a cifra está escrita nas formas `wk`; ao salvar, é transposta para as formas de tom − capo */
    const raw0=$('#fr').value;let wkFix=null;
    const rawNow=()=>$('#fr').value.split(/\r?\n/);
    const wkNow=()=>wkFix||(song&&$('#fr').value===raw0?song.k:writtenKey(rawNow(),$('#fi').value,$('#fk').value.trim(),$('#fcp').value,''));
    const snd=()=>{const tom=$('#fk').value.trim(),cp=+$('#fcp').value,f=formaDe(tom,cp),w=wkNow(),wi=keyInfo(w),fi=keyInfo(f);
      $('#fsnd').innerHTML=formaHint(tom,cp)+(wi&&fi&&wi.pc!==fi.pc?' Os acordes escritos (formas de '+esc(w)+') serão transpostos para '+esc(f)+' ao salvar.':'')};
    $('#fk').oninput=snd;$('#fcp').onchange=snd;$('#fr').addEventListener('input',()=>{wkFix=null});snd();
    /* capotraste escrito na cifra colada: ajusta o campo e tira a linha (as formas ficam como estão; o tom passa a ser o que soa) */
    const detect=()=>{if(+$('#fcp').value)return;const x=applyCapo({k:$('#fk').value.trim(),raw:rawNow(),intro:$('#fi').value},0,'');if(x.capo){$('#fcp').value=x.capo;$('#fk').value=soundsIn(x.k,x.capo);$('#fr').value=x.raw.join('\n');wkFix=x.k;snd();toast('Capotraste na '+x.capo+'ª casa encontrado na cifra: confira o tom')}};
    $('#fr').addEventListener('blur',detect);
    $('#cx').onclick=closeModal;
    if($('#dl'))$('#dl').onclick=()=>askConfirm(pendingSong(song)?'Recusar “'+song.t+'”? A música é apagada junto com os rótulos novos que vieram com ela e sai dos repertórios.':'Excluir “'+song.t+'” do acervo de todos?',async()=>{try{if(pendingSong(song)){await rejectSong(song);closeModal()}else{const d=Object.assign({},song,{del:true});await be.saveSongs([d]);mergeSongs([Object.assign(d,{upd:new Date().toISOString()})])}location.hash='#/'}catch(e){toast(errMsg(e))}});
    $('#sv').onclick=async()=>{
      detect();const vid=ytId($('#fv').value.trim());if($('#fv').value.trim()&&!vid){toast('Link do YouTube não reconhecido');return}
      const bt=$('#fbpm').value.trim(),bpm=bt?+bt.replace(/\D/g,''):null;if(bt&&!(bpm>=30&&bpm<=240)){toast('Andamento: use um número entre 30 e 240 BPM, ou deixe vazio');$('#fbpm').focus();return}
      const rt=retune({raw:$('#fr').value.replace(/\t/g,'        ').split(/\r?\n/).map(l=>l.trimEnd()),intro:$('#fi').value.trim()},$('#fk').value.trim(),$('#fcp').value,wkNow());
      const d={t:$('#ft').value.trim()||'Sem título',a:$('#fa').value.trim(),comp:$('#fc').value.trim(),k:rt.k,capo:rt.capo,bpm,ts:$('#fts').value||null,video:vid||(song&&!$('#fv').value.trim()?'':(song&&song.video)||''),intro:rt.intro,raw:rt.raw,tags:sortTags([...sel]),review:[]};
      const out=isNew?Object.assign({id:CSImport.slugify(d.t,new Set(cacheSongs.map(x=>x.id))),c:null,src:'Cadastro manual',isNew:true},d):Object.assign({},song,d);
      $('#sv').disabled=true;$('#sv').textContent='Salvando…';
      try{const r=await saveSongEdits([out]);closeModal();
        if(r.sugg.length)toast('Sugestão enviada. Um administrador vai avaliar.');else toast(isNew&&!isAdmin()?'Música enviada para avaliação':'Música salva');
        if(isNew)location.hash='#/m/'+out.id;else route()}
      catch(e){$('#sv').disabled=false;$('#sv').textContent=asSug?'Enviar sugestão':'Salvar música';toast(errMsg(e))}
    };
  });
}

/* ====================== repertórios ====================== */
const TYPES=['Missa','Grupo de oração','Encontro / acampamento','Retiro','Ensaio','Outro'];
const fmtDate=d=>d?new Date(d+'T12:00:00').toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'}):'';
let setsState={q:'',f:'todos'};
function viewSetlists(){
  const all=setlists.filter(s=>!s.del).sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(a.name||'').localeCompare(b.name||''));
  const nSh=all.filter(s=>s.shared||isMemberSet(s)).length,nM=all.filter(s=>s.type==='Missa').length,nO=all.length-nM,nOff=all.filter(s=>offlineSets[s.id]).length;
  view.innerHTML='<div class="page-pad"><div class="rep-head"><h2 class="view">Repertórios</h2><div class="btns"><button class="btn gold" id="nm">Montar missa</button><button class="btn" id="nw">Novo repertório</button><button class="btn ghost" id="more" aria-haspopup="dialog">Importar…</button></div></div>'+
    '<div class="search"><input id="rq" type="search" placeholder="Buscar por nome, data, tipo ou música" value="'+esc(setsState.q)+'" aria-label="Buscar repertório"></div>'+
    '<div class="chips" role="tablist">'+[['todos','Todos',all.length],['missa','Missas',nM],['outros','Outros',nO],['off','Baixados',nOff],...(nSh?[['sh','Compartilhados comigo',nSh]]:[])].map(([k,l,n])=>'<button class="chip'+(setsState.f===k?' on':'')+'" data-f="'+k+'" role="tab" aria-selected="'+(setsState.f===k)+'">'+l+' <small>'+n+'</small></button>').join('')+'</div>'+
    '<div id="rl"></div><p class="hint" style="margin-top:18px"><a href="#/offline" class="lnk">Ver o que está guardado no aparelho e liberar espaço</a></p></div>';
  const draw=()=>{
    const ws=norm(setsState.q).split(/\s+/).filter(Boolean);
    const list=all.filter(s=>(setsState.f==='todos'||(setsState.f==='missa'&&s.type==='Missa')||(setsState.f==='outros'&&s.type!=='Missa')||(setsState.f==='off'&&offlineSets[s.id])||(setsState.f==='sh'&&(s.shared||isMemberSet(s))))&&
      (!ws.length||(()=>{const hay=norm([s.name,s.type,fmtDate(s.date),s.date,...s.items.map(it=>{const x=byId.get(it.sid);return x?x.t:''})].join(' '));return ws.every(w=>hay.includes(w))})()));
    $('#rl').innerHTML=list.length?'<ul class="list">'+list.map(s=>'<li><a href="#/r/'+s.id+'"><span class="t">'+esc(s.name)+(offlineSets[s.id]?'<span class="flag off">off-line</span>':'')+(s.shared||isMemberSet(s)?'<span class="flag sh">compartilhado</span>':'')+'</span><span class="a">'+esc([fmtDate(s.date),s.type,s.items.length+' música'+(s.items.length===1?'':'s')].filter(Boolean).join(', '))+'</span></a></li>').join('')+'</ul>':
      '<p class="empty">'+(all.length?'Nenhum repertório encontrado para esta busca.':'Nenhum repertório ainda. Monte a missa do domingo ou crie um repertório para o próximo encontro e escolha o tom e o capo de cada música.')+'</p>';
  };
  draw();
  $('#rq').oninput=e=>{setsState.q=e.target.value;draw()};
  $$('.chips .chip').forEach(b=>b.onclick=()=>{setsState.f=b.dataset.f;$$('.chips .chip').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-selected',x===b)});draw()});
  $('#nm').onclick=()=>{if(needLogin('montar missas'))return;editSetlistMeta(null,null,null,'Missa')};
  $('#nw').onclick=()=>{if(needLogin('criar repertórios'))return;editSetlistMeta(null)};
  $('#more').onclick=()=>{if(needLogin('importar repertórios'))return;openModal(mHead('Importar repertório','as músicas que já estão no app entram direto')+mGroup([
    mItem('ir','pdf','De PDF, Word ou link','reconhece as músicas e as partes da missa'),
    mItem('','file','Abrir arquivo .json','exportado de outro aparelho','','label').replace('</label>','<input type="file" id="imp" accept=".json,application/json" hidden></label>')]),
    m=>{$('#ir',m).onclick=()=>{closeModal();location.hash='#/r/importar'};$('#imp',m).onchange=e=>{closeModal();importSetlist(e.target.files[0])}})};
}
function editSetlistMeta(sl,after,onNew,presetType){
  const s=sl||{name:presetType==='Missa'?'Missa '+fmtDate(today()):'',date:today(),type:presetType||'Grupo de oração'};
  openModal('<h3>'+(sl?'Dados do repertório':presetType==='Missa'?'Montar missa':'Novo repertório')+'</h3><div class="field"><label for="sn">Nome do evento</label><input id="sn" value="'+esc(s.name)+'" placeholder="Ex.: Acampamento ASP 2027"></div>'+
    '<div class="grid2"><div class="field"><label for="sd">Data</label><input id="sd" type="date" value="'+esc(s.date||'')+'"></div><div class="field"><label for="sy">Tipo</label><select id="sy">'+TYPES.map(t=>'<option'+(t===s.type?' selected':'')+'>'+t+'</option>').join('')+'</select></div></div>'+
    '<div class="btns"><button class="btn gold" id="ok">'+(sl?'Salvar':'Criar')+'</button><button class="btn ghost" id="cx">Cancelar</button></div>'+(sl?'':'<p class="hint" style="margin-top:14px">Já tem a lista pronta? <button class="lnk" id="toimp">Importar de PDF, Word ou link</button></p>'),
  ()=>{$('#cx').onclick=closeModal;$('#sn').focus();if($('#toimp'))$('#toimp').onclick=()=>{closeModal();location.hash='#/r/importar'};$('#ok').onclick=()=>{
    const name=$('#sn').value.trim();if(!name){$('#sn').focus();return}
    if(sl){Object.assign(sl,{name,date:$('#sd').value,type:$('#sy').value});saveSets(sl);closeModal();after&&after();return}
    const n={id:uid(),name,date:$('#sd').value,type:$('#sy').value,items:[],owner:PERFIL&&PERFIL.id};
    if(n.type==='Missa')n.items=[];
    setlists.push(n);saveSets(n);closeModal();if(onNew){onNew(n);saveSets(n);return}location.hash='#/r/'+n.id;
  }});
}
const repQ={},REP_BUSCA_MIN=5;
function viewSetlist(id){
  const sl=setlists.find(s=>s.id===id&&!s.del);if(!sl){view.innerHTML='<p class="empty page-pad">Repertório não encontrado.</p>';return}
  const ed=canEditSet(sl),keys=canKeys(sl);
  const draw=()=>{
    view.innerHTML='<div class="page-pad"><button class="backlnk" id="rback" type="button">'+IC.back+'<span>Repertórios</span></button><div class="rep-head"><div><h2 class="view" style="margin-bottom:2px">'+esc(sl.name)+'</h2><div class="meta">'+esc([fmtDate(sl.date),sl.type].filter(Boolean).join(', '))+(ed?' <button class="btn ghost" id="me" style="padding:3px 10px;margin-left:6px">Alterar</button>':'')+'</div></div>'+
      '<div class="btns"><button class="btn gold" id="play"'+(sl.items.length?'':' disabled')+'>Modo palco</button><button class="btn" id="pdf"'+(sl.items.length?'':' disabled')+'>PDF com índice</button><button class="btn" id="wd"'+(sl.items.length?'':' disabled')+' title="Só as letras, uma música por página, para montar os slides">Word para data show</button><button class="btn ghost" id="mais" aria-haspopup="dialog">Mais…</button></div></div>'+visLine(sl)+(sl.items.length?'<p class="hint lockline">'+(keys?'Os tons e capos abaixo ficam salvos neste repertório, para todos que o recebem. As músicas da biblioteca não mudam.':'🔒 Tons e capos definidos por quem criou o repertório. Você pode usar outro capo só no seu aparelho, dentro da música.')+'</p>':'')+(offlineSets[sl.id]?'<p class="hint" style="margin:-4px 0 10px">Disponível off-line neste aparelho.</p>':'')+
      (sl.items.length>=REP_BUSCA_MIN?'<div class="search repsearch"><input id="rq" type="search" placeholder="Buscar neste repertório: nome, trecho da letra, artista ou nota" aria-label="Buscar neste repertório" autocomplete="off" enterkeyhint="go" value="'+esc(repQ[sl.id]||'')+'"><span class="rqn" id="rqn" aria-live="polite"></span></div>':'')+'<ol class="items">'+sl.items.map((it,i)=>{const s=byId.get(it.sid);if(!s)return'<li class="item" data-ri="'+i+'"><span class="num">'+(i+1)+'</span><span class="nm gone">Música em avaliação ou removida</span>'+(ed?'<span class="mv"><button data-a="rm" data-i="'+i+'" aria-label="Remover">✕</button></span>':'<span></span>')+'</li>';
        const ks=keyChoices(s),sm=itemSemi(s,it),cp=itemCapo(s,it),mc=capoMine(sl,it),acv=keyName(s,0),dif=sm!==0||cp!==(s.capo||0);
        return'<li class="item" data-ri="'+i+'"><span class="num">'+(i+1)+'</span><a class="nm" href="#/m/'+encodeURIComponent(s.id)+'?r='+sl.id+'&i='+i+'">'+esc(s.t)+'</a>'+(ed?'<span class="mv"><button data-a="up" data-i="'+i+'" aria-label="Subir">↑</button><button data-a="dn" data-i="'+i+'" aria-label="Descer">↓</button><button data-a="rm" data-i="'+i+'" aria-label="Remover">✕</button></span>':'<span></span>')+
        '<div class="opts">'+(ks.length?'<select data-f="tom" data-i="'+i+'" aria-label="Tom deste repertório"'+(sm?' class="chg"':'')+(keys?'':' disabled')+'>'+ks.map(k=>'<option value="'+k.semi+'"'+(k.semi===sm?' selected':'')+'>Tom '+esc(k.name)+(k.semi===0?' (acervo)':'')+'</option>').join('')+'</select>':'')+
        '<select data-f="capo" data-i="'+i+'" aria-label="Capo deste repertório"'+(cp!==(s.capo||0)?' class="chg"':'')+(keys?'':' disabled')+'>'+[0,1,2,3,4,5,6,7,8,9].map(c=>'<option value="'+c+'"'+(c===cp?' selected':'')+'>'+(c?'Capo '+c:'Sem capo')+'</option>').join('')+'</select>'+
        (keys&&dif?'<button class="lnk rst" data-rst="'+i+'" title="Voltar ao tom e capo do acervo">↺ acervo: '+esc(acv)+(s.capo?', capo '+s.capo:'')+'</button>':(dif?'<span class="acv">no acervo: '+esc(acv)+'</span>':''))+
        (mc!=null?'<span class="acv mine">seu capo: '+mc+' (só neste aparelho)</span>':'')+
        '<input class="nt" data-f="note" data-i="'+i+'" value="'+esc(it.note||'')+'" placeholder="'+(sl.type==='Missa'?'Parte da missa (ex.: Entrada)':'Nota (ex.: intro só violão)')+'"'+(ed?'':' disabled')+'></div></li>'}).join('')+'</ol><p class="empty" id="rqv" hidden>Nenhuma música deste repertório com essa busca.</p>'+
      (sl.items.length?'':'<p class="empty">Repertório vazio. Adicione as músicas na ordem em que serão tocadas.</p>')+
      (ed?'<div class="btns" style="margin-top:16px"><button class="btn" id="add">Adicionar músicas</button></div>':'')+'</div>';
    if($('#me'))$('#me').onclick=()=>editSetlistMeta(sl,draw);
    if($('#add'))$('#add').onclick=()=>pickSongs(sl,draw);
    $('#play').onclick=()=>location.hash='#/palco/'+sl.id+'/0';
    $('#pdf').onclick=()=>makeSetlistPdf(sl);
    $('#rback').onclick=()=>{location.hash='#/r'};
    $('#wd').onclick=()=>exportWord(sl);
    $('#mais').onclick=()=>openModal(mHead(sl.name,[fmtDate(sl.date),sl.type,sl.items.length+' músicas'].filter(Boolean).join(' | '))+
      mGroup([mItem('lnk','link','Compartilhar link','quem receber abre no app, sem precisar de conta'),mItem('psh','share','Compartilhar PDF','com índice, para WhatsApp ou e-mail'),mItem('off','cloud',offlineSets[sl.id]?'Atualizar cópia off-line':'Baixar para usar off-line','funciona sem internet neste aparelho'),mItem('cp','copy','Copiar repertório','cria “'+copyName(sl.name)+'”'),mItem('exp','file','Exportar arquivo (.json)','para abrir em outro aparelho')])+
      (isOwnerSet(sl)&&logged()?mGroup([sl.token?mItem('stop','lock','Parar de compartilhar','gera um link novo e tira o acesso de quem recebeu'):'',mItem('del','trash','Excluir repertório','as músicas continuam na biblioteca','danger')]):'')+
      (sl.shared||isMemberSet(sl)?mGroup([mItem('unsh','out','Sair deste repertório','deixa de aparecer na sua lista','danger')]):''),
    m=>{
      $('#psh',m).onclick=()=>{closeModal();makeSetlistPdf(sl)};
      $('#lnk',m).onclick=()=>{closeModal();shareSetLink(sl,draw)};
      if($('#stop',m))$('#stop',m).onclick=()=>{closeModal();askConfirm('Parar de compartilhar “'+sl.name+'”? O link atual deixa de funcionar e quem recebeu perde o acesso. Você pode compartilhar de novo com um link novo.',()=>stopSharing(sl,draw))};
      if($('#unsh',m))$('#unsh',m).onclick=()=>{closeModal();leaveSet(sl)};
      $('#off',m).onclick=()=>{closeModal();downloadOffline(sl,draw)};
      $('#cp',m).onclick=()=>{closeModal();if(needLogin('copiar repertórios'))return;copySetlist(sl)};
      $('#exp',m).onclick=()=>{closeModal();exportSetlist(sl)};
      if($('#del',m))$('#del',m).onclick=()=>{closeModal();askConfirm('Excluir o repertório “'+sl.name+'”? As músicas continuam na biblioteca.',()=>{sl.del=true;saveSets(sl);location.hash='#/r'})};
    });
    $$('.mv button').forEach(b=>b.onclick=()=>{const i=+b.dataset.i,a=b.dataset.a;const it=sl.items;if(a==='rm')it.splice(i,1);else{const j=a==='up'?i-1:i+1;if(j<0||j>=it.length)return;[it[i],it[j]]=[it[j],it[i]]}saveSets(sl);draw()});
    $$('[data-f]').forEach(el=>el.onchange=()=>{const it=sl.items[+el.dataset.i],s=byId.get(it.sid);const f=el.dataset.f;
      if(f==='note')it.note=el.value;else if(!keys)return;else if(f==='tom')setItemTom(s,it,+el.value);else it.capo=+el.value;
      saveSets(sl);if(f!=='note')draw()});
    $$('[data-rst]').forEach(b=>b.onclick=()=>{const it=sl.items[+b.dataset.rst],s=byId.get(it.sid);setItemTom(s,it,0);it.capo=s.capo||0;saveSets(sl);draw();toast('Tom e capo do acervo')});
    const rq=$('#rq');if(rq){
      const filtra=()=>{const ws=norm(rq.value).split(/\s+/).filter(Boolean);let n=0,first=null;
        $$('.items > li[data-ri]').forEach(li=>{const i=+li.dataset.ri,it=sl.items[i],s=it&&byId.get(it.sid);
          const hay=s?searchIndex(s)+' '+norm(it.note||'')+' '+(i+1):'';const ok=!ws.length||ws.every(w=>hay.includes(w));
          li.hidden=!ok;if(ok){n++;if(!first&&s)first=li}});
        $('#rqn').textContent=ws.length?n+' de '+sl.items.length:'';$('#rqv').hidden=!ws.length||n>0;return first};
      rq.oninput=()=>{repQ[sl.id]=rq.value;filtra()};
      rq.onkeydown=e=>{if(e.key==='Enter'){const f=filtra();if(f){e.preventDefault();const a=$('a.nm',f);if(a)location.hash=a.getAttribute('href')}}else if(e.key==='Escape'&&rq.value){rq.value='';repQ[sl.id]='';filtra()}};
      rq.addEventListener('search',()=>{repQ[sl.id]=rq.value;filtra()});
      filtra();}
  };
  draw();
}
function pickSongs(sl,done){
  let q='';const chosen=[];
  const isMissa=sl.type==='Missa';
  openModal('<h3>Adicionar músicas</h3><div class="search"><input id="pq" type="search" placeholder="Buscar título, trecho ou rótulo (ex.: Ofertório)" aria-label="Buscar"></div><ul class="list" id="pl" style="max-height:52dvh;overflow:auto"></ul><div class="btns" style="margin-top:12px"><button class="btn gold" id="pa">Adicionar</button><button class="btn ghost" id="cx">Cancelar</button></div>',
  ()=>{
    const draw=()=>{const ws=norm(q).split(/\s+/).filter(Boolean);const list=SONGS.filter(s=>ws.every(w=>searchIndex(s).includes(w))).slice(0,200);
      $('#pl').innerHTML=list.map(s=>'<li><label class="row" style="cursor:pointer"><span class="t"><input type="checkbox" data-id="'+esc(s.id)+'"'+(chosen.includes(s.id)?' checked':'')+'> '+esc(s.t)+'</span><span class="a">'+esc(s.a)+tagsHTML(s.tags)+'</span><span class="k">'+esc(s.k)+'</span></label></li>').join('');
      $$('#pl input').forEach(c=>c.onchange=()=>{const i=chosen.indexOf(c.dataset.id);if(c.checked&&i<0)chosen.push(c.dataset.id);else if(!c.checked&&i>=0)chosen.splice(i,1);$('#pa').textContent=chosen.length?'Adicionar '+chosen.length:'Adicionar'})};
    draw();$('#pq').oninput=e=>{q=e.target.value;draw()};$('#cx').onclick=closeModal;
    $('#pa').onclick=()=>{const mt=TAGS.filter(t=>t.grupo==='missa').map(t=>t.nome);
      for(const id of chosen){const s=byId.get(id);const note=isMissa?(sortTags((s.tags||[]).filter(t=>mt.includes(t)))[0]||''):'';sl.items.push({sid:id,tom:keyName(s,0),semi:0,capo:s.capo||0,note})}
      saveSets(sl);closeModal();done();if(chosen.length)toast(chosen.length+' adicionada'+(chosen.length>1?'s':''))};
  });
}
function addToSetlist(song,st){
  const mine=setlists.filter(s=>!s.del&&canEditSet(s));
  openModal('<h3>Adicionar ao repertório</h3><p class="hint">Entra no tom '+esc(keyName(song,st.semi))+(st.capo?', capo '+st.capo:'')+'.</p>'+mine.map(s=>'<button class="opt" data-id="'+s.id+'"><span>'+esc(s.name)+'</span><small>'+esc(fmtDate(s.date))+'</small></button>').join('')+'<button class="opt" id="nn"><span>Novo repertório…</span></button>',
  m=>{$$('.opt[data-id]',m).forEach(b=>b.onclick=()=>{const s=setlists.find(x=>x.id===b.dataset.id);s.items.push({sid:song.id,tom:keyName(song,st.semi),semi:st.semi,capo:st.capo,note:''});saveSets(s);closeModal();toast('Adicionada a “'+s.name+'”')});
    $('#nn').onclick=()=>editSetlistMeta(null,null,n=>{n.items.push({sid:song.id,tom:keyName(song,st.semi),semi:st.semi,capo:st.capo,note:''});toast('Repertório criado com esta música')})});
}
function exportSetlist(sl){
  const songs=sl.items.map(it=>byId.get(it.sid)).filter(Boolean).map(s=>({id:s.id,t:s.t,a:s.a,comp:s.comp||'',k:s.k,capo:s.capo||0,video:s.video||'',intro:s.intro,raw:s.raw,tags:s.tags}));
  download((sl.name||'repertorio').replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'-')+'.json',JSON.stringify({app:'cifra-smart',v:2,setlist:Object.assign({},sl,{owner:undefined}),songs},null,1));
}
/* baixar para usar sem internet: atualiza as músicas, guarda tudo no aparelho e o app em cache */
let offlineSets=store.get('offlineSets',{});
async function downloadOffline(sl,done){
  if(!navigator.onLine){toast(offlineSets[sl.id]?'Este repertório já está no aparelho e funciona sem internet.':'Conecte à internet para baixar.');return}
  toast('Baixando para usar off-line…');
  try{
    await syncAll(true);
    const files=['./','index.html','app.css','app.js','import.js','vendor/supabase.js','vendor/docx.min.js','vendor/jspdf.min.js','vendor/atkinson-400.ttf','vendor/atkinson-700.ttf','assets/marca/icone-pdf.png','assets/marca/wordmark-pdf.png','manifest.webmanifest',IMG.logo,IMG.wm,
      'assets/fonts/atkinson-hyperlegible-next-latin-400-normal.woff2','assets/fonts/atkinson-hyperlegible-next-latin-700-normal.woff2','assets/fonts/atkinson-hyperlegible-next-latin-800-normal.woff2'];
    if('caches' in window){const c=await caches.open('cs-offline');await Promise.all(files.map(f=>fetch(f,{cache:'reload'}).then(r=>r.ok&&c.put(f,r)).catch(()=>{})))}
    try{navigator.storage&&navigator.storage.persist&&await navigator.storage.persist()}catch(e){}
    const miss=sl.items.filter(it=>!byId.get(it.sid)).length;
    offlineSets[sl.id]=new Date().toISOString();store.set('offlineSets',offlineSets);persistSongs();
    toast(miss?'Baixado, mas '+miss+' música(s) não estão no acervo.':'Pronto: “'+sl.name+'” funciona sem internet neste aparelho.');
    done&&done();
  }catch(e){toast('Não foi possível baixar: '+errMsg(e))}
}
function copyName(name){
  const base=String(name||'Repertório').replace(/\s*[-–(]?\s*c[óo]pia\s*\d+\s*\)?\s*$/i,'').trim();
  const used=new Set(setlists.filter(x=>!x.del).map(x=>x.name));
  for(let n=1;n<1000;n++){const c=base+' cópia '+String(n).padStart(2,'0');if(!used.has(c))return c}
  return base+' cópia';
}
function copySetlist(sl){
  const n={id:uid(),name:copyName(sl.name),date:sl.date,type:sl.type,items:JSON.parse(JSON.stringify(sl.items||[])),owner:PERFIL&&PERFIL.id};
  setlists.push(n);saveSets(n);location.hash='#/r/'+n.id;toast('Cópia criada: '+n.name);
}
function importSetlist(f){
  if(!f)return;const r=new FileReader();r.onload=()=>{try{const d=JSON.parse(r.result);if(!d.setlist)throw 0;
    const missing=(d.songs||[]).filter(s=>!byId.has(s.id));
    const n=Object.assign({},d.setlist,{id:uid(),owner:PERFIL&&PERFIL.id,del:false,token:null,shared:false});
    n.items=(n.items||[]).filter(it=>byId.has(it.sid));
    setlists.push(n);saveSets(n);location.hash='#/r/'+n.id;
    toast(missing.length?'Repertório importado. '+missing.length+' música(s) não estão no acervo e ficaram de fora.':'Repertório importado');
  }catch(e){toast('Arquivo inválido: escolha um .json exportado por este app')}};r.readAsText(f);
}
