/* PDF, modo palco, afinador e janelas. */
/* ====================== PDF (impressão A4) ====================== */
function printSetlist(sl){
  const root=$('#print-root');root.innerHTML='';
  const items=sl.items.map(it=>({it,s:byId.get(it.sid)})).filter(x=>x.s);
  const W=794-108,H=1123-100-52;
  const opts={maxCols:2,minFont:13.4,maxFont:24,allowScroll:false};
  const pages=[];
  for(const {it,s} of items){
    const sheet=document.createElement('div');sheet.className='sheet';sheet.innerHTML=songHTML(s,itemSemi(s,it),itemCapo(s,it));
    const holder=document.createElement('div');holder.className='pg';holder.appendChild(sheet);root.appendChild(holder);
    const r=fitSheet(sheet,{w:W,h:H},opts);holder.remove();
    pages.push({it,s,html:sheet.innerHTML,r});
  }
  const idxPages=Math.max(1,Math.ceil(items.length/34));let pn=1+idxPages+1;
  for(const p of pages){p.start=pn;pn+=p.r.pages}
  let h='<div class="pg cover"><img class="logo" src="'+IMG.logo+'" alt="Cifra Smart"><h1>'+esc(sl.name)+'</h1><div class="d">'+esc([sl.type,fmtDate(sl.date)].filter(Boolean).join(', '))+'</div><div class="d" style="margin-top:6px">'+items.length+' música'+(items.length===1?'':'s')+'</div><div class="q">“Quem canta reza duas vezes.”<br>Santo Agostinho</div></div>';
  for(let ip=0;ip<idxPages;ip++){
    const chunk=pages.slice(ip*34,(ip+1)*34);
    h+='<div class="pg idx"><h2>Índice</h2><table>'+chunk.map((p,j)=>{const k=ip*34+j;return'<tr><td class="n">'+(k+1)+'</td><td>'+esc(p.s.t)+(p.it.note?'<br><small style="color:#666">'+esc(p.it.note)+'</small>':'')+'</td><td class="k">'+esc(itemTom(p.s,p.it))+(itemCapo(p.s,p.it)?', capo '+itemCapo(p.s,p.it):'')+'</td><td class="p">'+p.start+'</td></tr>'}).join('')+'</table><img class="brandp" src="'+IMG.wm+'" alt="Cifra Smart"><div class="pn">'+(2+ip)+'</div></div>';
  }
  pages.forEach((p,k)=>{for(let pg=0;pg<p.r.pages;pg++){
    h+='<div class="pg"><div class="ph"><h2>'+(k+1)+'. '+esc(p.s.t)+(p.r.pages>1?' <small style="color:#888">('+(pg+1)+'/'+p.r.pages+')</small>':'')+'</h2><span class="kk">'+esc(p.s.a)+'&emsp;Tom '+esc(itemTom(p.s,p.it))+(itemCapo(p.s,p.it)?', capo '+itemCapo(p.s,p.it):'')+'</span></div>'+
      (p.it.note&&pg===0?'<div style="font-size:13px;color:#555;margin:-6px 0 8px">'+esc(p.it.note)+'</div>':'')+
      '<div class="frame" style="width:'+W+'px;height:'+H+'px"><div class="sheet" style="width:'+W+'px;height:'+H+'px;column-count:'+p.r.cols+';font-size:'+p.r.font+'px;overflow:visible;transform:translateX(-'+(pg*(W+GAP))+'px)">'+p.html+'</div></div><img class="brandp" src="'+IMG.wm+'" alt="Cifra Smart"><div class="pn">'+(p.start+pg)+'</div></div>';
  }});
  root.innerHTML=h;
  setTimeout(()=>window.print(),60);
}

