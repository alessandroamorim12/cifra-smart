/* ====================== ícones e menus ====================== */
const IC=(()=>{
  const p={
    down:'<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>',
    copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    file:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    trash:'<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
    mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
    heart:'<path d="M12 20.5s-7.5-4.6-7.5-10.4A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 2.5c0 5.8-7.5 10.4-7.5 10.4z"/>',
    share:'<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>',
    link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    pdf:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8.5 13h7M8.5 16.5h5"/>',
    edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    list:'<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke-width="3"/>',
    up:'<path d="M12 20V9"/><path d="m7 14 5-5 5 5"/><path d="M5 4h14"/>',
    users:'<circle cx="9" cy="8" r="3.5"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21 20a6 6 0 0 0-4-5.6"/>',
    sync:'<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/>',
    cloud:'<path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/><path d="m10 14 2 2 3-3"/>',
    text:'<path d="M5 6V4h14v2"/><path d="M12 4v16"/><path d="M9 20h6"/>',
    out:'<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5"/><path d="M5 12h11"/>',
    note:'<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    cross:'<path d="M12 2v20M7 7h10"/>',
    fork:'<path d="M8 2v8a4 4 0 0 0 8 0V2"/><path d="M12 14v8"/>',
    wave:'<path d="M3 12h2l2-6 3 13 3-10 2 6 2-3h4"/>',
    word:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="m8 12 1.3 5 1.7-4 1.7 4 1.3-5"/>',
    close:'<path d="M6 6l12 12M18 6 6 18"/>',
    grid:'<path d="M7 4v16M11 4v16M15 4v16M7 8h8M7 12h8"/><circle cx="11" cy="10" r="1.4" fill="currentColor"/>',
    forum:'<path d="M4 5h12v9H9l-4 3v-3H4z"/><path d="M16 9h4v8h-1v3l-3-3h-5v-3"/>',
    back:'<path d="m15 18-6-6 6-6"/>',
    lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    check:'<path d="m5 12 5 5 9-10"/>',
    search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  };
  const o={};for(const k in p)o[k]='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p[k]+'</svg>';
  return o;
})();
/* item de menu: ícone, título, explicação curta */
function mItem(id,ic,title,sub,cls='',tag='button'){
  return '<'+tag+' class="mi '+cls+'"'+(id?' id="'+id+'"':'')+(tag==='button'?' type="button"':'')+'><span class="mi-ic">'+(IC[ic]||'')+'</span><span class="mi-tx"><b>'+esc(title)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span><span class="mi-go" aria-hidden="true">›</span></'+tag+'>';
}
const mGroup=(items,label)=>(label?'<div class="mg-l">'+esc(label)+'</div>':'')+'<div class="mg">'+items.filter(Boolean).join('')+'</div>';
const mHead=(title,sub)=>'<div class="mh"><h3>'+esc(title)+'</h3>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div>';

