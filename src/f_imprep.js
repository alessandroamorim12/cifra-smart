/* ====================== importar repertório (PDF, Word, texto ou link) ====================== */
/* Lê a lista de músicas, reconhece as que já estão no acervo (entram como referência e
   ganham o rótulo da parte da missa) e cadastra as que faltam, já com os rótulos. */
const nk=s=>norm(s).replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
const toks=s=>new Set(nk(s).split(' ').filter(w=>w.length>2));
function titleScore(a,b){
  const x=nk(a),y=nk(b);if(!x||!y)return 0;if(x===y)return 1;
  if(x.length>=6&&y.length>=6&&(x.includes(y)||y.includes(x)))return .82;
  const A=toks(a),B=toks(b);if(!A.size||!B.size)return 0;let i=0;for(const w of A)if(B.has(w))i++;return i/(A.size+B.size-i);
}
function titleCands(t,artist,n=6){
  const out=[];
  for(const s of SONGS){let sc=titleScore(t,s.t);if(sc<.34)continue;if(artist&&s.a)sc+=titleScore(artist,s.a)>.5?.1:-.05;out.push([sc,s])}
  return out.sort((a,b)=>b[0]-a[0]).slice(0,n);
}
/* nome de rótulo canônico para um texto de parte ("ENTRADA", "Ato penitencial", "Comunhão 2"…) */
function partTag(txt){
  const t=nk(txt).replace(/\s*\d+$/,'');if(!t)return '';
  const hit=TAGS.find(g=>nk(g.nome)===t);if(hit)return hit.nome;
  const kw=CSImport.tagsFromText(txt);return kw[0]||'';
}
const PART_NAMES=()=>TAGS.filter(t=>t.grupo==='missa'||t.grupo==='tempo').map(t=>t.nome).concat(['Canto de entrada','Acolhida','Ação de graças','Pós-comunhão','Canto final','Saída','Ofertório','Comunhão','Salmo responsorial','Aclamação ao Evangelho']);
function splitPart(line){
  const m=/^(.{2,40}?)\s*(?::|\s[-–—]\s|[-–—]\s)\s*(.+)$/.exec(line);
  if(m){const head=m[1].replace(/\s*\d+\s*$/,'').trim();const t=nk(head);if(PART_NAMES().some(p=>nk(p)===t)||(partTag(head)&&TAGS.some(g=>g.nome===partTag(head)&&nk(g.nome)===t)))return [head,m[2].trim()]}
  return ['',line];
}
const isPartHeader=line=>{const t=nk(line).replace(/\s*\d+$/,'');return !!t&&PART_NAMES().some(p=>nk(p)===t)};