/* ====================== palco ====================== */
let wakeLock=null;
/* tela acesa enquanto houver motivo: modo palco ou pad/metrônomo tocando */
const wakeWhy=new Set();
async function keepAwake(on,why='palco'){on?wakeWhy.add(why):wakeWhy.delete(why);try{if(wakeWhy.size&&!wakeLock&&'wakeLock' in navigator){wakeLock=await navigator.wakeLock.request('screen');wakeLock.addEventListener('release',()=>{wakeLock=null})}else if(!wakeWhy.size&&wakeLock){const w=wakeLock;wakeLock=null;await w.release()}}catch(e){}}
function viewStage(sid,start){
  const sl=setlists.find(s=>s.id===sid);if(!sl||!sl.items.length){location.hash='#/r';return}
  document.body.classList.add('immersive','palco');
  let i=Math.min(start,sl.items.length-1),page=0,res=null,locked=false;
  view.innerHTML='<div class="stage" id="stg"><header class="shd" id="shd" aria-live="polite"></header><div class="sheetwrap" id="wrap"><div class="tapl" id="tl"></div><div class="tapr" id="tr"></div><div class="sheet" id="sheet"></div></div>'+
    '<nav class="rail" aria-label="Navegação do palco"><div class="grp"><button id="ex" aria-label="Sair do modo palco">✕</button><button id="lk" class="lock" aria-pressed="false" aria-label="Travar toque na tela">🔓</button></div>'+
    '<div class="grp tk" id="tkg"><button id="tkb" aria-label="Tom e capo desta música"></button></div>'+
    '<div class="grp"><button id="som" class="som" aria-label="Pad e metrônomo">♪</button></div>'+
    '<div class="grp zm"><button id="zp" aria-label="Aumentar a cifra">A+</button><span id="zz" role="button" tabindex="0" title="Toque para ajustar à tela"></span><button id="zm" aria-label="Diminuir a cifra">A−</button></div>'+
    '<div class="grp pag"><button id="pu" aria-label="Página acima">▲</button><span id="pp"></span><button id="pd" aria-label="Página abaixo">▼</button></div>'+
    '<div class="grp"><button id="sp" aria-label="Música anterior">⏮</button><span id="pos"></span><button id="sn" aria-label="Próxima música">⏭</button></div></nav></div>';
  const sheet=$('#sheet'),wrap=$('#wrap');
  const load=()=>{
    const it=sl.items[i],s=byId.get(it.sid);
    $('#pos').textContent=(i+1)+'/'+sl.items.length;
    const n=sl.items[i+1],ns=n&&byId.get(n.sid);
    $('#shd').innerHTML='<span class="n">'+(i+1)+'</span><b class="t">'+esc(s?s.t:'Música removida')+'</b>'+(s?'<span class="k">Tom '+esc(itemTom(s,it))+(playCapo(sl,s,it)?' · capo '+playCapo(sl,s,it)+(capoMine(sl,it)!=null?' (seu)':''):'')+'</span>':'')+(it.note?'<span class="pt">'+esc(it.note)+'</span>':'')+(s&&s.a?'<span class="ar">'+esc(s.a)+'</span>':'');
    const foot='<div class="blk snext">'+(ns?'Próxima: '+esc(ns.t)+' ('+esc(itemTom(ns,n))+')':'Última música')+'</div>';
    sheet.innerHTML=s?songHTML(s,itemSemi(s,it),playCapo(sl,s,it))+foot:'';
    $('#tkb').innerHTML=s?'<small>Tom'+(canKeys(sl)?'':' 🔒')+'</small><b>'+esc(itemTom(s,it))+'</b><small>'+(playCapo(sl,s,it)?'capo '+playCapo(sl,s,it):'sem capo')+'</small>':'';$('#tkb').disabled=!s;
    $('#sp').disabled=i===0;$('#sn').disabled=i===sl.items.length-1;
    SOM.song(s,s?itemSemi(s,it):0);
    layout();wrap.scrollTop=0;
  };
  const unwatch=watchSize($('#stg'),()=>layout());
  const shd=$('#shd');let lastY=0;
  wrap.addEventListener('scroll',()=>{const y=wrap.scrollTop;if(y<12)shd.classList.remove('hid');else if(y>lastY+4||(y>60&&y>lastY))shd.classList.add('hid');lastY=y},{passive:true});
  const layout=()=>{shd.classList.remove('hid');wrap.style.paddingTop=(shd.offsetHeight+8)+'px';wrap.scrollTop=0;const cs=getComputedStyle(wrap);const w=wrap.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),h=wrap.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom);
    res=layoutSheet(sheet,{w,h},screenOpts(window.innerWidth,window.innerHeight));wrap.classList.toggle('scrolling',res.mode==='scroll');page=Math.min(page,res.pages-1);show();$('#zz').textContent=zoomLabel()};
  const show=()=>{sheet.scrollLeft=page*(sheet.clientWidth+GAP);$('#pp').textContent=res.pages>1?(page+1)+'/'+res.pages:''};
  const song=d=>{const j=i+d;if(j<0||j>=sl.items.length)return;i=j;page=0;load()};
  const next=()=>{
    if(res.mode==='scroll'&&wrap.scrollTop+wrap.clientHeight<wrap.scrollHeight-8){wrap.scrollBy({top:wrap.clientHeight*.8,behavior:'smooth'});return}
    if(page<res.pages-1){page++;show();return}
    if(i<sl.items.length-1){i++;page=0;load()}
  };
  const prev=()=>{
    if(res.mode==='scroll'&&wrap.scrollTop>4){wrap.scrollBy({top:-wrap.clientHeight*.8,behavior:'smooth'});return}
    if(page>0){page--;show();return}
    if(i>0){i--;page=0;load();if(res.pages>1){page=res.pages-1;show()}}
  };
  const key=e=>{if(['ArrowRight','PageDown',' ','ArrowDown','Enter'].includes(e.key)){e.preventDefault();next()}else if(['ArrowLeft','PageUp','ArrowUp','Backspace'].includes(e.key)){e.preventDefault();prev()}else if(e.key==='Escape'&&!locked)exit()};
  const exit=()=>{location.hash='#/r/'+sl.id};
  $('#ex').onclick=exit;$('#tl').onclick=()=>{if(!locked)prev()};$('#tr').onclick=()=>{if(!locked)next()};
  $('#lk').onclick=()=>{locked=!locked;$('#stg').classList.toggle('locked',locked);$('#lk').textContent=locked?'🔒':'🔓';$('#lk').setAttribute('aria-pressed',locked);$('#lk').setAttribute('aria-label',locked?'Destravar toque na tela':'Travar toque na tela')};
  $('#zp').onclick=()=>{setZoom(zoomStep+1);page=0;layout()};$('#zm').onclick=()=>{setZoom(zoomStep-1);page=0;layout()};$('#zz').onclick=()=>{setZoom(0);page=0;layout()};
  /* tom e capo no palco: abre com o cadeado aberto; tom só para quem criou o repertório, capo pessoal para todos */
  $('#tkb').onclick=()=>{if(locked)return;const it=sl.items[i],s=byId.get(it.sid);if(!s)return;
    const st={semi:itemSemi(s,it),capo:playCapo(sl,s,it),ctx:{keys:canKeys(sl),name:sl.name,repCapo:itemCapo(s,it),mine:capoMine(sl,it)!=null}};
    const after=()=>{let ch=false;const keys=canKeys(sl);
      if(keys&&st.semi!==itemSemi(s,it)){setItemTom(s,it,st.semi);ch=true}
      if(st.scope==='limpar')setCapoEu(sl,it,null);
      else if(st.scope==='rep'&&keys){if(st.capo!==itemCapo(s,it)){it.capo=st.capo;ch=true}setCapoEu(sl,it,null)}
      else if(st.scope){setCapoEu(sl,it,st.capo===itemCapo(s,it)?null:st.capo)}
      if(ch)saveSets(sl);load()};
    openModal('<h3>'+esc(s.t)+'</h3><p class="hint">Tom deste repertório: <b>'+esc(itemTom(s,it))+'</b>'+(itemSemi(s,it)?' (no acervo: '+esc(keyName(s,0))+')':'')+'</p><div class="btns"><button class="btn'+(canKeys(sl)?' gold':'')+'" id="tk-t">'+(canKeys(sl)?'Mudar o tom':'Tom travado 🔒')+'</button><button class="btn" id="tk-c">Capo</button></div>',
      m=>{$('#tk-t',m).onclick=()=>{closeModal();pickKey(s,st,after)};$('#tk-c',m).onclick=()=>{closeModal();pickCapo(s,st,after)}})};
  $('#som').onclick=()=>{if(!locked)SOM.toggle()};
  $('#pu').onclick=prev;$('#pd').onclick=next;$('#sp').onclick=()=>song(-1);$('#sn').onclick=()=>song(1);
  let sx=0,sy=0;wrap.addEventListener('touchstart',e=>{const t0=e.touches[0];sx=t0.clientX;sy=t0.clientY},{passive:true});
  wrap.addEventListener('touchend',e=>{if(locked)return;const t1=e.changedTouches[0];const dx=t1.clientX-sx,dy=t1.clientY-sy;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5){dx<0?next():prev()}},{passive:true});
  let t;const rs=()=>{clearTimeout(t);t=setTimeout(layout,120)};const vv=window.visualViewport;
  const vis=()=>{if(document.visibilityState==='visible')keepAwake(true)};
  document.addEventListener('keydown',key);window.addEventListener('resize',rs);vv&&vv.addEventListener('resize',rs);document.addEventListener('visibilitychange',vis);keepAwake(true);
  try{document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen().catch(()=>{})}catch(e){}
  cleanup=()=>{unwatch();SOM.song(null);document.removeEventListener('keydown',key);window.removeEventListener('resize',rs);vv&&vv.removeEventListener('resize',rs);document.removeEventListener('visibilitychange',vis);keepAwake(false);try{document.fullscreenElement&&document.exitFullscreen()}catch(e){}};
  load();
}