/* ====================== página inicial ====================== */
function viewHome(){
  document.body.classList.add('home');
  const nM=SONGS.filter(s=>(s.tags||[]).some(t=>TAGS.some(g=>g.grupo==='missa'&&g.nome===t))).length;
  const nR=setlists.filter(s=>!s.del).length,nOff=Object.keys(offlineSets).length;
  const tile=(href,ic,t,sub,cls='')=>'<a class="tile '+cls+'" href="'+href+'"><span class="tile-ic">'+IC[ic]+'</span><b>'+esc(t)+'</b><small>'+esc(sub)+'</small></a>';
  view.innerHTML='<div class="home-wrap">'+
    '<img class="h-logo cla" src="'+IMG.logo+'" alt="" width="150" height="132">'+
    '<div class="h-logo esc" aria-hidden="true"><img src="assets/marca/icone-512.png" alt="" width="112" height="112"><img src="assets/marca/wordmark-escuro-72.webp" alt="" width="222" height="36"></div>'+
    '<h1 class="h-name">Cifra <span>Smart</span></h1>'+
    '<form class="h-search" role="search"><span class="h-sic">'+IC.search+'</span><input id="hq" type="search" enterkeyhint="search" placeholder="Buscar música, trecho da letra ou artista" aria-label="Buscar música"><button class="btn gold" type="submit">Buscar</button></form><div class="h-res" id="hres" role="listbox" aria-label="Resultados da busca"></div>'+
    '<nav class="h-tiles" aria-label="Menu principal">'+
      tile('#/biblioteca','note','Biblioteca',SONGS.length+' músicas')+
      tile('#/missa','cross','Missa',nM+' músicas por parte')+
      tile('#/r','list','Repertórios',nR+' montados')+
      tile('#/afinador','fork','Afinador','violão, guitarra e baixo')+
      tile('#/som','wave','Pad e metrônomo','no tom da música','wide som')+
      (canEdit()?tile('#/enviar','up','Enviar músicas','PDF, Word ou link','wide'):'')+
      tile('#/sugestoes','forum','Sugestões','ideias para o app','sug')+
      tile('#/compartilhar','share','Compartilhar o app','enviar o link a alguém','shr')+
      tile('#/doar','heart','Apoiar o Cifra Smart','doação por Pix','wide don')+
      (nOff?tile('#/offline','cloud','Off-line',nOff+' repertório'+(nOff>1?'s':'')+' baixado'+(nOff>1?'s':''),'wide'):'')+
    '</nav></div>';
  {const sh=$('.tile.shr');if(sh)sh.onclick=e=>{e.preventDefault();shareApp()}}
  {const dn=$('.tile.don');if(dn)dn.onclick=e=>{e.preventDefault();openDonate()}}
  {const so=$('.tile.som');if(so)so.onclick=e=>{e.preventDefault();SOM.open()}}
  $('.h-search').onsubmit=e=>{e.preventDefault();libState.q=$('#hq').value.trim();location.hash='#/biblioteca'};
  /* resultados enquanto digita */
  const res=$('#hres');
  $('#hq').oninput=e=>{const q=e.target.value.trim();if(!q){res.innerHTML='';res.classList.remove('on');return}
    const ws=norm(q).split(/\s+/).filter(Boolean);const all=SONGS.filter(s=>ws.every(w=>searchIndex(s).includes(w)));
    const ti=s=>ws.every(w=>norm(s.t).includes(w))?0:1;all.sort((a,b)=>ti(a)-ti(b)||a.t.localeCompare(b.t,'pt'));
    res.classList.add('on');
    res.innerHTML=all.length?all.slice(0,8).map(s=>'<a role="option" href="#/m/'+encodeURIComponent(s.id)+'"><b>'+esc(s.t)+'</b><small>'+esc([s.a,s.k?'Tom '+keyName(s,0):''].filter(Boolean).join(' | '))+'</small></a>').join('')+
      (all.length>8?'<a class="more" href="#/biblioteca" data-all>Ver as '+all.length+' músicas na Biblioteca</a>':''):'<p class="none">Nenhuma música com “'+esc(q)+'”.</p>';
    const m=$('[data-all]',res);if(m)m.onclick=()=>{libState.q=q}};
}

/* ====================== zoom da lista da Biblioteca ====================== */
let libZoom=store.get('libZoom',0);
const LIBZ=[.72,.8,.9,1,1.12,1.25];
function applyLibZoom(el){
  const f=LIBZ[libZoom+3]||1;el.style.setProperty('--lz',f);el.classList.toggle('dense',f<.85);
  const l=$('#lzl');if(l){l.textContent=libZoom?Math.round(f*100)+'%':'Auto';l.classList.toggle('on',!!libZoom)}
}
function mountLibZoom(el){
  const z=document.createElement('div');z.className='zoom lzoom';z.setAttribute('role','group');z.setAttribute('aria-label','Tamanho da lista');
  z.innerHTML='<button data-z="-1" aria-label="Lista mais compacta">−</button><button class="zl" id="lzl" aria-label="Tamanho normal"></button><button data-z="1" aria-label="Lista maior">+</button>';
  view.appendChild(z);
  $$('[data-z]',z).forEach(b=>b.onclick=()=>{libZoom=Math.max(-3,Math.min(2,libZoom+(+b.dataset.z)));store.set('libZoom',libZoom);applyLibZoom(el)});
  $('#lzl',z).onclick=()=>{libZoom=0;store.set('libZoom',0);applyLibZoom(el)};
  applyLibZoom(el);
}

