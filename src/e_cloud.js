/* ====================== enviar músicas (PDF, Word, texto, link) ====================== */
const AUDIO_EXT=/\.(mp3|m4a|wav|ogg|aac|flac)$/i;
/* cifra vinda de um link de site de cifras → formato de música do importador */
function linkSong(d){
  const src=String(d.texto||'').split('\n'),lines=[];
  for(const l of src){const m=/^(\s*\[[^\]]+\])\s+(\S.*)$/.exec(l);if(m&&CSImport.isChordLine(m[2])){lines.push(m[1].trim());lines.push(m[2])}else lines.push(l)}
  let intro='';
  if(/^\[\s*intro/i.test((lines[0]||'').trim())&&lines[1]&&CSImport.isChordLine(lines[1])){let j=1;const parts=[];while(j<lines.length&&lines[j].trim()&&CSImport.isChordLine(lines[j])){parts.push(lines[j].trim());j++}intro=parts.join(' ').replace(/\s+/g,' ');lines.splice(0,j)}
  const segs=CSImport.segment(CSImport.parseTxt([d.titulo||'Sem título','Tom: '+(d.tom||'C'),''].concat(lines).join('\n')),d.titulo||'Sem título');
  const raw=segs.length?[].concat(...segs.map((x,i)=>i?[''].concat(x.title_full?[x.title_full]:[],x.raw):x.raw)):lines;
  const prop=segs.length?Math.max(...segs.map(x=>x.prop||0)):0;
  const roots=new Set();for(const l of raw)if(CSImport.isChordLine(l))for(const c of l.trim().split(/\s+/)){const m=/^([A-G][#b]?)/.exec(c);if(m)roots.add(m[1])}
  const first=(()=>{for(const l of raw)if(CSImport.isChordLine(l)){const m=/^([A-G][#b]?m?)/.exec(l.trim());if(m)return m[1]}const m=/^([A-G][#b]?m?)/.exec(intro);return m?m[1]:''})();
  const tr=/^([A-G][#b]?)/.exec(d.tom||'');const k=tr&&roots.has(tr[1])?d.tom:first;
  const x={title_full:d.titulo||'Sem título',a:d.artista||'',comp:d.compositor||'',k:d.capo?(d.tom||k):k,intro,note:'',raw,prop,video:d.video||'',src:d.fonte||''};
  applyCapo(x,d.capo||0,d.forma||'');
  if(!d.capo&&d.tom&&k!==d.tom)x.note='No site de origem: tom '+d.tom;
  return x;
}
/* seletor de capotraste e o tom que soa */
const capoOpts=c=>Array.from({length:10},(_,i)=>'<option value="'+i+'"'+(i===(+c||0)?' selected':'')+'>'+(i?i+'ª casa':'sem capo')+'</option>').join('');
function viewUpload(){
  let items=[],audios=[];const global=new Set();
  view.innerHTML='<div class="page-pad"><h2 class="view">Enviar músicas</h2>'+
    '<p class="hint">Envie arquivos em Word (.docx), PDF ou texto (.txt), ou cole o link de uma cifra de um site de cifras. O app separa as músicas, lê título, artista, tom e cifra, e avisa quando a música já existe: nesse caso ela não é duplicada, só recebe os rótulos novos.</p>'+
    '<label class="drop" id="drop"><input type="file" id="fi" multiple accept=".docx,.pdf,.txt,.cho,.chopro" hidden><b>Escolher arquivos</b><p>ou arraste para cá</p></label>'+
    '<div class="linkrow"><input id="lnk" type="url" inputmode="url" placeholder="Cole o link da música no site de cifras" aria-label="Link da cifra"><button class="btn" id="lnkb">Importar link</button></div>'+
    '<details style="margin-top:12px"><summary class="btn ghost" style="display:inline-block">Colar uma cifra</summary><div class="field" style="margin-top:10px"><textarea id="paste" spellcheck="false" style="min-height:30dvh" placeholder="Título\nArtista\nTom: G\n\nG          D\nLetra da música…"></textarea></div><button class="btn" id="readp">Ler texto colado</button></details>'+
    '<div id="glob" hidden><h3 class="grp">Rótulos para todas as músicas deste envio</h3><div id="gcl"></div></div><div id="out"></div><div id="act"></div></div>';
  const drop=$('#drop'),fi=$('#fi');
  ['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over')}));
  ['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over')}));
  drop.addEventListener('drop',e=>handle([...e.dataTransfer.files]));
  fi.onchange=()=>{handle([...fi.files]);fi.value=''};
  $('#readp').onclick=()=>{const t=$('#paste').value;if(!t.trim())return;const lines=CSImport.parseTxt(t);addSongs('Texto colado',CSImport.segment(lines,'Sem título'),null)};
  mountCloud($('#gcl'),global,true,()=>{});
  const lnkGo=async()=>{const url=$('#lnk').value.trim();if(!url)return;if(!navigator.onLine){toast('Importar por link precisa de internet');return}
    const b=$('#lnkb');b.disabled=true;b.textContent='Buscando…';
    try{const d=await be.importLink(url);addSongs('link',[linkSong(d)],null);$('#lnk').value='';toast('Cifra lida: '+(d.titulo||'sem título'))}
    catch(e){const m=document.createElement('p');m.className='msg err';m.textContent=url+': '+(e.message||e);$('#out').prepend(m)}
    b.disabled=false;b.textContent='Importar link'};
  $('#lnkb').onclick=lnkGo;$('#lnk').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();lnkGo()}};
  async function handle(files){
    for(const f of files){
      if(AUDIO_EXT.test(f.name)||(f.type||'').startsWith('audio/')){const m=document.createElement('p');m.className='msg err';m.textContent=f.name+': áudio não é aceito. Envie a cifra em Word, PDF, texto ou pelo link.';$('#out').appendChild(m);continue}
      const box=document.createElement('p');box.className='hint';box.textContent='Lendo '+f.name+'…';$('#out').appendChild(box);
      try{const r=await CSImport.readFile(f);box.remove();addSongs(r.name,r.songs,f)}
      catch(e){box.className='msg err';box.textContent=f.name+': '+(e.message||e)}
    }
    draw();
  }
  function guessSong(name){const n=norm(name.replace(/\.[^.]+$/,'')).replace(/[_-]+/g,' ');let best=null,sc=0;for(const s of SONGS){const t=norm(s.t);if(n.includes(t)&&t.length>sc){best=s.id;sc=t.length}}return best}
  function addSongs(fname,songs,file){
    const fileTags=CSImport.tagsFromText(fname);
    const taken=new Set(cacheSongs.map(s=>s.id).concat(items.filter(x=>x.newId).map(x=>x.newId)));
    for(const it of songs){
      const [base,paren]=CSImport.splitTitle(it.title_full);
      const tags=new Set(fileTags.concat(CSImport.tagsFromText(paren),paren?[]:CSImport.tagsFromText(base)).filter(t=>t!=='Adoração'||!paren));
      const match=CSImport.findMatch(it,SONGS);
      const lyric=it.raw.some(l=>l.trim()&&!CSImport.isChordLine(l));
      const cx=it.capo!=null?{k:it.k,capo:it.capo,raw:it.raw,note:it.note,intro:it.intro}:applyCapo({k:it.k,raw:it.raw,note:it.note,intro:it.intro},0,'');
      items.push({file,fname,t:base,a:it.a,comp:it.comp||'',k:cx.k,wk:cx.k,tom:cx.k?soundsIn(cx.k,cx.capo||0):'',capo:cx.capo||0,video:it.video||'',srcUrl:it.src||'',intro:it.intro,note:[cx.note,paren&&!CSImport.tagsFromText(paren).length?paren:''].filter(Boolean).join('; '),raw:cx.raw,prop:it.prop,tags,match,include:lyric,asNew:false,newId:CSImport.slugify(base,taken)});
    }
    $('#glob').hidden=false;draw();
  }
  function draw(){
    const out=$('#out');
    out.innerHTML=items.map((x,i)=>'<div class="up'+(x.include?'':' off')+'" data-i="'+i+'"><div class="hd"><input type="checkbox" class="inc"'+(x.include?' checked':'')+' aria-label="Incluir"><input type="text" class="ti" value="'+esc(x.t)+'" aria-label="Título">'+
      (x.match&&!x.asNew?'<span class="st ref">Já existe: '+esc(x.match.t)+(x.match.a?', '+esc(x.match.a):'')+'</span>':'<span class="st nova">Nova</span>')+'</div>'+
      '<div class="hd" style="margin-top:8px"><input type="text" class="ar" value="'+esc(x.a)+'" placeholder="Artista" aria-label="Artista" style="flex:1;min-width:140px"><label class="mini">Tom<input type="text" class="tm" value="'+esc(x.tom)+'" placeholder="Tom" aria-label="Tom em que a música soa" style="width:70px"></label><label class="mini">Capo<select class="cp" aria-label="Capotraste">'+capoOpts(x.capo)+'</select></label><span class="snd hint" style="margin:0">'+formaHint(x.tom,x.capo)+'</span><span class="hint" style="margin:0">'+esc(x.fname)+'</span></div>'+
      (x.match?'<label class="hint" style="display:block;margin:8px 0 0"><input type="checkbox" class="asn"'+(x.asNew?' checked':'')+'> É outra música (ou outra versão): salvar como nova</label>':'')+
      '<div class="cl" style="margin-top:6px"></div><details><summary class="hint" style="cursor:pointer;margin:0">Ver cifra lida ('+x.raw.length+' linhas)'+(x.prop>2?', alinhamento recalculado':'')+'</summary><pre>'+esc(x.raw.slice(0,60).join('\n'))+'</pre></details></div>').join('')+
      audios.map((x,i)=>'<div class="up" data-a="'+i+'"><div class="hd"><b>♪ '+esc(x.file.name)+'</b><span class="hint" style="margin:0">áudio de referência</span></div><div class="hd" style="margin-top:8px"><input type="search" class="as" placeholder="Buscar a música deste áudio" aria-label="Buscar música"><select class="ass" aria-label="Música">'+audioOptions(x.sid,'')+'</select></div></div>').join('');
    $$('.up[data-i]',out).forEach(el=>{const x=items[+el.dataset.i];
      $('.inc',el).onchange=e=>{x.include=e.target.checked;el.classList.toggle('off',!x.include);act()};
      $('.ti',el).oninput=e=>x.t=e.target.value;$('.ar',el).oninput=e=>x.a=e.target.value;$('.tm',el).oninput=e=>{x.tom=e.target.value.trim();$('.snd',el).innerHTML=formaHint(x.tom,x.capo)};$('.cp',el).onchange=e=>{x.capo=+e.target.value;$('.snd',el).innerHTML=formaHint(x.tom,x.capo)};
      const asn=$('.asn',el);if(asn)asn.onchange=e=>{x.asNew=e.target.checked;draw()};
      mountCloud($('.cl',el),x.tags,false);
    });
    $$('.up[data-a]',out).forEach(el=>{const x=audios[+el.dataset.a];const s=$('.ass',el);s.onchange=()=>{x.sid=s.value||null;act()};$('.as',el).oninput=e=>{s.innerHTML=audioOptions(x.sid,e.target.value)}});
    act();
  }
  function audioOptions(sel,q){const ws=norm(q).split(/\s+/).filter(Boolean);const list=SONGS.filter(s=>s.id===sel||ws.every(w=>norm(s.t+' '+s.a).includes(w))).slice(0,80);return'<option value="">Escolha a música</option>'+list.map(s=>'<option value="'+esc(s.id)+'"'+(s.id===sel?' selected':'')+'>'+esc(s.t)+(s.a?' ('+esc(s.a)+')':'')+'</option>').join('')}
  function act(){
    const inc=items.filter(x=>x.include);const nNew=inc.filter(x=>!x.match||x.asNew).length,nRef=inc.length-nNew,nAud=audios.filter(x=>x.sid).length;
    $('#act').innerHTML=(items.length||audios.length)?'<div class="msg">'+[nNew?nNew+' música'+(nNew>1?'s':'')+' nova'+(nNew>1?'s':''):'',nRef?nRef+' já existente'+(nRef>1?'s':'')+' (só recebe'+(nRef>1?'m':'')+' os rótulos)':'',nAud?nAud+' áudio'+(nAud>1?'s':''):''].filter(Boolean).join(', ')+'.</div><div class="prog" hidden><i></i></div><div class="btns"><button class="btn gold" id="go"'+(nNew+nRef+nAud?'':' disabled')+'>Salvar no acervo</button><button class="btn ghost" id="clr">Limpar</button></div>':'';
    if($('#clr'))$('#clr').onclick=()=>{items=[];audios=[];global.clear();viewUpload()};
    if($('#go'))$('#go').onclick=save;
  }
  async function save(){
    if(!navigator.onLine){toast('Sem internet: conecte-se para salvar no acervo');return}
    const go=$('#go');go.disabled=true;const pr=$('.prog');pr.hidden=false;const bar=$('i',pr);
    const inc=items.filter(x=>x.include);const g=[...global];
    const news=[],refs=new Map();
    for(const x of inc){const tags=sortTags([...new Set([...x.tags,...g])]);
      if(x.match&&!x.asNew){const m=refs.get(x.match.id)||Object.assign({},x.match,{tags:[...(x.match.tags||[])]});for(const t of tags)if(!m.tags.includes(t))m.tags.push(t);m.tags=sortTags(m.tags);refs.set(m.id,m)}
      else{const review=[];if(x.prop>2)review.push('fonte proporcional no original: alinhamento recalculado');if(!x.tom)review.push('tom não informado');const rt=retune({raw:x.raw,intro:x.intro},x.tom,x.capo,x.wk||writtenKey(x.raw,x.intro,x.tom,x.capo));
        news.push({id:x.newId,t:x.t.trim()||'Sem título',a:x.a.trim(),comp:x.comp||'',k:rt.k,capo:rt.capo,video:x.video||'',intro:rt.intro,note:x.note,raw:rt.raw,tags:tags.length?tags:['Outros momentos'],c:null,review,src:x.srcUrl||x.fname,isNew:true})}}
    const files=[...new Set(inc.map(x=>x.file).filter(Boolean))];
    const steps=files.length+(news.length?1:0)+(refs.size?1:0)+audios.filter(x=>x.sid).length;let done=0;const tick=()=>{done++;bar.style.width=Math.round(done/Math.max(1,steps)*100)+'%'};
    try{
      for(const f of files){try{await be.uploadOriginal(f)}catch(e){}tick()}
      let sugN=0;
      if(news.length){await saveSongEdits(news);tick()}
      if(refs.size){sugN=(await saveSongEdits([...refs.values()])).sugg.length;tick()}
      for(const a of audios.filter(x=>x.sid)){await be.uploadAudio(a.sid,a.file);tick()}
      toast((isAdmin()?'Acervo atualizado: ':'Enviado para avaliação: ')+news.length+' nova'+(news.length===1?'':'s')+(refs.size-sugN?', '+(refs.size-sugN)+' com rótulos novos':'')+(sugN?', '+sugN+' sugestão(ões) de rótulo':''));
      items=[];audios=[];location.hash=news.length===1?'#/m/'+news[0].id:'#/';
    }catch(e){go.disabled=false;toast(errMsg(e))}
  }
}

/* ====================== administração ====================== */
async function viewAdmin(){
  view.innerHTML='<div class="page-pad"><h2 class="view">Administração</h2><div class="adm-top"><a class="btn gold" href="#/enviar">Enviar músicas</a><button class="btn" id="anm">Nova música</button><a class="btn" href="#/r/importar">Importar repertório</a>'+(isMaster()?'<a class="btn" href="#/eventos">Registro de eventos</a>':'')+'<a class="btn" href="#/sugestoes" id="afor">Sugestões para o app</a></div>'+
    '<h3 class="grp">Músicas em avaliação</h3><div id="aq" class="users"><p class="hint">Carregando…</p></div>'+
    '<h3 class="grp">Sugestões de correção</h3><div id="as" class="users"><p class="hint">Carregando…</p></div>'+
    '<h3 class="grp">Pessoas <small id="ucount"></small></h3><p class="hint">Quem cria conta já entra como <b>colaborador</b>: envia músicas e sugere correções (que passam pela avaliação) e monta e compartilha repertórios. <b>Administradores</b> validam músicas e aplicam sugestões. Só o <b>Administrador Master</b> muda o perfil das pessoas.</p>'+
    '<div class="search usearch"><input id="uq" type="search" placeholder="Buscar pessoa por nome ou e-mail" aria-label="Buscar pessoa" autocomplete="off"></div><div id="us" class="users"><p class="hint">Carregando…</p></div>'+
    (isMaster()?'<h3 class="grp">Doações <small>só o Administrador Master vê</small></h3><div id="dons" class="users"><p class="hint">Carregando…</p></div>'+
      '<h3 class="grp">Dados do Pix <small>só o Administrador Master vê</small></h3><div id="pixcfg"><p class="hint">Carregando…</p></div>':'')+
    '<h3 class="grp">Compositores</h3><div id="cmp"></div>'+
    '<h3 class="grp">Vídeos e áudios</h3><div id="vds"></div>'+
    '<h3 class="grp">Acervo</h3><p class="hint">'+SONGS.filter(s=>!pendingSong(s)).length+' músicas validadas na nuvem. Para carregar o acervo inicial, escolha o arquivo <b>acervo-inicial.json</b> da pasta do projeto. Músicas que já existem não são sobrescritas.</p>'+
    '<div class="btns"><label class="btn gold">Importar acervo (.json)<input type="file" id="ia" accept=".json,application/json" hidden></label><button class="btn ghost" id="ea">Exportar cópia de segurança</button></div><div id="ip"></div></div>';
  $('#ia').onchange=e=>importAcervo(e.target.files[0]);
  $('#anm').onclick=()=>openEditor(null);
  $('#ea').onclick=()=>download('cifra-smart-backup-'+today()+'.json',JSON.stringify({app:'cifra-smart',v:2,songs:SONGS.filter(s=>!pendingSong(s)).map(s=>({id:s.id,t:s.t,a:s.a,k:s.k,intro:s.intro,note:s.note,raw:s.raw,tags:s.tags,c:s.c,review:s.review,src:s.src})),setlists:setlists.filter(s=>!s.del&&!s.shared).map(s=>Object.assign({},s,{owner:undefined,token:undefined}))}));
  let list=[],sugs=[];
  const nm=id=>{const p=list.find(x=>x.id===id);return p?(p.nome||p.email||''):authorName(id)};
  const drawQueue=()=>{
    const pend=SONGS.filter(pendingSong).sort((a,b)=>(a.upd||'').localeCompare(b.upd||''));
    $('#aq').innerHTML=pend.length?pend.map(s=>'<div class="u" data-sid="'+esc(s.id)+'"><div><b>'+esc(s.t)+'</b> <span class="pill">'+esc(s.k||'sem tom')+'</span><div class="e">'+esc([s.a,nm(s.by)?'enviada por '+nm(s.by):'',(s.tags||[]).join(', ')].filter(Boolean).join(' | '))+'</div></div><div class="acts"><a class="btn" href="#/m/'+encodeURIComponent(s.id)+'">Ver</a><button class="btn gold" data-q="ok">Validar</button><button class="btn ghost danger" data-q="no">Recusar</button></div></div>').join(''):'<p class="hint">Nenhuma música aguardando avaliação.</p>';
    $$('#aq .u').forEach(el=>{const s=byId.get(el.dataset.sid);
      $('[data-q="ok"]',el).onclick=()=>approveSong(s,drawQueue);
      $('[data-q="no"]',el).onclick=()=>askConfirm('Recusar “'+s.t+'”? A música é apagada, sai dos repertórios e os rótulos novos que vieram só com ela também são apagados.',async()=>{try{await rejectSong(s);drawQueue()}catch(e){toast(errMsg(e))}});
    });
  };
  const drawSugs=()=>{
    $('#as').innerHTML=sugs.length?sugs.map(g=>{const s=byId.get(g.sid);return'<div class="u" data-g="'+g.id+'"><div><b>'+esc(s?s.t:g.sid)+'</b><div class="e">'+esc([g.byName||nm(g.by),new Date(g.at).toLocaleDateString('pt-BR')].filter(Boolean).join(' | '))+'</div></div><div class="acts"><button class="btn gold" data-s="ver">Ver e decidir</button></div></div>'}).join(''):'<p class="hint">Nenhuma sugestão pendente.</p>';
    $$('#as [data-g]').forEach(el=>{const g=sugs.find(x=>x.id===el.dataset.g);$('[data-s]',el).onclick=()=>openSuggestion(g,()=>{sugs=sugs.filter(x=>x!==g);drawSugs()})});
  };
  let uq='';
  const draw=()=>{
    const ws=norm(uq).split(/\s+/).filter(Boolean);
    const vis=list.filter(p=>ws.every(w=>norm((p.nome||'')+' '+(p.email||'')+' '+(PAPEL[p.papel]||'')).includes(w)));
    const act=vis.filter(p=>p.status!=='bloqueado'),blk=vis.filter(p=>p.status==='bloqueado');
    const ord={master:0,admin:1,colaborador:2};act.sort((x,y)=>(ord[x.papel]??3)-(ord[y.papel]??3)||(x.nome||x.email||'').localeCompare(y.nome||y.email||''));
    const roleSel=p=>'<label class="rolesel"><span class="sr">Perfil de '+esc(p.nome||p.email)+'</span><select data-role>'+['colaborador','admin','master'].map(r=>'<option value="'+r+'"'+(p.papel===r?' selected':'')+'>'+PAPEL[r]+'</option>').join('')+'</select></label>';
    const canBlock=p=>p.id!==PERFIL.id&&(isMaster()||p.papel==='colaborador');
    const row=(p,acts)=>'<div class="u" data-id="'+p.id+'"><div><b>'+esc(p.nome||'(sem nome)')+'</b> <span class="pill'+(p.papel==='master'?' mst':p.papel==='admin'?' adm':'')+'">'+(PAPEL[p.papel]||p.papel)+'</span><div class="e">'+esc(p.email||'')+'</div></div><div class="acts">'+acts+'</div></div>';
    $('#us').innerHTML=(vis.length?'':'<p class="hint">Ninguém encontrado com “'+esc(uq)+'”.</p>')+
      act.map(p=>row(p,p.id===PERFIL.id?'<span class="hint" style="margin:0">você</span>':(isMaster()?roleSel(p):'')+(canBlock(p)?'<button class="btn ghost danger" data-st="bloqueado">Bloquear</button>':''))).join('')+
      (blk.length?'<p class="hint" style="margin-top:16px"><b>Bloqueados</b> (só consultam, como visitantes)</p>'+blk.map(p=>row(p,canBlock(p)?'<button class="btn" data-st="aprovado">Reativar</button>':'')).join(''):'');
    $('#ucount').textContent=uq?vis.length+' de '+list.length:list.length+' pessoa'+(list.length===1?'':'s');
    $$('#us .u').forEach(el=>{const id=el.dataset.id;const p=list.find(x=>x.id===id);
      const up=async patch=>{try{await be.updatePerfil(id,patch);Object.assign(p,patch);draw();toast('Atualizado')}catch(e){toast(errMsg(e));draw()}};
      $$('[data-st]',el).forEach(b=>b.onclick=()=>up({status:b.dataset.st}));
      const sel=$('[data-role]',el);if(sel)sel.onchange=()=>{const r=sel.value,quem=p.nome||p.email;
        const msg=r==='master'?'Tornar '+quem+' Administrador Master? Poderá mudar o perfil de todos, inclusive o seu.':r==='admin'?(p.papel==='master'?'Revogar o Master de '+quem+'? Continua como administrador, validando músicas.':'Tornar '+quem+' administrador? Poderá validar e recusar músicas e aplicar sugestões.'):'Revogar a administração de '+quem+'? Volta a ser colaborador.';
        askConfirm(msg,()=>up({papel:r}),r==='colaborador'||(r==='admin'&&p.papel==='master')?'Revogar':'Confirmar');
        const m=$('#modal');const ob=new MutationObserver(()=>{if(m.hidden){ob.disconnect();sel.value=p.papel}});ob.observe(m,{attributes:true,attributeFilter:['hidden']})};
    });
  };
  $('#uq').oninput=e=>{uq=e.target.value;draw()};
  drawQueue();drawComposers();drawVideos();if(isMaster()){drawDonations();drawPixConfig()}
  try{list=await be.perfis();list.forEach(p=>PERFIS_CACHE[p.id]=p.nome||p.email||'');store.set('perfisNomes',PERFIS_CACHE);draw();drawQueue()}catch(e){$('#us').innerHTML='<p class="msg err">'+esc(errMsg(e))+'</p>'}
  try{sugs=await be.suggestions();drawSugs()}catch(e){$('#as').innerHTML='<p class="msg err">'+esc(errMsg(e))+'</p>'}
}
/* compositores: busca na internet em lotes, com progresso; o que não for encontrado pode ser preenchido à mão */
let cmpBusy=false;
function drawComposers(msg){
  const box=$('#cmp');if(!box)return;
  const all=SONGS.filter(s=>!pendingSong(s)),com=all.filter(s=>s.comp),sem=all.filter(s=>!s.comp);
  box.innerHTML='<p class="hint"><b>'+com.length+'</b> de '+all.length+' músicas com compositor. A busca consulta a página de cada música em sites de cifras e traz quem compôs. Músicas novas importadas por link já chegam com essa informação.</p>'+
    '<div class="btns"><button class="btn gold" id="cmp-go"'+(sem.length?'':' disabled')+'>Buscar compositores</button>'+(sem.length?'<button class="btn" id="cmp-ver">Ver as '+sem.length+' sem compositor</button>':'')+'</div>'+
    '<div class="prog" id="cmp-p" hidden><i></i></div><p class="hint" id="cmp-m">'+(msg||'')+'</p><ul class="list" id="cmp-l" hidden></ul>';
  const go=$('#cmp-go',box);
  if(go)go.onclick=async()=>{
    go.disabled=true;cmpBusy=true;const p=$('#cmp-p',box),bar=$('i',p),m=$('#cmp-m',box);p.hidden=false;let achou=0,vistas=0,total=null,refazer=false,falhas=0;
    try{
      for(let k=0;k<200;k++){
        let r;try{r=await be.findComposers(refazer)}catch(e){if(++falhas>2)throw e;await new Promise(ok=>setTimeout(ok,1500));continue}
        falhas=0;const n=r.itens.length;vistas+=n;achou+=r.itens.filter(x=>x.compositor).length;
        if(total==null)total=n+r.restantes;bar.style.width=Math.round(vistas/Math.max(1,total)*100)+'%';
        m.textContent='Verificadas '+vistas+' de '+total+'. Compositor encontrado em '+achou+'.';
        if(!r.restantes||!n){if(!refazer&&!n&&vistas===0){refazer=true;continue}break}
      }
      cmpBusy=false;await syncAll(true);
      drawComposers('Busca concluída: compositor encontrado em '+achou+' de '+vistas+' músicas verificadas. As que faltam não foram encontradas com esse título e artista; dá para preencher no Editar música.');
    }catch(e){cmpBusy=false;go.disabled=false;m.textContent='A busca parou: '+errMsg(e)+'. Toque de novo para continuar de onde parou.'}
  };
  const ver=$('#cmp-ver',box);
  if(ver)ver.onclick=()=>{const l=$('#cmp-l',box);l.hidden=!l.hidden;if(!l.hidden)l.innerHTML=sem.sort((a,b)=>a.t.localeCompare(b.t,'pt')).map(s=>'<li><a href="#/m/'+encodeURIComponent(s.id)+'"><span class="t">'+esc(s.t)+'</span><span class="a">'+esc(s.a||'sem artista')+'</span></a></li>').join('')};
}
let vidBusy=false;
function drawVideos(msg){
  const box=$('#vds');if(!box)return;
  const all=SONGS.filter(s=>!pendingSong(s)),com=all.filter(s=>s.video),sem=all.filter(s=>!s.video);
  box.innerHTML='<p class="hint"><b>'+com.length+'</b> de '+all.length+' músicas com vídeo do YouTube. A busca usa o vídeo indicado na página da música no site de cifras e, se não houver, o primeiro resultado do YouTube com título e artista. Quem abre uma música sem vídeo também dispara a busca dela; um link errado se troca em Editar música.</p>'+
    '<div class="btns"><button class="btn gold" id="vd-go"'+(sem.length?'':' disabled')+'>Buscar vídeos que faltam</button></div>'+
    '<div class="prog" id="vd-p" hidden><i></i></div><p class="hint" id="vd-m">'+(msg||'')+'</p>';
  const go=$('#vd-go',box);
  if(go)go.onclick=async()=>{
    go.disabled=true;vidBusy=true;const p=$('#vd-p',box),bar=$('i',p),m=$('#vd-m',box);p.hidden=false;let achou=0,vistas=0,total=null,falhas=0;
    try{
      for(let k=0;k<200;k++){
        let r;try{r=await be.findVideos()}catch(e){if(++falhas>2)throw e;await new Promise(ok=>setTimeout(ok,1500));continue}
        falhas=0;const n=r.itens.length;vistas+=n;achou+=r.itens.filter(x=>x.video).length;
        if(total==null)total=n+r.restantes;bar.style.width=Math.round(vistas/Math.max(1,total)*100)+'%';
        m.textContent='Verificadas '+vistas+' de '+total+'. Vídeo encontrado em '+achou+'.';
        if(!r.restantes||!n)break;
      }
      vidBusy=false;await syncAll(true);drawVideos('Busca concluída: vídeo encontrado em '+achou+' de '+vistas+' músicas.');
    }catch(e){vidBusy=false;go.disabled=false;m.textContent='A busca parou: '+errMsg(e)+'. Toque de novo para continuar de onde parou.'}
  };
}
async function importAcervo(f){
  if(!f)return;const ip=$('#ip');ip.innerHTML='<div class="prog"><i></i></div><p class="hint" id="ipt">Lendo arquivo…</p>';
  try{
    const d=JSON.parse(await f.text());const songs=(d.songs||[]).map(s=>Object.assign({tags:[],review:[],intro:'',note:''},s,{isNew:true}));
    const bar=$('#ip i');let done=0;
    for(let i=0;i<songs.length;i+=100){await be.saveSongs(songs.slice(i,i+100),true);done+=Math.min(100,songs.length-i);bar.style.width=Math.round(done/songs.length*90)+'%';$('#ipt').textContent=done+' de '+songs.length+' músicas…'}
    for(const s of d.setlists||[]){await be.saveSet(Object.assign({},s,{owner:PERFIL.id}),true)}
    bar.style.width='100%';$('#ipt').textContent='Importação concluída. Atualizando…';
    songsSync=null;store.set('songsSync',null);await syncAll(true);
    $('#ipt').textContent='Pronto: '+SONGS.length+' músicas no acervo.';toast('Acervo importado');
  }catch(e){ip.innerHTML='<p class="msg err">'+esc(errMsg(e))+'</p>'}
}

/* ====================== conta ====================== */
/* sair: apaga a sessão deste aparelho (mesmo sem internet) e recomeça o app limpo, no modo consulta */
async function logout(){
  toast('Saindo…');
  if(navigator.onLine)await be.logAccess('logout');
  await be.signOut();PERFIL=null;store.del('perfil');
  try{sessionStorage.setItem('cs.saiu','1')}catch(e){}
  location.replace(location.pathname+'#/');location.reload();
}
function paintAccount(){const b=$('#conta');if(!b)return;b.classList.toggle('visit',!PERFIL);if(!PERFIL){b.textContent='Entrar';b.title='Entrar para enviar músicas e montar repertórios';return}b.textContent=((PERFIL.nome||PERFIL.email||'?').trim()[0]||'?').toUpperCase();b.title=PERFIL.nome||PERFIL.email||'';paintAdminDot()}
function openAccount(){
  if(!PERFIL){showGate('entrar');return}
  const p=PERFIL||{};
  const papel=p.status==='bloqueado'?'Acesso de edição bloqueado':(PAPEL[p.papel]||'');
  const go=(href,ic,t,sub)=>mItem('',ic,t,sub,'',"button").replace('<button class="mi ','<button data-go="'+href+'" class="mi ');
  openModal(mHead(p.nome||'Minha conta',[p.email,papel,navigator.onLine?'':'sem internet agora'].filter(Boolean).join(' | '))+
    (canEdit()?mGroup([go('#/enviar','up','Enviar músicas','PDF, Word, texto ou link'),mItem('nm','edit','Nova música','digitar ou colar a cifra'),go('#/r/importar','list','Importar repertório','de PDF, Word ou link')],'Acervo'):'')+
    mGroup([mItem('sy','sync','Atualizar agora','buscar músicas e repertórios novos'),mItem('offp','cloud','Off-line e espaço','o que está guardado no aparelho'),mItem('ex','text','Exibição','notação, acidentes, tamanho'),isAdmin()?go('#/admin','users','Administração','validar músicas, sugestões e pessoas'):'',isMaster()?go('#/eventos','list','Registro de eventos','quem fez o quê, e quando'):'',go('#/sugestoes','forum','Sugestões para o app','ideias, problemas e perguntas da equipe'),mItem('shapp','share','Compartilhar o app','enviar o link a alguém'),mItem('doarapp','heart','Apoiar o Cifra Smart','doação por Pix')],'Aplicativo')+
    mGroup([mItem('trocapw','lock','Trocar senha','pede a senha atual')],'Conta')+
    mGroup([mItem('out','out','Sair','continua podendo consultar as músicas','danger')]),
  m=>{$$('[data-go]',m).forEach(b=>b.onclick=()=>{closeModal();location.hash=b.dataset.go});
    {const n=adminPending(),ab=$('[data-go="#/admin"]',m);if(n&&ab)ab.insertAdjacentHTML('beforeend','<span class="mbadge" aria-label="'+n+' pendências">'+n+'</span>')}
    if($('#nm'))$('#nm').onclick=()=>{closeModal();openEditor(null)};
    $('#sy').onclick=async()=>{closeModal();toast('Atualizando…');await syncAll();toast('Atualizado')};
    $('#ex').onclick=()=>{closeModal();pickDisplay(()=>{})};
    $('#out').onclick=()=>{closeModal();logout()};
    $('#shapp').onclick=()=>{closeModal();shareApp()};
    $('#trocapw').onclick=()=>{closeModal();changePassword()};
    $('#doarapp').onclick=()=>{closeModal();openDonate()};
    $('#offp').onclick=()=>{closeModal();location.hash='#/offline'};
  });
}

/* ====================== trocar senha (usuário logado) ====================== */
function changePassword(){
  const email=(PERFIL&&PERFIL.email)||'';
  const f=(id,lb,ac)=>'<div class="field"><label for="'+id+'">'+lb+'</label><input id="'+id+'" type="password" autocomplete="'+ac+'" required></div>';
  openModal(mHead('Trocar senha',email)+
    '<form id="tpf" class="tpf" novalidate>'+f('tp-a','Senha atual','current-password')+f('tp-n','Nova senha (mínimo 6 caracteres)','new-password')+f('tp-c','Repita a nova senha','new-password')+
    '<label class="tp-ver"><input type="checkbox" id="tp-v"> Mostrar as senhas</label>'+
    '<div id="tp-m" class="tp-m" role="alert" hidden></div>'+
    '<div class="btns"><button class="btn gold" id="tp-s" type="submit">Salvar nova senha</button></div>'+
    '<div class="links"><button type="button" id="tp-e">Esqueci a senha atual</button></div></form>',
  m=>{
    const msg=(t,ok)=>{const x=$('#tp-m',m);x.hidden=!t;x.textContent=t||'';x.classList.toggle('ok',!!ok)};
    $('#tp-v',m).onchange=e=>$$('#tpf input[id^="tp-"]:not([type=checkbox])',m).forEach(i=>i.type=e.target.checked?'text':'password');
    $('#tp-a',m).focus();
    $('#tp-e',m).onclick=async()=>{
      if(!email){msg('Não encontrei o seu e-mail. Saia e use “Esqueci minha senha” na tela de entrada.');return}
      try{await be.reset(email);msg('Enviamos um link para '+email+'. Abra o e-mail mais recente para criar a nova senha.',true)}catch(err){msg(errMsg(err))}
    };
    $('#tpf',m).onsubmit=async e=>{
      e.preventDefault();
      const a=$('#tp-a',m).value,n=$('#tp-n',m).value,c=$('#tp-c',m).value;
      if(!a){msg('Digite a sua senha atual.');$('#tp-a',m).focus();return}
      if(n.length<6){msg('A nova senha precisa ter pelo menos 6 caracteres.');$('#tp-n',m).focus();return}
      if(n!==c){msg('As duas senhas novas não são iguais.');$('#tp-c',m).focus();return}
      if(n===a){msg('A nova senha precisa ser diferente da atual.');$('#tp-n',m).focus();return}
      if(!navigator.onLine){msg('Sem conexão com a internet. Tente de novo quando estiver on-line.');return}
      const b=$('#tp-s',m);b.disabled=true;msg('');
      try{await be.signIn(email,a)}catch(err){b.disabled=false;msg(/Invalid login/i.test(String(err&&err.message))?'A senha atual não confere.':errMsg(err));$('#tp-a',m).select();return}
      try{await be.newPassword(n);be.logAccess('senha_alterada');closeModal();toast('Senha alterada')}
      catch(err){b.disabled=false;msg(errMsg(err))}
    };
  });
}

/* ====================== entrada: login, cadastro, aprovação ====================== */
function showGate(mode,info){
  $('#app').hidden=true;const g=$('#gate');g.hidden=false;
  const head='<img class="logo" src="'+IMG.logo+'" alt="Cifra Smart">';
  const forms={
    entrar:'<h1>Entrar</h1><p class="sub">Cifras, repertórios e missas do ministério</p><form id="f"><div class="field"><label for="em">E-mail</label><input id="em" type="email" autocomplete="email" required></div><div class="field"><label for="pw">Senha</label><input id="pw" type="password" autocomplete="current-password" required minlength="6"></div><button class="btn gold">Entrar</button></form><div class="links"><button id="toCad">Criar conta</button><button id="toEsq">Esqueci minha senha</button></div>',
    criar:'<h1>Criar conta</h1><p class="sub">Com a conta você envia músicas, sugere correções e monta e compartilha repertórios. Músicas novas passam pela avaliação dos administradores.</p><form id="f"><div class="field"><label for="nm">Nome</label><input id="nm" autocomplete="name" required></div><div class="field"><label for="em">E-mail</label><input id="em" type="email" autocomplete="email" required></div><div class="field"><label for="pw">Senha (mínimo 6 caracteres)</label><input id="pw" type="password" autocomplete="new-password" required minlength="6"></div><button class="btn gold">Criar conta</button></form><div class="links"><button id="toEnt">Já tenho conta</button></div>',
    esqueci:'<h1>Recuperar senha</h1><p class="sub">Enviamos um link para criar uma senha nova</p><form id="f"><div class="field"><label for="em">E-mail</label><input id="em" type="email" autocomplete="email" required></div><button class="btn gold">Enviar link</button></form><div class="links"><button id="toEnt">Voltar</button></div>',
    nova:'<h1>Nova senha</h1><p class="sub">Escolha a senha que vai usar daqui para frente</p><form id="f"><div class="field"><label for="pw">Nova senha (mínimo 6 caracteres)</label><input id="pw" type="password" autocomplete="new-password" required minlength="6"></div><button class="btn gold">Salvar senha</button></form>',
    pendente:'<h1>Cadastro recebido</h1><p class="sub">Falta o coordenador do ministério aprovar o seu acesso. Assim que aprovar, é só entrar de novo.</p><button class="btn gold" id="chk">Verificar de novo</button><div class="links"><button id="sair">Sair</button></div>',
    bloqueado:'<h1>Acesso não liberado</h1><p class="sub">Fale com o coordenador do ministério.</p><div class="links"><button id="sair">Sair</button></div>'
  };
  g.innerHTML='<div class="card">'+head+(forms[mode]||forms.entrar)+'<div id="gm">'+(info?'<div class="msg">'+info+'</div>':'')+'</div>'+(mode!=='nova'?'<div class="links" style="justify-content:center;margin-top:14px"><button id="toApp">‹ Continuar sem entrar (só consultar)</button></div>':'')+'</div>';
  const msg=(t,err)=>{$('#gm').innerHTML='<div class="msg'+(err?' err':'')+'">'+t+'</div>'};
  const on=(id,fn)=>{const el=$('#'+id,g);if(el)el.onclick=fn};
  on('toCad',()=>showGate('criar'));on('toEsq',()=>showGate('esqueci'));on('toEnt',()=>showGate('entrar'));
  on('sair',()=>logout());
  on('chk',()=>start());on('toApp',()=>{if(location.hash.startsWith('#/enviar')||location.hash.startsWith('#/admin'))location.hash='#/';enterApp()});
  const f=$('#f',g);if(!f)return;
  f.onsubmit=async e=>{e.preventDefault();const btn=$('button',f);btn.disabled=true;
    try{
      if(mode==='entrar'){await be.signIn($('#em').value.trim(),$('#pw').value);be.logAccess('login');await start()}
      else if(mode==='criar'){store.set('nome',$('#nm').value.trim());const r=await be.signUp($('#nm').value.trim(),$('#em').value.trim(),$('#pw').value);
        if(r&&r.user&&Array.isArray(r.user.identities)&&!r.user.identities.length){showGate('entrar','Este e-mail já tem conta neste servidor. Entre com a senha que você já usa nele, ou toque em “Esqueci minha senha”.');return}
        if(r&&r.session)await start();else showGate('entrar','Conta criada. Enviamos um e-mail de confirmação para <b>'+esc($('#em').value.trim())+'</b>: abra o link e depois entre aqui.')}
      else if(mode==='esqueci'){await be.reset($('#em').value.trim());msg('Se o e-mail tiver cadastro, o link chega em alguns minutos. Confira também o spam.')}
      else if(mode==='nova'){await be.newPassword($('#pw').value);recovering=false;toast('Senha alterada');await start()}
    }catch(err){msg(esc(errMsg(err)),true)}
    btn.disabled=false;
  };
}
function enterApp(){
  if(recovering){showGate('nova');return} /* link de recuperação: a tela de nova senha não pode ser coberta pelo app */
  $('#gate').hidden=true;$('#app').hidden=false;paintAccount();setOffline();route();
}
let recovering=false;
async function start(){
  if(recovering){showGate('nova');return}
  try{if(sessionStorage.getItem('cs.saiu')){sessionStorage.removeItem('cs.saiu');setTimeout(()=>toast('Você saiu. Continua podendo consultar as músicas.'),400)}}catch(e){}
  let sess=null;try{sess=await be.session()}catch(e){}
  if(recovering){showGate('nova');return}
  if(!sess){PERFIL=null;store.del('perfil');enterApp();await syncAll();return}
  if(navigator.onLine){try{const p=await be.perfil();if(p){PERFIL=p;store.set('perfil',p)}}catch(e){}}
  if(PERFIL&&PERFIL.status==='sem-perfil'){try{const p=await be.entrar(store.get('nome','')||'');if(p&&p.id){PERFIL=p;store.set('perfil',p)}}catch(e){}}
  if(PERFIL&&PERFIL.status==='sem-perfil')PERFIL=null;
  if(PERFIL&&PERFIL.status==='bloqueado')toast('Seu acesso de edição está bloqueado. Você pode consultar as músicas.');
  enterApp();
  await syncAll();
}
/* ====================== atalho no aparelho (instalar) e tela cheia ====================== */
const isStandalone=()=>matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches||navigator.standalone===true;
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
let installEvt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;paintInstall()});
window.addEventListener('appinstalled',()=>{installEvt=null;paintInstall();toast('Atalho criado. Abra o Cifra Smart pelo ícone.')});
function paintInstall(){const b=$('#inst'),x=$('#fechar');if(b)b.hidden=isStandalone();if(x)x.hidden=!isStandalone()}
/* qual navegador/aparelho: cada um cria o atalho de um jeito (e alguns não criam) */
function browserKind(){
  const u=navigator.userAgent||'';
  const inApp=/FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|LinkedInApp|Snapchat|TikTok|musical_ly|GSA\/|WhatsApp/i.test(u)||(/Android/i.test(u)&&/; wv\)/.test(u));
  return{inApp,ios:isIOS(),android:/Android/i.test(u),samsung:/SamsungBrowser/i.test(u),firefox:/Firefox|FxiOS/i.test(u),
    iosOther:isIOS()&&/CriOS|FxiOS|EdgiOS|OPiOS/i.test(u),xiaomi:/Xiaomi|Redmi|POCO|MIUI|HyperOS|; M2\d{3}|; 2\d{3}[A-Z0-9]{3,}/i.test(u),miBrowser:/XiaoMi\/MiuiBrowser|MiuiBrowser/i.test(u)};
}
async function doInstall(){
  if(installEvt){installEvt.prompt();try{await installEvt.userChoice}catch(e){}installEvt=null;paintInstall();return}
  const k=browserKind(),url=APP_URL;let body;
  if(k.inApp){
    body='<p class="msg">Você abriu o Cifra Smart <b>dentro de outro aplicativo</b> (WhatsApp, Instagram, Facebook…). Esse navegador interno não consegue criar atalho.</p>'+
      '<ol class="inststeps"><li>'+(k.ios?'Toque nos três pontinhos ou no ícone de bússola e escolha <b>“Abrir no Safari”</b>.':'Toque no menu ⋮ do canto e escolha <b>“Abrir no Chrome”</b> (ou “Abrir no navegador”).')+'</li><li>Lá, toque de novo em <b>Instalar</b> no Cifra Smart.</li></ol>'+
      (k.android?'<div class="btns"><a class="btn gold" href="intent://'+url.replace(/^https?:\/\//,'')+'#Intent;scheme=https;package=com.android.chrome;end">Abrir no Chrome</a><button class="btn" id="cplink">Copiar link</button></div>':'<div class="btns"><button class="btn gold" id="cplink">Copiar link</button></div>');
  }else if(k.ios&&k.iosOther){
    body='<p>No iPhone, o atalho é criado pelo menu Compartilhar:</p><ol class="inststeps"><li>Toque em <b>Compartilhar</b> (quadrado com seta para cima), na barra de endereço.</li><li>Escolha <b>“Adicionar à Tela de Início”</b>.</li></ol><p class="hint">Se essa opção não aparecer (iOS anterior ao 16.4), abra o link no <b>Safari</b> e faça o mesmo por lá.</p><div class="btns"><button class="btn" id="cplink">Copiar link</button></div>';
  }else if(k.ios){
    body='<p>No iPhone ou iPad, pelo Safari:</p><ol class="inststeps"><li>Toque no botão <b>Compartilhar</b> (quadrado com seta para cima).</li><li>Role e escolha <b>“Adicionar à Tela de Início”</b>.</li><li>Toque em <b>Adicionar</b>.</li></ol>';
  }else if(k.samsung){
    body='<p>No navegador Samsung Internet:</p><ol class="inststeps"><li>Toque no menu <b>☰</b> (canto de baixo).</li><li>Escolha <b>“Adicionar página a”</b> e depois <b>“Tela inicial”</b>.</li></ol>';
  }else if(k.firefox){
    body='<p>No Firefox:</p><ol class="inststeps"><li>Toque no menu <b>⋮</b>.</li><li>Escolha <b>“Instalar”</b> ou <b>“Adicionar à tela inicial”</b>.</li></ol><p class="hint">No Chrome a instalação é mais completa (abre em tela cheia).</p>';
  }else if(k.android){
    body='<p>No Chrome do celular:</p><ol class="inststeps"><li>Toque no menu <b>⋮</b> (canto de cima).</li><li>Escolha <b>“Instalar app”</b> ou <b>“Adicionar à tela inicial”</b>.</li></ol>'+
      '<p class="msg">'+(k.xiaomi||k.miBrowser?'<b>Celular Xiaomi, Redmi ou POCO:</b> ':'<b>Se o Chrome disser que adicionou e o ícone não aparecer:</b> ')+'o aparelho está bloqueando atalhos. Abra <b>Configurações → Apps → Chrome → Outras permissões</b> e ative <b>“Atalhos na tela inicial”</b>. Depois tente de novo.</p>'+
      '<p class="hint">Se você recusou a instalação antes, o Chrome pode demorar a oferecer de novo. O menu ⋮ funciona sempre.</p>';
  }else{
    body='<ol class="inststeps"><li><b>Chrome ou Edge no notebook:</b> ícone de instalar na barra de endereço, ou menu ⋮ e “Instalar Cifra Smart”.</li><li><b>Safari no Mac:</b> menu Arquivo e “Adicionar ao Dock”.</li></ol>';
  }
  openModal('<h3>Criar atalho do Cifra Smart</h3>'+body+
    '<p class="hint">Aberto pelo ícone, o app ocupa a tela toda, funciona sem internet nos repertórios baixados e tem um botão ✕ para fechar.</p><div class="btns"><button class="btn ghost" id="ok">Entendi</button></div>',
  m=>{$('#ok',m).onclick=closeModal;const c=$('#cplink',m);if(c)c.onclick=async()=>{await copyText(url);toast('Link copiado. Cole no navegador do celular.')}});
}
/* no celular instalado: tela cheia no primeiro toque (o navegador exige um toque) */
function wantFull(){return isStandalone()&&matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<760}
function goFull(){if(!wantFull()||document.fullscreenElement)return;try{const r=document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen({navigationUI:'hide'});r&&r.catch&&r.catch(()=>{})}catch(e){}}
['pointerup','keyup'].forEach(ev=>document.addEventListener(ev,goFull,{passive:true}));
function closeApp(){
  try{document.fullscreenElement&&document.exitFullscreen()}catch(e){}
  window.close();
  setTimeout(()=>{if(!document.hidden)toast('Para sair, use o botão Início ou Voltar do aparelho.')},400);
}
$('#inst').onclick=doInstall;$('#fechar').onclick=closeApp;
/* convite para instalar: aparece sozinho nas primeiras visitas, até a pessoa instalar ou dispensar */
function installNudge(){
  if(isStandalone()||$('#instbar')||$('#updbar'))return;
  const h=location.hash;if(/^#\/(palco|c\/)/.test(h))return;
  const last=+store.get('instNudge',0),nunca=store.get('instNunca',false);
  if(nunca||Date.now()-last<3*864e5)return;
  const k=browserKind();const phone=matchMedia('(pointer:coarse)').matches;
  const sub=installEvt?'Um toque e ele fica na tela inicial, abre em tela cheia e funciona sem internet nos repertórios baixados.':
    k.inApp?'Abra este link no '+(k.ios?'Safari':'Chrome')+' para instalar.':
    k.ios?'Em 2 passos pelo botão Compartilhar do '+(k.iosOther?'navegador':'Safari')+'.':'Fica na tela inicial e abre em tela cheia.';
  if(!phone&&!installEvt)return;
  const d=document.createElement('div');d.id='instbar';d.className='instbar';d.setAttribute('role','dialog');d.setAttribute('aria-label','Instalar o Cifra Smart');
  d.innerHTML='<img src="assets/marca/icone-app-192.png" alt="" width="44" height="44"><div class="ib-tx"><b>Instale o Cifra Smart</b><small>'+sub+'</small></div>'+
    '<div class="ib-bt"><button class="btn gold" id="ib-ok">'+(installEvt?'Instalar':'Como instalar')+'</button><button class="ib-x" id="ib-x" aria-label="Agora não">'+IC.close+'</button></div>';
  document.body.appendChild(d);requestAnimationFrame(()=>d.classList.add('on'));
  const fechar=(p)=>{store.set('instNudge',Date.now());if(p)store.set('instNunca',true);d.classList.remove('on');setTimeout(()=>d.remove(),250)};
  $('#ib-ok',d).onclick=async()=>{fechar(false);await doInstall()};
  $('#ib-x',d).onclick=()=>{const n=+store.get('instNao',0)+1;store.set('instNao',n);fechar(n>=3)};
}
window.addEventListener('appinstalled',()=>{const b=$('#instbar');if(b)b.remove();store.set('instNunca',true)});
setTimeout(installNudge,2500);
window.addEventListener('beforeinstallprompt',()=>setTimeout(installNudge,600));
matchMedia('(display-mode: standalone)').addEventListener&&matchMedia('(display-mode: standalone)').addEventListener('change',paintInstall);
paintInstall();
$('#conta').onclick=openAccount;
$('#tema').onclick=()=>setTema(temaEfetivo()==='escuro'?'claro':'escuro');
matchMedia('(prefers-color-scheme: dark)').addEventListener&&matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTema);
applyTema();
be=makeBackend();
be.onAuth(ev=>{if(ev==='PASSWORD_RECOVERY'){recovering=true;showGate('nova')}if(ev==='USER_UPDATED')recovering=false});
/* versão nova publicada: avisa e atualiza com um toque */
if('serviceWorker' in navigator&&location.protocol==='https:'){
  const had=!!navigator.serviceWorker.controller;
  const showUpdate=()=>{if($('#updbar'))return;const d=document.createElement('div');d.id='updbar';d.className='updbar';d.innerHTML='<span>Nova versão do Cifra Smart disponível.</span><button class="btn gold">Atualizar</button>';d.querySelector('button').onclick=()=>location.reload();document.body.appendChild(d)};
  navigator.serviceWorker.register('sw.js').then(reg=>{
    reg.addEventListener('updatefound',()=>{const w=reg.installing;if(w)w.addEventListener('statechange',()=>{if(w.state==='activated'&&had)showUpdate()})});
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')reg.update().catch(()=>{})});
  }).catch(()=>{});
}