/* ====================== afinador ====================== */
const PRESETS={'Violão / guitarra':['E2','A2','D3','G3','B3','E4'],'Baixo':['E1','A1','D2','G2'],'Cavaquinho':['D4','G4','B4','D5'],'Ukulele':['G4','C4','E4','A4'],'Drop D':['D2','A2','D3','G3','B3','E4'],'Meio tom abaixo':['Eb2','Ab2','Db3','Gb3','Bb3','Eb4'],'Cromático':[]};
const midiOf=n=>{const m=/^([A-G][#b]?)(-?\d)$/.exec(n);return PC[m[1]]+12*(+m[2]+1)};
function yin(buf,sr){
  let rms=0;for(let i=0;i<buf.length;i++)rms+=buf[i]*buf[i];if(Math.sqrt(rms/buf.length)<.008)return -1;
  const tauMax=Math.min(Math.floor(sr/38),buf.length>>1),tauMin=Math.floor(sr/1400),W=buf.length-tauMax,d=new Float32Array(tauMax+2);
  for(let tau=1;tau<=tauMax+1&&tau<buf.length-W;tau++){let s=0;for(let i=0;i<W;i++){const x=buf[i]-buf[i+tau];s+=x*x}d[tau]=s}
  let run=0;d[0]=1;for(let tau=1;tau<=tauMax;tau++){run+=d[tau];d[tau]=run?d[tau]*tau/run:1}
  let tau=-1;for(let t=Math.max(2,tauMin);t<tauMax;t++){if(d[t]<.15){while(t+1<tauMax&&d[t+1]<d[t])t++;tau=t;break}}
  if(tau<0)return -1;const x0=d[tau-1],x2=d[tau+1],den=2*(2*d[tau]-x2-x0);return sr/(den?tau+(x2-x0)/den:tau);
}
function viewTuner(){
  let preset=store.get('tunerPreset','Violão / guitarra'),a4=store.get('a4',440),ctx=null,stream=null,raf=null,hist=[];
  view.innerHTML='<div class="tuner"><h2 class="view">Afinador</h2><div class="row"><select id="pr" class="tool" aria-label="Instrumento">'+Object.keys(PRESETS).map(p=>'<option'+(p===preset?' selected':'')+'>'+p+'</option>').join('')+'</select>'+
    '<select id="a4" class="tool" aria-label="Referência do Lá">'+[432,436,438,440,442,444].map(v=>'<option value="'+v+'"'+(v===a4?' selected':'')+'>Lá = '+v+' Hz</option>').join('')+'</select></div>'+
    '<div class="strings" id="strs"></div><p class="note" id="nn"><span style="color:var(--incenso);font-size:.5em">♪</span></p><div class="hz" id="hz">Toque o botão e depois uma corda</div>'+
    '<div class="meter" aria-hidden="true"><div class="scale"></div><div class="zero"></div><div class="needle" id="nd"></div></div><div class="cents" id="ct"></div>'+
    (FRAMED?'<p class="hint">O microfone não fica disponível nesta janela. Abra o arquivo do app (Cifra Smart.html) no navegador para usar o afinador.</p>':'<div class="row"><button class="btn gold" id="go">Ligar microfone</button></div>')+'</div>';
  const strs=()=>{$('#strs').innerHTML=PRESETS[preset].map(n=>'<span data-m="'+midiOf(n)+'">'+n.replace(/-?\d$/,'')+'</span>').join('')};strs();
  const tunedOk=new Set();let silent=0;
  $('#pr').onchange=e=>{preset=e.target.value;store.set('tunerPreset',preset);tunedOk.clear();strs()};
  $('#a4').onchange=e=>{a4=+e.target.value;store.set('a4',a4)};
  const stop=()=>{cancelAnimationFrame(raf);if(stream)stream.getTracks().forEach(t=>t.stop());if(ctx)ctx.close();ctx=stream=null;$('#go')&&($('#go').textContent='Ligar microfone')};
  if(FRAMED){cleanup=()=>{};return}
  $('#go').onclick=async()=>{
    if(ctx){stop();return}
    try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})}catch(e){$('#hz').textContent='Sem acesso ao microfone. Permita o microfone para esta página no navegador (ou abra o arquivo do app baixado).';return}
    ctx=new (window.AudioContext||window.webkitAudioContext)();const src=ctx.createMediaStreamSource(stream);const an=ctx.createAnalyser();an.fftSize=4096;src.connect(an);
    const buf=new Float32Array(an.fftSize);$('#go').textContent='Desligar microfone';let last=0;
    const loop=ts=>{raf=requestAnimationFrame(loop);if(ts-last<70)return;last=ts;an.getFloatTimeDomainData(buf);const f=yin(buf,ctx.sampleRate);
      if(f<0){if(++silent>20){$('.tuner')&&$('.tuner').classList.remove('afinado');$$('#strs span').forEach(x=>x.classList.remove('hit'))}return}silent=0;
      hist.push(f);if(hist.length>5)hist.shift();const fm=hist.slice().sort((a,b)=>a-b)[hist.length>>1];
      const midi=69+12*Math.log2(fm/a4),n=Math.round(midi),cents=Math.round((midi-n)*100);
      $('#nn').innerHTML=esc(SH[mod(n)])+'<sub>'+(Math.floor(n/12)-1)+'</sub>';$('#hz').textContent=fm.toFixed(1)+' Hz';
      $('#ct').textContent=(cents>0?'+':'')+cents+' cents'+(Math.abs(cents)<=4?', afinado':cents<0?', suba':', desça');
      const nd=$('#nd');nd.style.left='calc('+(50+Math.max(-50,Math.min(50,cents)))+'% - 3px)';nd.classList.toggle('ok',Math.abs(cents)<=4);
      const ok=Math.abs(cents)<=4;$('.tuner').classList.toggle('afinado',ok);if(ok)tunedOk.add(n);
      $$('#strs span').forEach(s=>{const m=+s.dataset.m;s.classList.toggle('hit',m===n);s.classList.toggle('ok',tunedOk.has(m)&&(m!==n||ok))});
    };raf=requestAnimationFrame(loop);
  };
  cleanup=stop;
}