/* ====================== PDF gerado no aparelho ====================== */
function loadScript(src,glob,what){
  if(window[glob])return Promise.resolve(window[glob]);
  return new Promise((ok,err)=>{const s=document.createElement('script');s.src=src;s.onload=()=>ok(window[glob]);s.onerror=()=>err(new Error('Não foi possível carregar '+what+'. Verifique a internet.'));document.head.appendChild(s)});
}
let FONTS64=null;
async function pdfFonts(){
  if(FONTS64)return FONTS64;
  const b64=async u=>{const buf=new Uint8Array(await (await fetch(u)).arrayBuffer());let s='';for(let i=0;i<buf.length;i+=0x8000)s+=String.fromCharCode.apply(null,buf.subarray(i,i+0x8000));return btoa(s)};
  FONTS64={r:await b64('vendor/atkinson-400.ttf'),b:await b64('vendor/atkinson-700.ttf')};
  try{FONTS64.ic=await b64('assets/marca/icone-pdf.png');FONTS64.wm=await b64('assets/marca/wordmark-pdf.png')}catch(e){}
  return FONTS64;
}
async function newPdf(){
  await loadScript('vendor/jspdf.min.js','jspdf','o gerador de PDF');
  const f=await pdfFonts();const doc=new window.jspdf.jsPDF({unit:'pt',format:'a4',compress:true});
  doc.addFileToVFS('atk-r.ttf',f.r);doc.addFont('atk-r.ttf','Atk','normal');doc.addFileToVFS('atk-b.ttf',f.b);doc.addFont('atk-b.ttf','Atk','bold');
  doc.setFont('Atk','normal');
  /* a fonte do app precisa estar carregada antes de medir; e o PDF desenha com a mesma fonte em outro programa,
     então mede quanto ela fica mais larga lá e estreita a área de texto na mesma proporção */
  try{await Promise.all(['400','700','800'].map(w=>document.fonts.load(w+' 20px "Atkinson Next"')))}catch(e){}
  pdfRatio=pdfCalib(doc);return doc;
}
let pdfRatio=1;
function pdfCalib(doc){
  const txt='Senhor, eu quero Te adorar D/F# G7M Am7 C9 Bm7(b5) Ç ã é';let r=1;
  for(const [w,st] of [['400','normal'],['800','bold']]){
    const sp=document.createElement('span');sp.style.cssText='position:absolute;left:-9999px;top:0;white-space:pre;font:'+w+' 20px var(--font)';sp.textContent=txt;document.body.appendChild(sp);
    const bw=sp.getBoundingClientRect().width;sp.remove();doc.setFont('Atk',st);doc.setFontSize(20);const dw=doc.getTextWidth(txt);
    if(bw>0)r=Math.max(r,dw/bw);
  }
  doc.setFont('Atk','normal');return Math.min(1.35,r);
}
/* corta um texto com reticências para caber na largura (pontos do PDF) */
function pdfFit(doc,t,max){t=String(t||'');if(doc.getTextWidth(t)<=max)return t;while(t.length>1&&doc.getTextWidth(t+'…')>max)t=t.slice(0,-1);return t.trimEnd()+'…'}
const PW=595.28,PH=841.89,PM=36,PCW=PW-2*PM,PCH=PH-2*PM-18;
const rgb=c=>{const m=String(c).match(/[\d.]+/g)||[0,0,0];return [+m[0],+m[1],+m[2]]};
/* monta a música fora da tela, com o mesmo motor de ajuste, numa área do tamanho da folha A4 */
function pdfLayout(song,semi,capo,head){
  const BW=Math.floor(PCW/(pdfRatio*1.01));
  const box=document.createElement('div');box.className='pdfbox';box.style.width=BW+'px';
  box.innerHTML='<div class="pdfh"><div class="pdft">'+esc(head.title)+'</div><div class="pdfs">'+esc(head.sub)+'</div></div><div class="sheet pdfsheet"></div>';
  document.body.appendChild(box);
  const sheet=$('.pdfsheet',box);sheet.innerHTML=songHTML(song,semi,capo);
  const hh=$('.pdfh',box).offsetHeight+10;
  const res=fitSheet(sheet,{w:BW,h:PCH-hh},{maxCols:2,minFont:7.5,maxFont:17,allowScroll:false,scrollFont:12});
  return {box,sheet,res,hh};
}
/* desenha no PDF cada palavra na posição em que o navegador a colocou */
function pdfDraw(doc,L,page){
  const {box,sheet,hh}=L;sheet.scrollLeft=page*(sheet.clientWidth+GAP);
  const bx=box.getBoundingClientRect(),sx=sheet.getBoundingClientRect();
  const w=document.createTreeWalker(box,NodeFilter.SHOW_TEXT);let n;
  while((n=w.nextNode())){
    if(!n.data.trim())continue;
    const el=n.parentElement;const inSheet=sheet.contains(el);if(!inSheet&&page>0)continue;
    const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none')continue;
    const fs=parseFloat(cs.fontSize),bold=(+cs.fontWeight||400)>=600,[r,g,b]=rgb(cs.color);
    doc.setFont('Atk',bold?'bold':'normal');doc.setFontSize(fs);doc.setTextColor(r,g,b);
    const re=/\S+/g;let m;
    while((m=re.exec(n.data))){
      const rg=document.createRange();rg.setStart(n,m.index);rg.setEnd(n,m.index+m[0].length);
      const rc=rg.getClientRects()[0];if(!rc||!rc.width)continue;
      if(inSheet&&(rc.left<sx.left-1||rc.right>sx.right+1))continue;
      const t=m[0].replace(/[↻]/g,'');if(!t)continue;
      /* nunca passa da margem: se uma palavra ficar mais larga no PDF que na tela, ela encolhe para caber */
      const x=PM+(rc.left-bx.left),y=PM+(rc.top-bx.top)+rc.height*.78,tw=doc.getTextWidth(t),room=PW-PM-x;
      if(room<=2)continue;
      if(tw>room){doc.setFontSize(fs*room/tw);doc.text(t,x,y);doc.setFontSize(fs)}else doc.text(t,x,y);
    }
  }
}
/* marca em todas as páginas: logo no alto à direita e rodapé com nome e página */
function pdfFooter(doc,left){
  const n=doc.getNumberOfPages(),F=FONTS64||{};
  for(let i=1;i<=n;i++){doc.setPage(i);
    if(F.ic&&F.wm){const ih=15,ww=ih*444/72*.92;
      doc.addImage(F.wm,'PNG',PW-PM-ww,11,ww,ww*72/444,'csw','FAST');doc.addImage(F.ic,'PNG',PW-PM-ww-ih-5,10,ih+2,ih+2,'csi','FAST')}
    doc.setFont('Atk','normal');doc.setFontSize(8);doc.setTextColor(120,130,145);
    if(F.ic)doc.addImage(F.ic,'PNG',PM,PH-29,11,11,'csi','FAST');
    doc.text('Cifra Smart'+(left?'  |  '+left:''),PM+(F.ic?15:0),PH-20);doc.text(i+' / '+n,PW-PM,PH-20,{align:'right'})}
}
const pdfName=s=>(String(s||'cifra').normalize('NFC').replace(/[^\p{L}\p{N} ._-]+/gu,' ').replace(/\s+/g,' ').trim()||'cifra')+'.pdf';
function subOf(song,semi,capo,extra){return [song.a,song.comp?'Composição: '+song.comp:'','Tom '+keyName(song,semi),capo?'capo na '+capo+'ª casa':'',extra].filter(Boolean).join('  |  ')}