/* entradas a partir de uma lista só de títulos */
function entriesFromLines(lines){
  const out=[];let cur='';
  for(let raw of lines){
    let l=String(raw).replace(/\t/g,' ').trim();
    if(!l||CSImport.isChordLine(l))continue;
    l=l.replace(/^\s*(\d{1,3}\s*[.)\-–ºª]?|[-•*·▪●])\s*/,'').trim();if(!l)continue;
    if(isPartHeader(l.replace(/[:\-–—]\s*$/,''))){cur=partTag(l.replace(/[:\-–—]\s*$/,''))||l.replace(/[:\-–—]\s*$/,'');continue}
    /* tom escrito na lista: "Vamos Celebrar (D)", "Vamos Celebrar - Tom Em", "Tom: F#m", "capo 2" */
    let tom='',capo=null;
    const cm=/[\s,;|(–—-]*\b[Cc]apo\s*(?:na\s*)?(\d{1,2})\s*(?:ª|a)?\s*(?:casa)?\)?\s*$/.exec(l);if(cm&&+cm[1]<=11){capo=+cm[1];l=l.slice(0,cm.index).trim()}
    const tm=/\s*(?:[(\[]\s*(?:[Tt][Oo][Mm]\s*[:\-]?\s*)?([A-G][#b]?m?)\s*[)\]]|[,;|–—-]?\s*\b[Tt][Oo][Mm]\s*[:\-]?\s*([A-G][#b]?m?))\s*$/.exec(l);
    if(tm&&keyInfo(tm[1]||tm[2])){tom=tm[1]||tm[2];l=l.slice(0,tm.index).trim()}
    let [part,rest]=splitPart(l);
    let [title,paren]=CSImport.splitTitle(rest);
    if(!part&&paren&&partTag(paren))part=partTag(paren);
    let artist='';const dm=/^(.*?)\s+[-–—]\s+(.+)$/.exec(title);if(dm){title=dm[1];artist=dm[2]}
    if(title.length<2||title.length>90)continue;
    out.push({label:title,artist,part:part?partTag(part)||part:cur,song:null,url:'',tom,capoL:capo});
  }
  return out;
}
function decideMatch(e){
  const c=titleCands(e.label,e.artist);
  e.cands=c.map(x=>x[1]);
  if(!e.choice){
    const full=e.song&&CSImport.findMatch(e.song,SONGS);
    if(full)e.choice=full.id;
    else if(c.length&&c[0][0]>=.82)e.choice=c[0][1].id;
    else if((e.song||e.url)&&canEdit())e.choice='new';
    else e.choice=c.length&&c[0][0]>=.6?c[0][1].id:'';
  }
  if(e.choice&&e.choice!=='new'&&!e.cands.some(s=>s.id===e.choice)){const s=byId.get(e.choice);if(s)e.cands.unshift(s)}
}

function viewImportSet(){
  if(!logged()){needLogin('importar repertórios');return}
  let entries=[];
  view.innerHTML='<div class="page-pad"><h2 class="view">Importar repertório</h2>'+
    '<p class="hint">Envie a lista do evento em PDF, Word ou texto (só os títulos ou as cifras completas), ou cole links de sites de cifras: um por linha, ou o link de uma lista. As músicas que já estão no app entram direto e recebem o rótulo da parte da missa; as que faltam são cadastradas'+(canEdit()?'':' por um editor')+'.</p>'+
    '<div class="grid2"><div class="field"><label for="in">Nome do evento</label><input id="in" placeholder="Ex.: Missa de domingo"></div><div class="grid2"><div class="field"><label for="id">Data</label><input id="id" type="date" value="'+today()+'"></div><div class="field"><label for="it">Tipo</label><select id="it">'+TYPES.map(t=>'<option>'+t+'</option>').join('')+'</select></div></div></div>'+
    '<label class="drop" id="idrop"><input type="file" id="ifi" accept=".docx,.pdf,.txt" hidden><b>Escolher PDF, Word ou texto</b><p>ou arraste para cá</p></label>'+
    '<div class="field" style="margin-top:12px"><label for="ilk">Ou links de sites de cifras (um por linha)</label><textarea id="ilk" rows="3" spellcheck="false" placeholder="Cole aqui o link de cada música, um por linha"></textarea></div>'+
    '<div class="btns"><button class="btn" id="ilr">Ler links</button><a class="btn ghost" href="#/r">Cancelar</a></div>'+
    '<div id="iout"></div><div id="iact"></div></div>';
  const drop=$('#idrop'),fi=$('#ifi');
  ['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over')}));
  ['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over')}));
  drop.addEventListener('drop',e=>e.dataTransfer.files[0]&&readF(e.dataTransfer.files[0]));
  fi.onchange=()=>{fi.files[0]&&readF(fi.files[0]);fi.value=''};
  const busy=t=>{$('#iout').innerHTML='<p class="hint">'+esc(t)+'</p>'};
  const fail=t=>{$('#iout').innerHTML='<p class="msg err">'+esc(t)+'</p>'};
  async function readF(f){
    busy('Lendo '+f.name+'…');
    try{
      const r=await CSImport.readFile(f);
      const withChords=r.songs.filter(x=>x.raw.some(l=>CSImport.isChordLine(l))&&x.raw.some(l=>l.trim()&&!CSImport.isChordLine(l)));
      let list;
      if(withChords.length>=2||(withChords.length===1&&r.songs.length===1&&withChords[0].raw.filter(l=>l.trim()).length>8)){
        const fileTags=CSImport.tagsFromText(r.name);
        list=withChords.map(it=>{const [t,paren]=CSImport.splitTitle(it.title_full);const pt=partTag(paren)||fileTags.map(partTag).find(Boolean)||'';return{label:t,artist:it.a,part:pt,song:it,url:''}});
      }else{
        const lines=[].concat(...r.songs.map(x=>(x.title_full&&x.title_full!==r.name&&x.title_full!=='Sem título'?[x.title_full]:[]).concat(x.a?[x.a]:[],x.raw)));
        list=entriesFromLines(lines);
      }
      if(!list.length){fail('Não encontrei músicas neste arquivo.');return}
      if(!$('#in').value.trim())$('#in').value=r.name.replace(/[_]+/g,' ');
      setEntries(list);
    }catch(e){fail(f.name+': '+(e.message||e))}
  }
  $('#ilr').onclick=async()=>{
    const urls=$('#ilk').value.split(/\s+/).map(x=>x.trim()).filter(x=>/^https?:\/\//i.test(x));
    if(!urls.length){fail('Cole pelo menos um link.');return}
    if(!navigator.onLine){fail('Ler links precisa de internet.');return}
    const b=$('#ilr');b.disabled=true;const list=[];const errs=[];
    for(let k=0;k<urls.length;k++){
      busy('Lendo link '+(k+1)+' de '+urls.length+'…');
      try{const d=await be.importLink(urls[k]);
        if(d.lista)for(const x of d.lista)list.push({label:x.titulo,artist:'',part:'',song:null,url:x.url});
        else{const sg=linkSong(d);list.push({label:sg.title_full,artist:sg.a,part:'',song:sg,url:urls[k],capo:d.capo||0})}
      }catch(e){errs.push(urls[k]+': '+(e.message||e))}
    }
    b.disabled=false;
    if(!list.length){fail(errs.join('\n')||'Nada encontrado nos links.');return}
    setEntries(list);if(errs.length)$('#iout').insertAdjacentHTML('afterbegin','<p class="msg err">'+errs.map(esc).join('<br>')+'</p>');
  };
  function setEntries(list){
    entries=list.map(e=>Object.assign({inc:true,choice:''},e));
    entries.forEach(decideMatch);
    if(entries.filter(e=>TAGS.some(t=>t.grupo==='missa'&&t.nome===e.part)).length>=3)$('#it').value='Missa';
    draw();
  }
  function optHTML(e){
    const o=[];
    if(e.song||e.url){if(canEdit())o.push('<option value="new"'+(e.choice==='new'?' selected':'')+'>Cadastrar como música nova</option>')}
    for(const s of e.cands)o.push('<option value="'+esc(s.id)+'"'+(e.choice===s.id?' selected':'')+'>No app: '+esc(s.t)+(s.a?' ('+esc(s.a)+')':'')+'</option>');
    o.push('<option value=""'+(!e.choice?' selected':'')+'>Não está no app (deixar de fora)</option>');
    return o.join('');
  }
  function draw(){
    $('#iout').innerHTML='<h3 class="grp" style="margin-top:18px">'+entries.length+' música'+(entries.length===1?'':'s')+' encontrada'+(entries.length===1?'':'s')+'</h3><ol class="items imp">'+entries.map((e,i)=>{
      const st=e.choice==='new'?'<span class="st nova">Nova</span>':e.choice?'<span class="st ref">No app</span>':'<span class="st off">Fora</span>';
      return '<li class="item'+(e.inc?'':' off')+'" data-i="'+i+'"><span class="num"><input type="checkbox" class="inc"'+(e.inc?' checked':'')+' aria-label="Incluir"></span><span class="nm">'+esc(e.label)+(e.tom?' <b class="tomc">Tom '+esc(e.tom)+(e.capoL?', capo '+e.capoL:'')+'</b>':'')+(e.artist?' <small class="hint" style="margin:0">'+esc(e.artist)+'</small>':'')+' '+st+'</span><span></span>'+
        '<div class="opts"><input class="nt pt" value="'+esc(e.part||'')+'" placeholder="Parte da missa ou rótulo (ex.: Entrada)" aria-label="Parte"><select class="ch" aria-label="Música">'+optHTML(e)+'</select><input class="nt sq" placeholder="Procurar outra no app…" aria-label="Procurar no app"></div></li>'}).join('')+'</ol>';
    $$('#iout li[data-i]').forEach(li=>{const e=entries[+li.dataset.i];
      $('.inc',li).onchange=ev=>{e.inc=ev.target.checked;li.classList.toggle('off',!e.inc);act()};
      $('.pt',li).oninput=ev=>{e.part=ev.target.value};
      $('.ch',li).onchange=ev=>{e.choice=ev.target.value;draw()};
      $('.sq',li).oninput=ev=>{const q=ev.target.value.trim();if(q.length<2)return;const ws=norm(q).split(/\s+/);const f=SONGS.filter(s=>ws.every(w=>norm(s.t+' '+s.a).includes(w))).slice(0,8);if(f.length){e.cands=f;$('.ch',li).innerHTML=optHTML(e)}};
    });
    act();
  }
  function act(){
    const inc=entries.filter(e=>e.inc&&e.choice);const nNew=inc.filter(e=>e.choice==='new').length;
    $('#iact').innerHTML=entries.length?'<div class="msg">'+inc.length+' no repertório'+(nNew?', '+nNew+' nova'+(nNew>1?'s':'')+' no acervo':'')+(entries.length-inc.length?', '+(entries.length-inc.length)+' de fora':'')+'.</div><div class="btns"><button class="btn gold" id="isv"'+(inc.length?'':' disabled')+'>Criar repertório</button></div>':'';
    const b=$('#isv');if(b)b.onclick=save;
  }
  async function save(){
    const name=$('#in').value.trim();if(!name){$('#in').focus();toast('Dê um nome ao repertório');return}
    const b=$('#isv');b.disabled=true;b.textContent='Salvando…';
    try{
      const taken=new Set(cacheSongs.map(s=>s.id));const news=[],updates=new Map(),items=[];
      for(const e of entries){
        if(!e.inc||!e.choice)continue;
        const tag=partTag(e.part||'');const note=tag||String(e.part||'').trim();
        let sid=e.choice,capo=e.capo||0,sg=null;
        if(e.choice==='new'){
          sg=e.song;
          if(!sg&&e.url){b.textContent='Buscando '+e.label+'…';const d=await be.importLink(e.url);sg=linkSong(d);capo=d.capo||0}
          if(!sg)continue;
          const [base,paren]=CSImport.splitTitle(sg.title_full||e.label);
          const tags=new Set(CSImport.tagsFromText(paren).concat(tag?[tag]:[]));
          const s={id:CSImport.slugify(base,taken),t:base,a:sg.a||e.artist||'',comp:sg.comp||'',k:sg.k||'',capo:sg.capo||capo||0,video:sg.video||'',intro:sg.intro||'',note:sg.note||'',raw:sg.raw,tags:sortTags([...tags]),review:[],c:null,src:'Importado com o repertório “'+name+'”',isNew:true};
          news.push(s);sid=s.id;sg=s;
        }else if(tag&&canEdit()){
          const s=updates.get(sid)||byId.get(sid);
          if(s&&!(s.tags||[]).includes(tag))updates.set(sid,Object.assign({},s,{tags:sortTags((s.tags||[]).concat(tag))}));
        }
        capo=((byId.get(sid)||sg||{}).capo)||0; /* o repertório começa com o capo da própria cifra */
        /* tom do repertório: o que a lista trouxe; senão, o do acervo */
        const so=byId.get(sid)||sg,ti=e.tom&&keyInfo(e.tom),oi=so&&keyInfo(keyName(so,0));
        let semi=0;if(ti&&oi&&ti.minor===oi.minor){semi=mod(ti.pc-oi.pc);if(semi>6)semi-=12}
        if(e.capoL!=null)capo=e.capoL;
        items.push({sid,tom:so?keyName(so,semi):(e.tom||''),semi,capo,note});
      }
      let sugN=0;
      if(news.length){b.textContent='Cadastrando '+news.length+' música(s)…';await saveSongEdits(news)}
      if(updates.size){b.textContent='Adicionando rótulos…';sugN=(await saveSongEdits([...updates.values()])).sugg.length}
      const n={id:uid(),name,date:$('#id').value,type:$('#it').value,items,owner:PERFIL&&PERFIL.id};
      setlists.push(n);saveSets(n);
      toast('Repertório criado: '+items.length+' música(s)'+(news.length?', '+news.length+' nova(s) no acervo':'')+(updates.size-sugN?', '+(updates.size-sugN)+' com rótulo novo':'')+(sugN?', '+sugN+' rótulo(s) enviados para avaliação':'')+(news.length&&!isAdmin()?'. As músicas novas ficam em avaliação até um administrador validar':''));
      location.hash='#/r/'+n.id;
    }catch(e){b.disabled=false;b.textContent='Criar repertório';toast(errMsg(e))}
  }
}