/* ====================== modal ====================== */
function openModal(html,mount){const m=$('#modal');m.innerHTML='<div class="sheetbox" role="dialog" aria-modal="true"><span class="grab" aria-hidden="true"></span><button class="mclose" type="button" aria-label="Fechar">'+IC.close+'</button>'+html+'</div>';$('.mclose',m).onclick=closeModal;m.hidden=false;m.onclick=e=>{if(e.target===m)closeModal()};mount&&mount(m);const f=$('input,select,textarea,button',m);f&&f.focus&&f.focus({preventScroll:true})}
function askConfirm(msg,yes,label){label=label||(String(msg).match(/^(Excluir|Recusar|Apagar tudo|Parar de compartilhar)/)||[])[1]||'Confirmar';openModal('<h3>Confirmar</h3><p>'+esc(msg)+'</p><div class="btns"><button class="btn '+(/^(Excluir|Recusar|Apagar|Revogar|Parar)/.test(label)?'red':'gold')+'" id="cy">'+esc(label)+'</button><button class="btn ghost" id="cn">Cancelar</button></div>',()=>{$('#cn').onclick=closeModal;$('#cy').onclick=()=>{closeModal();yes()}})}
function closeModal(){const m=$('#modal');if(!m.hidden){m.hidden=true;m.innerHTML=''}}