async function songPdf(song,semi,capo){
  const doc=await newPdf();const L=pdfLayout(song,semi,capo,{title:song.t,sub:subOf(song,semi,capo)});
  try{for(let p=0;p<L.res.pages;p++){if(p)doc.addPage();pdfDraw(doc,L,p)}}finally{L.box.remove()}
  pdfFooter(doc,song.t);return doc;
}
async function setlistPdf(sl){
  const items=sl.items.map(it=>({it,s:byId.get(it.sid)})).filter(x=>x.s);
  if(!items.length)throw new Error('Repertório sem músicas');
  const doc=await newPdf();
  const Ls=items.map(({it,s},k)=>pdfLayout(s,itemSemi(s,it),itemCapo(s,it),{title:(k+1)+'. '+s.t,sub:subOf(s,itemSemi(s,it),itemCapo(s,it),it.note)}));
  try{
    /* índice: cada linha tem 36 pt; cabem até o rodapé (que fica a 29 pt da borda), na folha A4 */
    const ROW=36,BOT=PH-PM-12;
    doc.setFont('Atk','bold');doc.setFontSize(22);const nl=doc.splitTextToSize(sl.name||'Repertório',PCW).slice(0,3);
    const y1=PM+8+30+(nl.length-1)*26+30,cap1=Math.max(1,Math.floor((BOT-y1)/ROW)),capN=Math.floor((BOT-(PM+8))/ROW);
    const idxPages=1+Math.ceil(Math.max(0,items.length-cap1)/capN);
    let pg=idxPages+1;const start=Ls.map(L=>{const s=pg;pg+=L.res.pages;return s});
    let k=0;
    for(let ip=0;ip<idxPages;ip++){
      if(ip)doc.addPage();let y=PM+8;
      if(!ip){doc.setFont('Atk','bold');doc.setFontSize(22);doc.setTextColor(10,34,68);
        nl.forEach((l,j)=>doc.text(l,PM,y+16+j*26));y+=30+(nl.length-1)*26;
        doc.setFont('Atk','normal');doc.setFontSize(11);doc.setTextColor(86,104,124);doc.text(pdfFit(doc,[fmtDate(sl.date),sl.type,items.length+' músicas'].filter(Boolean).join('  |  '),PCW),PM,y+6);y+=30}
      for(const end=Math.min(items.length,k+(ip?capN:cap1));k<end;k++){
        const {it,s}=items[k];
        doc.setFont('Atk','bold');doc.setFontSize(12.5);doc.setTextColor(10,34,68);doc.text(pdfFit(doc,(k+1)+'.  '+s.t,PCW-44),PM,y+12);
        doc.setFont('Atk','normal');doc.setTextColor(10,118,172);doc.text(String(start[k]),PW-PM,y+12,{align:'right'});
        doc.setFontSize(9.5);doc.setTextColor(86,104,124);doc.text(pdfFit(doc,['Tom '+itemTom(s,it)+(itemCapo(s,it)?', capo '+itemCapo(s,it):''),it.note,s.a].filter(Boolean).join('  |  '),PCW-18-44),PM+18,y+25);
        doc.setDrawColor(222,230,238);doc.line(PM,y+31,PW-PM,y+31);
        doc.link(PM,y,PCW,30,{pageNumber:start[k]});y+=ROW;
      }
    }
    Ls.forEach(L=>{for(let p=0;p<L.res.pages;p++){doc.addPage();pdfDraw(doc,L,p)}});
  }finally{Ls.forEach(L=>L.box.remove())}
  pdfFooter(doc,sl.name);return doc;
}
/* PDF pronto: baixar ou compartilhar (o toque novo garante que o celular deixe compartilhar) */
function pdfReady(doc,name){
  const blob=doc.output('blob');const file=new File([blob],name,{type:'application/pdf'});
  const canShare=!!(navigator.canShare&&navigator.canShare({files:[file]}));
  const kbs=Math.max(1,Math.round(blob.size/1024));
  openModal(mHead('PDF pronto',name+', '+kbs+' KB')+mGroup([
    canShare?mItem('pshare','share','Compartilhar','WhatsApp, e-mail, Drive…'):'',
    mItem('pdown','down','Baixar no aparelho','salva o arquivo em Downloads'),
    mItem('popen','pdf','Abrir','ver o PDF agora')]),
  m=>{
    if($('#pshare',m))$('#pshare',m).onclick=async()=>{try{await navigator.share({files:[file],title:name})}catch(e){}};
    $('#pdown',m).onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);toast('PDF salvo: '+name)};
    $('#popen',m).onclick=()=>{const u=URL.createObjectURL(blob);const w=window.open(u,'_blank');if(!w)location.href=u};
  });
}
async function makeSetlistPdf(sl){
  toast('Gerando PDF…');
  try{const doc=await setlistPdf(sl);pdfReady(doc,pdfName(sl.name))}catch(e){toast(e.message||'Não foi possível gerar o PDF')}
}
async function makeSongPdf(song,st){
  toast('Gerando PDF…');
  try{const doc=await songPdf(song,st.semi||0,st.capo||0);pdfReady(doc,pdfName(song.t+' - '+keyName(song,st.semi||0)))}catch(e){toast(e.message||'Não foi possível gerar o PDF')}
}

/* ====================== compartilhar uma música ====================== */
/* cifra em texto: acordes transpostos nas mesmas colunas da letra */
function songText(song,semi,capo){
  const tf=chordFn(song,semi,capo);const out=[song.t,[song.a,song.comp?'Composição: '+song.comp:'','Tom '+keyName(song,semi),capo?'Capo na '+capo+'ª casa':''].filter(Boolean).join(' | '),''];
  if(song.intro)out.push('Intro: '+tokCols(song.intro).map(t=>t.chord?tf(t.s):t.s).join(' '),'');
  for(const l of song.raw||[]){
    if(!isChordLine(l)){out.push(l.replace(/\s+$/,''));continue}
    let line='';for(const t of tokCols(l)){const s=t.chord?tf(t.s):t.s;const col=Math.max(t.c,line.length?line.length+1:0);line=line.padEnd(col,' ')+s}
    out.push(line);
  }
  return out.join('\n');
}
const songUrl=song=>APP_URL.replace(/#.*$/,'')+'#/m/'+encodeURIComponent(song.id);
function shareSong(song,st){
  const can=!!navigator.share;
  openModal(mHead('Compartilhar música',song.t+', tom '+keyName(song,st.semi||0))+mGroup([
    mItem('sh-link','link',can?'Enviar link':'Copiar link','abre a cifra no Cifra Smart'),
    mItem('sh-pdf','pdf','PDF da música','com o tom e o capo atuais'),
    mItem('sh-txt','text','Copiar cifra em texto','para colar no WhatsApp ou e-mail')]),
  m=>{
    $('#sh-link',m).onclick=async()=>{const url=songUrl(song);if(can){try{await navigator.share({title:song.t,text:song.t+(song.a?' ('+song.a+')':'')+' no Cifra Smart',url})}catch(e){}}else{await copyText(url);toast('Link copiado')}};
    $('#sh-pdf',m).onclick=()=>{closeModal();makeSongPdf(song,st)};
    $('#sh-txt',m).onclick=async()=>{await copyText(songText(song,st.semi||0,st.capo||0)+'\n\n'+songUrl(song));closeModal();toast('Cifra copiada')};
  });
}
/* ====================== compartilhar o aplicativo ====================== */
const APP_LINK='https://cifrasmart.com.br/';
const APP_MSG='Conheça o Cifra Smart, cifras, tons, capotraste, modo palco e repertórios. Abra pelo link e adicione à tela inicial: '+APP_LINK;
async function shareApp(){
  if(navigator.share&&isPhone()){try{await navigator.share({title:'Cifra Smart',text:APP_MSG});return}catch(e){if(e&&e.name==='AbortError')return}}
  openModal(mHead('Compartilhar o app','envie o link para quem toca com você')+'<p class="shmsg" id="shm">'+esc(APP_MSG)+'</p>'+mGroup([
    navigator.share?mItem('sa-nat','share','Compartilhar','escolher o app: WhatsApp, e-mail, Telegram…'):'',
    mItem('sa-wa','forum','Enviar pelo WhatsApp','abre o WhatsApp com a mensagem pronta'),
    mItem('sa-em','mail','Enviar por e-mail','abre o e-mail com a mensagem pronta'),
    mItem('sa-cp','copy','Copiar mensagem','para colar onde quiser'),
    mItem('sa-ln','link','Copiar só o link',APP_LINK.replace(/^https:\/\//,''))]),
  m=>{
    if($('#sa-nat',m))$('#sa-nat',m).onclick=async()=>{try{await navigator.share({title:'Cifra Smart',text:APP_MSG})}catch(e){}};
    $('#sa-wa',m).onclick=()=>{window.open('https://wa.me/?text='+encodeURIComponent(APP_MSG),'_blank','noopener');closeModal()};
    $('#sa-em',m).onclick=()=>{location.href='mailto:?subject='+encodeURIComponent('Conheça o Cifra Smart')+'&body='+encodeURIComponent(APP_MSG);closeModal()};
    $('#sa-cp',m).onclick=async()=>{await copyText(APP_MSG);closeModal();toast('Mensagem copiada')};
    $('#sa-ln',m).onclick=async()=>{await copyText(APP_LINK);closeModal();toast('Link copiado')};
  });
}
async function copyText(t){
  try{await navigator.clipboard.writeText(t);return}catch(e){}
  const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;left:-9999px';document.body.appendChild(a);a.select();try{document.execCommand('copy')}catch(e){}a.remove();
}

/* ====================== x para limpar qualquer campo de busca ====================== */
function wireClear(inp){
  if(inp.dataset.cx)return;inp.dataset.cx='1';
  const w=document.createElement('span');w.className='sxw';inp.parentNode.insertBefore(w,inp);w.appendChild(inp);
  const b=document.createElement('button');b.type='button';b.className='sx';b.setAttribute('aria-label','Limpar busca');b.title='Limpar';b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>';w.appendChild(b);
  const sync=()=>{b.hidden=!inp.value};
  b.onclick=()=>{inp.value='';inp.dispatchEvent(new Event('input',{bubbles:true}));sync();inp.focus()};
  inp.addEventListener('input',sync);inp.addEventListener('keydown',e=>{if(e.key==='Escape'&&inp.value){e.stopPropagation();b.click()}});sync();
}
const wireAllClear=()=>document.querySelectorAll('input[type=search]:not([data-cx])').forEach(wireClear);
new MutationObserver(wireAllClear).observe(document.documentElement,{childList:true,subtree:true});