/* ====================== Word para o data show ====================== */
function loadDocx(){
  if(window.docx)return Promise.resolve(window.docx);
  return new Promise((ok,err)=>{const s=document.createElement('script');s.src='vendor/docx.min.js';s.onload=()=>ok(window.docx);s.onerror=()=>err(new Error('Não foi possível carregar o gerador de Word. Verifique a internet.'));document.head.appendChild(s)});
}
/* letra sem cifras, em estrofes; marcações como “Refrão” viram rótulo */
function lyricBlocks(s){
  const blocks=[];let cur=null;
  const close=()=>{if(cur&&cur.lines.length)blocks.push(cur);cur=null};
  for(const raw of s.raw||[]){
    const l=String(raw).replace(/\s+$/,'');
    if(!l.trim()){close();continue}
    if(isChordLine(l))continue;
    if(SEC_RE.test(l)){close();const lab=l.replace(/[\[\]:]/g,'').trim();if(!/^(intro|solo|interl)/i.test(lab))cur={label:lab,lines:[]};continue}
    if(/^\s*intr(o|\.)\s*:/i.test(l))continue;
    const t=l.replace(/\s{2,}/g,' ').replace(/\s*_\s*/g,'').trim();
    if(!t)continue;
    if(!cur)cur={label:'',lines:[]};
    cur.lines.push(t);
  }
  close();
  return blocks;
}
async function exportWord(sl){
  const items=sl.items.map(it=>({it,s:byId.get(it.sid)})).filter(x=>x.s);
  if(!items.length){toast('Repertório sem músicas');return}
  toast('Gerando Word…');
  let D;try{D=await loadDocx()}catch(e){toast(e.message);return}
  const {Document,Packer,Paragraph,TextRun,HeadingLevel}=D;
  const ink='0A2244',gray='56687C';
  const kids=[
    new Paragraph({heading:HeadingLevel.TITLE,children:[new TextRun(sl.name||'Repertório')]}),
    new Paragraph({spacing:{after:240},children:[new TextRun({text:[fmtDate(sl.date),sl.type].filter(Boolean).join(', '),color:gray})]}),
    new Paragraph({heading:HeadingLevel.HEADING_2,children:[new TextRun('Ordem das músicas')]}),
    ...items.map(({it,s},k)=>new Paragraph({spacing:{after:60},children:[new TextRun({text:(k+1)+'. ',bold:true}),new TextRun(s.t),...(it.note?[new TextRun({text:'  ('+it.note+')',color:gray})]:[])]}))
  ];
  items.forEach(({it,s},k)=>{
    kids.push(new Paragraph({heading:HeadingLevel.HEADING_1,pageBreakBefore:true,children:[new TextRun((k+1)+'. '+s.t)]}));
    const sub=[it.note,s.a].filter(Boolean).join('  |  ');
    if(sub)kids.push(new Paragraph({spacing:{after:240},children:[new TextRun({text:sub,color:gray,size:22})]}));
    const bl=lyricBlocks(s);
    if(!bl.length)kids.push(new Paragraph({children:[new TextRun({text:'(sem letra cadastrada)',italics:true,color:gray})]}));
    for(const b of bl){
      if(b.label)kids.push(new Paragraph({keepNext:true,spacing:{before:120,after:40},children:[new TextRun({text:b.label,bold:true,color:gray,size:22})]}));
      kids.push(new Paragraph({spacing:{after:240,line:300},children:b.lines.map((t,i)=>new TextRun(i?{text:t,break:1}:{text:t}))}));
    }
  });
  const doc=new Document({
    creator:'Cifra Smart',title:(sl.name||'Repertório')+' - letras',
    styles:{default:{document:{run:{font:'Arial',size:28,color:ink}}},
      paragraphStyles:[
        {id:'Title',name:'Title',basedOn:'Normal',next:'Normal',run:{font:'Arial',size:48,bold:true,color:ink},paragraph:{spacing:{before:0,after:120},keepNext:true}},
        {id:'Heading1',name:'Heading 1',basedOn:'Normal',next:'Normal',quickFormat:true,run:{font:'Arial',size:40,bold:true,color:ink},paragraph:{spacing:{before:0,after:80},keepNext:true,outlineLevel:0}},
        {id:'Heading2',name:'Heading 2',basedOn:'Normal',next:'Normal',quickFormat:true,run:{font:'Arial',size:30,bold:true,color:ink},paragraph:{spacing:{before:240,after:120},keepNext:true,outlineLevel:1}}]},
    sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:1134,bottom:1134,left:1134,right:1134}}},children:kids}]
  });
  const blob=await Packer.toBlob(doc);
  const name=((sl.name||'Repertorio').normalize('NFC').replace(/[^\p{L}\p{N} ._-]+/gu,' ').replace(/\s+/g,' ').trim()||'Repertorio')+' - letras.docx';
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},800);
  toast('Word baixado: '+name);
}
