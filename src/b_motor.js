/* Motor de cifra: teoria musical, leitura, desenho e Fit-to-Page. */
/* ====================== teoria musical ====================== */
const SH=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'], FL=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
const PC={C:0,'B#':0,'C#':1,Db:1,D:2,'D#':3,Eb:3,E:4,Fb:4,F:5,'E#':5,'F#':6,Gb:6,G:7,'G#':8,Ab:8,A:9,'A#':10,Bb:10,B:11,Cb:11};
const ROOT='[A-G](?:#|b)?';
const SUF="(?:maj|min|dim|aug|sus|add|m|M|º|°|ø|\\+|-|\\d{1,2}|\\([#b+\\-]?\\d{1,2}(?:[/,][#b+\\-]?\\d{1,2})*[+\\-]?\\)|[#b]\\d{1,2})*";
const CHORD_RE=new RegExp('^\\(?'+ROOT+SUF+'(?:/'+ROOT+'|/\\d{1,2})?\\)?$');
const IGNORE_RE=/^(\(?\d+\s*[xX]\)?|[xX]\d+|\|+|[-–—\/:.…]+|\(|\)|\d+[xX]|intro:?|solo:?|final:?|refr[aã]o:?|ponte:?|riff:?|bis)$/i;
function isChordLine(t){const toks=String(t).trim().split(/\s+/).filter(Boolean);if(!toks.length)return false;let c=0,o=0;for(const k of toks){if(CHORD_RE.test(k))c++;else if(!IGNORE_RE.test(k))o++}return c>=1&&c/(c+o)>=.6;}
const mod=n=>((n%12)+12)%12;
function keyInfo(k){const m=/^\s*([A-G])([#b]?)(m(?!aj))?/.exec(k||'');return m?{pc:PC[m[1]+m[2]],minor:!!m[3]}:null;}
const FLAT_MAJ=new Set([5,10,3,8,1]), FLAT_MIN=new Set([2,7,0,5,10,3]);
function useFlats(pc,minor){if(prefs.acc==='sharp')return false;if(prefs.acc==='flat')return true;return (minor?FLAT_MIN:FLAT_MAJ).has(mod(pc));}
const noteName=(pc,flat)=>(flat?FL:SH)[mod(pc)];
/* song.k = tom das formas escritas; song.capo = casa do capotraste da cifra original. O tom que soa é k + capo. */
function keyName(song,semi){const k=keyInfo(song.k);if(!k)return song.k||'?';const p=k.pc+(song.capo||0)+semi;return noteName(p,useFlats(p,k.minor))+(k.minor?'m':'');}
const CH_PARTS=/^(\(?)([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?(\)?)$/;
function trChord(sym,semi,flat){const m=CH_PARTS.exec(sym);if(!m)return sym;const[,o,r,suf,bass,c]=m;return o+noteName(PC[r]+semi,flat)+suf+(bass?'/'+noteName(PC[bass]+semi,flat):'')+c;}
function intlSuf(s){
  if(!s)return s;let x=s;
  x=x.replace(/7M|7\+/g,'maj7').replace(/[º°]/g,'dim').replace(/ø/g,'m7b5');
  x=x.replace(/^m7\(b5\)$/,'m7b5').replace(/^(m?)7\(9\)$/,'$19').replace(/^(m?)\(9\)$/,'$1add9');
  x=x.replace(/^(m?)9$/,'$1add9').replace(/^4$/,'sus4').replace(/^7\(?4\)?$/,'7sus4');
  return x.replace(/\(([^)]*)\)/g,'$1');
}
function intl(sym){const m=CH_PARTS.exec(sym);if(!m)return sym;const[,o,r,suf,bass,c]=m;return o+r+intlSuf(suf)+(bass?'/'+bass:'')+c;}
function chordFn(song,semi,capo){
  const k=keyInfo(song.k)||{pc:0,minor:false};const shift=semi-capo+(song.capo||0);const flat=useFlats(k.pc+shift,k.minor);
  const respell=shift!==0||prefs.acc!=='auto';
  return s=>{let x=respell?trChord(s,shift,flat):s;if(prefs.notation==='int')x=intl(x);return x;};
}
/* capo inteligente: soma a dificuldade das formas em cada casa */
const EASY={maj:new Set([0,2,4,7,9]),min:new Set([9,4,2]),dom:new Set([4,9,2,7,0,11])};
function shapeCost(sym,shift){
  const m=CH_PARTS.exec(sym);if(!m)return 0;const pc=mod(PC[m[2]]+shift);const suf=m[3];
  const minor=/^m(?!aj)/.test(suf), dom=/^7(?!M|\+)/.test(suf);
  const set=minor?EASY.min:dom?EASY.dom:EASY.maj;
  if(set.has(pc))return 0;if((!minor&&pc===5)||(minor&&pc===11))return 2;return 3;
}
function songChords(song){const out=[];for(const l of (song.raw||[]).concat(song.intro?[song.intro]:[]))if(isChordLine(l))for(const t of l.trim().split(/\s+/))if(CHORD_RE.test(t))out.push(t);return out;}
function suggestCapo(song,semi){
  const ch=songChords(song);if(!ch.length)return null;
  const c0=song.capo||0;const score=c=>{let cost=0;for(const s of ch)cost+=shapeCost(s,semi-c+c0);return cost/ch.length+c*.1};
  const base=score(0);let best={capo:0,cost:base};
  for(let c=1;c<=5;c++){const v=score(c);if(v<best.cost-1e-9)best={capo:c,cost:v}}
  return best.capo&&base-best.cost<.3?{capo:0,cost:base}:best;
}

/* ====================== capotraste escrito na cifra ====================== */
/* "Capo na 2ª casa", "Capotraste: 3", "capo 5ª casa – Tom C", "(capo 2)" */
const CAPO_RE=/\bcapo(?:traste)?\b\s*(?:na|no|em|:|-|–)?\s*(\d{1,2})\s*(?:ª|a|º|°)?\s*(?:casa|traste)?|\b(\d{1,2})\s*(?:ª|a|º|°)\s*casa\b/i;
function capoIn(text){const m=CAPO_RE.exec(String(text||''));if(!m)return 0;const n=+(m[1]||m[2]);return n>=1&&n<=11&&/capo/i.test(text)?n:0}
function firstShape(raw,intro){for(const l of [intro||''].concat(raw||[]))if(l&&isChordLine(l)){const t=l.trim().split(/\s+/).find(x=>CHORD_RE.test(x));const m=t&&/^\(?([A-G][#b]?)(m(?!aj))?/.exec(t);if(m)return{pc:PC[m[1]],minor:!!m[2]}}return null}
/* acha o capotraste na observação ou nas primeiras linhas e decide o tom das formas escritas.
   Regra: se o tom declarado bate com os acordes, ele é o das formas; se bate com acordes + capo, ele é o que soa. */
function applyCapo(x,declaredCapo,forma){
  let capo=+declaredCapo||0;const raw=(x.raw||[]).slice();
  if(!capo&&capoIn(x.note)){capo=capoIn(x.note);x.note=String(x.note).replace(/[^;]*capo[^;]*;?\s*/i,'').trim().replace(/;$/,'')}
  if(!capo)for(let i=0;i<Math.min(raw.length,14);i++){const l=raw[i];if(l&&l.trim().length<70&&!isChordLine(l)&&capoIn(l)){capo=capoIn(l);raw.splice(i,1);if(i<raw.length&&!raw[i].trim()&&(i===0||!raw[i-1].trim()))raw.splice(i,1);break}}
  x.raw=raw;x.capo=capo;
  if(!capo)return x;
  if(forma){x.k=forma;return x}
  const d=keyInfo(x.k),g=firstShape(raw,x.intro);
  const nm=(pc,minor)=>noteName(pc,useFlats(pc,minor))+(minor?'m':'');
  if(!d){if(g)x.k=nm(g.pc,g.minor);return x}
  if(g&&g.pc===d.pc)return x;
  x.k=g&&mod(d.pc-capo)===g.pc?nm(g.pc,g.minor):nm(d.pc-capo,d.minor);
  return x;
}
/* ---- capotraste com o TOM como referência obrigatória ----
   O tom é como a música soa. Com capo na casa N, as formas (acordes escritos) ficam N semitons abaixo:
   capo 5 + tom C = formas de G (G na 5ª casa soa C). Trocar o tom move as formas; trocar o capo também move as formas,
   e a música continua soando no tom escolhido. */
const keyStr=(pc,minor)=>noteName(pc,useFlats(pc,minor))+(minor?'m':'');
function formaDe(tom,capo){const t=keyInfo(tom);return t?keyStr(t.pc-(+capo||0),t.minor):''}
/* transpõe uma linha de acordes mantendo cada acorde na coluna em que estava (e a letra alinhada embaixo) */
function trLine(line,semi,flat){
  if(!semi||!line)return line;
  if(!isChordLine(line))return line; /* letra ("Em Ti", "E o Espírito") nunca é transposta */
  let out='';const re=/\S+/g;let m;
  while((m=re.exec(line))){const t=CHORD_RE.test(m[0])?trChord(m[0],semi,flat):m[0];let col=m.index;if(out.length&&col<=out.length)col=out.length+1;out+=' '.repeat(Math.max(0,col-out.length))+t}
  return out;
}
/* em que tom as formas da cifra estão escritas: pelo 1º acorde, comparando com as formas esperadas e com o tom */
function writtenKey(raw,intro,tom,capo,fallback){
  const t=keyInfo(tom);if(!t)return fallback||'';const sh=mod(t.pc-(+capo||0));const g=firstShape(raw,intro);
  if(g&&g.pc===sh)return keyStr(sh,t.minor);if(g&&g.pc===t.pc)return keyStr(t.pc,t.minor);return fallback||keyStr(sh,t.minor);
}
/* grava tom + capo: calcula as formas e transpõe a cifra escrita em `wk` para elas */
function retune(x,tom,capo,wk){
  capo=+capo||0;const t=keyInfo(tom);if(!t){x.k=tom||'';x.capo=capo;return x}
  const sh=mod(t.pc-capo),w=keyInfo(wk)||{pc:sh},d=mod(sh-w.pc),semi=d>6?d-12:d,flat=useFlats(sh,t.minor);
  if(semi){x.raw=(x.raw||[]).map(l=>trLine(l,semi,flat));x.intro=String(x.intro||'').replace(/\S+/g,t=>CHORD_RE.test(t)?trChord(t,semi,flat):t)}
  x.k=keyStr(sh,t.minor);x.capo=capo;return x;
}
function formaHint(tom,capo){capo=+capo||0;const f=formaDe(tom,capo);if(!f)return'Escolha o tom em que a música soa.';return capo?'Capo na '+capo+'ª casa: formas de <b>'+esc(f)+'</b>, soando em '+esc(tom.trim())+'.':'Sem capo: acordes no tom real.'}
const soundsIn=(k,capo)=>{const i=keyInfo(k);return i?noteName(i.pc+(+capo||0),useFlats(i.pc+(+capo||0),i.minor))+(i.minor?'m':''):''};

/* ====================== cifra: texto -> estrutura ====================== */
const SEC_RE=/^\s*\[?\s*(refr[aã]o|ponte|pr[eé][- ]?refr[aã]o|intro|final|fim|solo|coro|estrofe|verso|interl[uú]dio|parte\s*\d+)\b[^a-zà-ú]*\]?\s*:?\s*$/i;
function tokCols(line){const out=[];const re=/\S+/g;let m;while((m=re.exec(line)))out.push({c:m.index,s:m[0],chord:CHORD_RE.test(m[0])});return out;}
function parseSong(raw){
  const blocks=[];let cur=[];const push=()=>{if(cur.length){blocks.push(cur);cur=[]}};
  const clean=l=>String(l??'').replace(/\t/g,'        ').replace(/\s+$/,'');
  for(let i=0;i<raw.length;i++){
    const line=clean(raw[i]);
    if(!line.trim()){push();continue}
    if(isChordLine(line)){
      const nx=i+1<raw.length?clean(raw[i+1]):'';
      if(nx.trim()&&!isChordLine(nx)&&!SEC_RE.test(nx)){cur.push({k:'p',ly:nx,ch:tokCols(line)});i++}
      else cur.push({k:'c',ch:tokCols(line)});
    }else if(SEC_RE.test(line))cur.push({k:'s',t:line.trim().replace(/^\[|\]$/g,'')});
    else cur.push({k:'l',t:line});
  }
  push();return blocks;
}
function blockLabel(b){for(const it of b){if(it.k==='p')return it.ly.trim();if(it.k==='l')return it.t.trim()}return ''}
/* etapa 1 do Fit-to-Page: repetições viram marcador */
function collapse(blocks,expand){
  const out=[],seen=new Map();
  for(const b of blocks){
    const sig=JSON.stringify(b.filter(x=>x.k!=='s'));const last=out[out.length-1];
    if(!expand&&last&&last.sig===sig){last.times++;continue}
    if(!expand&&seen.has(sig)&&b.some(x=>x.k==='p'||x.k==='l')){out.push({ref:true,sig,times:1,label:seen.get(sig).label,secs:b.filter(x=>x.k==='s')});continue}
    const e={b,sig,times:1,label:blockLabel(b)};out.push(e);if(!seen.has(sig))seen.set(sig,e);
  }
  return out;
}

/* ====================== cifra: estrutura -> HTML ====================== */
function segHTML(tok,text,tf,cont){
  const c=tok?(tok.chord?esc(tf(tok.s)):esc(tok.s)):'';
  return '<span class="seg'+(cont?' cont':'')+'"><span class="ch'+(tok&&!tok.chord?' mk':'')+'">'+(c||'')+'</span><span class="ly">'+(text?esc(text):' ')+'</span></span>';
}
const wrapParts=t=>t?(t.match(/\s*\S+\s*|\s+/g)||[t]):[''];
const isL=c=>!!c&&/[\p{L}\p{N}]/u.test(c);
function pairHTML(it,tf){
  const ly=it.ly;const ch=it.ch.map(t=>Object.assign({},t)).sort((a,b)=>a.c-b.c);
  /* acorde digitado 1 letra depois do início da palavra: encaixa no início */
  ch.forEach((t,i)=>{const c=t.c;if(t.chord&&c>0&&c<ly.length&&isL(ly[c-1])&&isL(ly[c])&&(c===1||ly[c-2]===' ')&&!(i>0&&ch[i-1].c>=c-1))t.c=c-1});
  const segs=[];
  if(ch[0].c>0)for(const p of wrapParts(ly.slice(0,ch[0].c)))segs.push({tok:null,t:p});
  for(let i=0;i<ch.length;i++){
    const a=ch[i].c,b=i+1<ch.length?ch[i+1].c:Infinity;
    let t=a<ly.length?ly.slice(a,Math.min(b,ly.length)):'';
    if(!t&&i+1<ch.length)t=' ';
    const parts=wrapParts(t);segs.push({tok:ch[i],t:parts[0]});for(const p of parts.slice(1))segs.push({tok:null,t:p});
  }
  let h='<div class="ln">',grp='';
  segs.forEach((sg,i)=>{
    const nx=segs[i+1];const cont=!!(nx&&sg.t&&!/\s$/.test(sg.t)&&isL(sg.t.slice(-1))&&isL((nx.t||'')[0]));
    grp+=segHTML(sg.tok,sg.t,tf,cont);
    if(!cont){h+='<span class="w">'+grp+'</span>';grp=''}
  });
  if(grp)h+='<span class="w">'+grp+'</span>';
  return h+'</div>';
}
function markGaps(root){const ss=[...root.querySelectorAll('.seg.cont')];ss.forEach(s=>s.classList.remove('gap'));const g=ss.filter(s=>s.firstChild.offsetWidth>s.lastChild.offsetWidth+2);g.forEach(s=>s.classList.add('gap'))}
function chordsHTML(toks,tf,cls='only'){
  let h='<div class="ln '+cls+'">',end=0;
  for(const t of toks){const gap=Math.max(t===toks[0]?t.c:1,t.c-end);const txt=t.chord?tf(t.s):t.s;h+='<span class="ch'+(t.chord?'':' mk')+'" style="margin-left:'+(gap*.55).toFixed(2)+'em">'+esc(txt)+'</span>';end=t.c+t.s.length}
  return h+'</div>';
}
function songHTML(song,semi,capo){
  const tf=chordFn(song,semi,capo);let h='';
  if(song.intro){const toks=tokCols(song.intro).map(t=>Object.assign(t,{c:0}));h+='<div class="blk"><div class="ln intro only"><span class="lbl">Intro</span>'+toks.map(t=>'<span class="ch'+(t.chord?'':' mk')+'">'+esc(t.chord?tf(t.s):t.s)+'</span>').join(' ')+'</div></div>'}
  for(const e of collapse(parseSong(song.raw||[]),prefs.expand)){
    if(e.ref){h+='<div class="blk"><div class="ref">↻ '+(e.secs.length?esc(e.secs[0].t)+': ':'')+'“'+esc(e.label.slice(0,48))+(e.label.length>48?'…':'')+'”'+(e.times>1?' <b>×'+e.times+'</b>':'')+'</div></div>';continue}
    h+='<div class="blk'+(e.times>1?' rep':'')+'">'+(e.times>1?'<div class="times">×'+e.times+'</div>':'');
    for(const it of e.b){
      if(it.k==='p')h+=pairHTML(it,tf);
      else if(it.k==='c')h+=chordsHTML(it.ch,tf);
      else if(it.k==='s')h+='<div class="sec">'+esc(it.t)+'</div>';
      else h+='<div class="ln lyr"><span class="ly">'+esc(it.t)+'</span></div>';
    }
    h+='</div>';
  }
  if(!song.raw||!song.raw.length)h+='<p class="empty">Esta música está sem letra no caderno original. Toque em Editar para colar a cifra.</p>';
  return h;
}

/* ====================== motor Fit-to-Page ======================
   1) repetições já colapsadas  2) colunas  3) fonte até o mínimo
   4) páginas "1/2" (ou rolagem no celular) */
const GAP=32;
function lineEm(sheet){
  const pr=sheet.cloneNode(true);pr.className='sheet probe';pr.removeAttribute('id');
  pr.style.cssText='position:absolute;visibility:hidden;left:-99999px;top:0;width:auto;height:auto;column-count:1;font-size:100px';
  document.body.appendChild(pr);const ws=[...pr.querySelectorAll('.ln')].map(l=>l.offsetWidth/100).sort((a,b)=>a-b);pr.remove();
  return ws.length?ws[Math.floor(.95*(ws.length-1))]:1;
}
function fitSheet(sheet,box,o){
  sheet.classList.remove('scroll');
  sheet.style.width=box.w+'px';sheet.style.height=box.h+'px';
  const fits=(n,f)=>{sheet.style.columnCount=n;sheet.style.fontSize=f+'px';return sheet.scrollWidth<=sheet.clientWidth+2};
  const em=lineEm(sheet);
  const search=(cap)=>{
    let best=null;
    for(let n=1;n<=o.maxCols;n++){
      const colW=(box.w-(n-1)*GAP)/n;const hiCap=cap?Math.min(o.maxFont,colW/em):o.maxFont;
      if(hiCap<o.minFont||!fits(n,o.minFont))continue;
      let lo=o.minFont,hi=hiCap;
      if(fits(n,hi))lo=hi;else while(hi-lo>.5){const mid=(lo+hi)/2;if(fits(n,mid))lo=mid;else hi=mid}
      if(!best||lo>best.font+1)best={mode:'fit',cols:n,font:lo,pages:1};
    }
    return best;
  };
  const best=search(true)||search(false);
  if(best){fits(best.cols,best.font);markGaps(sheet);return best}
  if(o.allowScroll){sheet.classList.add('scroll');sheet.style.fontSize=o.scrollFont+'px';markGaps(sheet);return{mode:'scroll',cols:1,font:o.scrollFont,pages:1}}
  fits(o.maxCols,o.minFont);markGaps(sheet);
  const pw=sheet.clientWidth+GAP;
  return{mode:'pages',cols:o.maxCols,font:o.minFont,pages:Math.max(1,Math.round((sheet.scrollWidth+GAP)/pw))};
}
/* zoom manual: tamanho fixo de letra; usa quantas colunas couberem sem quebrar as linhas */
let zoomStep=store.get('zoomStep',0);
const zoomFactor=z=>Math.pow(1.12,z);
function setZoom(z){zoomStep=Math.max(-6,Math.min(8,z));store.set('zoomStep',zoomStep)}
const zoomLabel=()=>zoomStep===0?'Auto':Math.round(zoomFactor(zoomStep)*100)+'%';
function fixedSheet(sheet,box,f,o){
  sheet.classList.remove('scroll');sheet.style.width=box.w+'px';sheet.style.height=box.h+'px';sheet.style.fontSize=f+'px';
  const em=lineEm(sheet);
  const n=Math.max(1,Math.min(o.maxCols,Math.floor((box.w+GAP)/(em*f+GAP))));
  sheet.style.columnCount=n;
  if(sheet.scrollWidth<=sheet.clientWidth+2){markGaps(sheet);return{mode:'fit',cols:n,font:f,pages:1}}
  if(o.allowScroll){sheet.classList.add('scroll');markGaps(sheet);return{mode:'scroll',cols:1,font:f,pages:1}}
  markGaps(sheet);const pw=sheet.clientWidth+GAP;
  return{mode:'pages',cols:n,font:f,pages:Math.max(1,Math.round((sheet.scrollWidth+GAP)/pw))};
}
/* segurança: se alguma linha ficou fora da área visível (ex.: tela girou no meio do cálculo),
   no celular passa para uma coluna com rolagem */
function guardFit(sheet,box,res,o){
  if(res.mode==='scroll'||!o.allowScroll)return res;
  const sr=sheet.getBoundingClientRect();let bad=sheet.scrollWidth>sheet.clientWidth+2;
  if(!bad&&res.pages<=1)for(const ln of sheet.querySelectorAll('.ln,.ref,.sec')){const r=ln.getBoundingClientRect();if(r.width&&(r.right>sr.left+box.w+2||r.left<sr.left-2||r.bottom>sr.top+box.h+2)){bad=true;break}}
  if(!bad)return res;
  sheet.classList.add('scroll');const f=res.font||o.scrollFont;sheet.style.fontSize=Math.max(12,Math.min(f,o.scrollFont))+'px';markGaps(sheet);
  return{mode:'scroll',cols:1,font:f,pages:1};
}
/* redesenha quando a área de leitura muda de tamanho (girar o celular, barra do navegador, teclado) */
function watchSize(el,fn){
  let t;const later=()=>{clearTimeout(t);t=setTimeout(fn,90)};
  /* a fonte do app chega depois do primeiro desenho (sobretudo no iPhone): quando ela troca, recalcula */
  const fonts=document.fonts,onFont=()=>later();
  if(fonts&&fonts.addEventListener)fonts.addEventListener('loadingdone',onFont);
  if(fonts&&fonts.ready)fonts.ready.then(onFont);
  if(!('ResizeObserver' in window))return()=>{clearTimeout(t);fonts&&fonts.removeEventListener&&fonts.removeEventListener('loadingdone',onFont)};
  let w=el.offsetWidth,h=el.offsetHeight;
  const ro=new ResizeObserver(()=>{const nw=el.offsetWidth,nh=el.offsetHeight;if(Math.abs(nw-w)<2&&Math.abs(nh-h)<2)return;w=nw;h=nh;later()});
  ro.observe(el,{box:'border-box'});
  /* cabeçalho que muda de altura (título que quebra em duas linhas) também muda o espaço da cifra */
  const hd=el.querySelector('header');let hh=hd?hd.offsetHeight:0;
  const rh=hd?new ResizeObserver(()=>{if(hd.classList.contains('hid'))return;const n=hd.offsetHeight;if(Math.abs(n-hh)<2)return;hh=n;later()}):null;
  rh&&rh.observe(hd);
  return()=>{ro.disconnect();rh&&rh.disconnect();clearTimeout(t);fonts&&fonts.removeEventListener&&fonts.removeEventListener('loadingdone',onFont)};
}
/* ajuste automático e, se houver zoom, tamanho fixo a partir do tamanho ajustado */
function layoutSheet(sheet,box,o){
  const r=fitSheet(sheet,box,o);
  const res=zoomStep?fixedSheet(sheet,box,Math.max(9,Math.min(72,r.font*zoomFactor(zoomStep))),o):r;
  /* celular: nunca colunas. A cifra corre de cima para baixo, sem altura fixa, então nada pode
     "transbordar" para uma coluna escondida à direita, mesmo se a fonte ou o cabeçalho mudarem depois. */
  if(o.phone){sheet.classList.add('scroll');sheet.style.columnCount=1;markGaps(sheet);return{mode:'scroll',cols:1,font:res.font,pages:1}}
  return guardFit(sheet,box,res,o);
}
/* celular: pelo navegador (Android Mobile, iPhone) ou pela tela física pequena com toque.
   Vale mesmo no "modo computador" do navegador, que finge uma tela larga. */
function isPhone(w,h){
  const ua=navigator.userAgent||'';
  if(/iPhone|iPod|Android.+Mobile|Windows Phone|Mobile.+Firefox|Opera Mini/i.test(ua))return true;
  const coarse=!!(window.matchMedia&&matchMedia('(pointer:coarse)').matches);
  const sw=Math.min(screen.width||w,screen.height||h);
  return Math.min(w,h)<520||(coarse&&sw<600);
}
/* regra da tela: no celular sempre uma coluna; nas outras telas só usa colunas quando a música inteira cabe nelas.
   Se não couber, uma coluna com rolagem para baixo. Nunca joga parte da cifra para fora da tela. */
function screenOpts(w,h){
  const phone=isPhone(w,h);
  const maxCols=phone||w<560?1:w<980?2:3;
  const minFont=(w>=980&&!phone?15:16)*prefs.zoom;
  return{maxCols,minFont,maxFont:Math.max(minFont,(phone?26:32)*prefs.zoom),allowScroll:true,scrollFont:(phone?19:22)*prefs.zoom,phone};
}

function keyChoices(song){const k=keyInfo(song.k);if(!k)return[];const out=[];for(let s=-5;s<=6;s++)out.push({semi:s,name:keyName(song,s)});return out}
function pickKey(song,st,done){
  const ch=keyChoices(song);if(!ch.length){toast('Tom original não reconhecido');return}
  const cx=st.ctx;
  if(cx&&!cx.keys){openModal('<h3>Tom travado</h3><p>Neste repertório, <b>'+esc(song.t)+'</b> é tocada em <b>'+esc(keyName(song,st.semi))+'</b>. Só quem criou o repertório pode mudar o tom.</p><p class="hint">Para tocar com outras formas sem mudar o som, use o capo: ele vale só neste aparelho.</p><div class="btns"><button class="btn gold" id="kok">Entendi</button></div>',m=>{$('#kok',m).onclick=closeModal});return}
  openModal('<h3>'+(cx?'Tom deste repertório':'Escolher tom')+'</h3>'+(cx?'<p class="hint">Fica salvo no repertório “'+esc(cx.name)+'” para todos que o recebem. A música da biblioteca continua em '+esc(keyName(song,0))+'.</p>':'<p class="hint">Só para esta visita: a música da biblioteca continua no tom dela.</p>')+'<p class="hint">Tom do acervo: '+esc(keyName(song,0))+(song.capo?' (capo na '+song.capo+'ª casa, formas de '+esc(song.k)+')':'')+'</p>'+ch.map(c=>'<button class="opt'+(c.semi===st.semi?' on':'')+'" data-s="'+c.semi+'"><span>'+esc(c.name)+'</span><small>'+(c.semi===0?'tom do acervo':(c.semi>0?'+':'')+c.semi+' semitom'+(Math.abs(c.semi)>1?'s':''))+(st.capo?', formas de '+esc(keyName(song,c.semi-st.capo))+' (capo '+st.capo+')':'')+'</small></button>').join(''),
    m=>$$('.opt',m).forEach(b=>b.onclick=()=>{st.semi=+b.dataset.s;closeModal();done()}));
}
function pickCapo(song,st,done){
  const sug=suggestCapo(song,st.semi);
  let h='<h3>Capotraste</h3>';
  h+='<p class="hint">A música continua soando em <b>'+esc(keyName(song,st.semi))+'</b>: cada casa de capo abaixa as formas em meio tom.</p>';
  if(sug)h+='<p class="hint">Sugestão para o tom '+esc(keyName(song,st.semi))+': <b style="color:var(--ouro)">capo '+sug.capo+'</b>, formas de '+esc(keyName(song,st.semi-sug.capo))+'.</p>';
  if(song.capo)h+='<p class="hint">A cifra original usa <b>capo na '+song.capo+'ª casa</b> (formas de '+esc(song.k)+').</p>';
  const cx=st.ctx;let scope=cx?(cx.keys&&!cx.mine?'rep':'eu'):'';
  if(cx){
    if(cx.keys)h+='<div class="chips segs" role="radiogroup" aria-label="Para quem vale o capo" style="margin:4px 0 10px"><button class="chip'+(scope==='rep'?' on':'')+'" data-sc="rep" role="radio" aria-checked="'+(scope==='rep')+'">Para todos do repertório</button><button class="chip'+(scope==='eu'?' on':'')+'" data-sc="eu" role="radio" aria-checked="'+(scope==='eu')+'">Só neste aparelho</button></div>';
    else h+='<p class="hint">O capo que você escolher vale <b>só neste aparelho</b>. O repertório usa '+(cx.repCapo?'capo '+cx.repCapo:'sem capo')+'.</p>';
    if(cx.mine)h+='<button class="opt" data-c="rep"><span>Usar o capo do repertório</span><small>'+(cx.repCapo?'capo '+cx.repCapo:'sem capo')+', formas de '+esc(keyName(song,st.semi-cx.repCapo))+'</small></button>';
  }
  for(let c=0;c<=9;c++)h+='<button class="opt'+(c===st.capo?' on':'')+'" data-c="'+c+'"><span>'+(c?'Capo '+c:'Sem capo')+'</span><small>formas de '+esc(keyName(song,st.semi-c))+(sug&&sug.capo===c?', sugerido':'')+'</small></button>';
  openModal(h,m=>{$$('[data-sc]',m).forEach(b=>b.onclick=()=>{scope=b.dataset.sc;$$('[data-sc]',m).forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-checked',x===b)})});
    $$('.opt',m).forEach(b=>b.onclick=()=>{if(b.dataset.c==='rep'){st.capo=cx.repCapo;st.scope='limpar'}else{st.capo=+b.dataset.c;st.scope=scope}closeModal();done()})});
}
/* modo noturno: automático (segue o aparelho), claro ou noturno */
function getTema(){const t=store.get('tema','auto');return t==='claro'||t==='escuro'?t:'auto'}
function temaEfetivo(){const t=getTema();return t==='auto'?(matchMedia('(prefers-color-scheme: dark)').matches?'escuro':'claro'):t}
function setTema(t){store.set('tema',t);applyTema()}
function applyTema(){
  const t=getTema(),r=document.documentElement;if(t==='auto')delete r.dataset.tema;else r.dataset.tema=t;
  const e=temaEfetivo(),c=e==='escuro'?'#06111E':'#F4F8FB';['tc1','tc2'].forEach(id=>{const m=document.getElementById(id);if(m){m.setAttribute('content',c);if(t!=='auto')m.removeAttribute('media')}});
  const b=document.getElementById('tema');if(b){b.textContent=e==='escuro'?'☀':'☾';b.setAttribute('aria-label',e==='escuro'?'Usar modo claro':'Usar modo noturno');b.title=b.getAttribute('aria-label')}
}
function pickDisplay(done){
  const seg=(k,opts)=>'<div class="seg2" data-k="'+k+'">'+opts.map(([v,l])=>'<button data-v="'+v+'" class="'+(String(prefs[k])===String(v)?'on':'')+'">'+l+'</button>').join('')+'</div>';
  openModal('<h3>Exibição</h3><div class="lbl2">Notação dos acordes</div>'+seg('notation',[['br','Brasileira (A7M, G9)'],['int','Internacional (Amaj7, Gadd9)']])+
    '<div class="lbl2">Acidentes</div>'+seg('acc',[['auto','Automático'],['sharp','Sustenidos ♯'],['flat','Bemóis ♭']])+
    '<div class="lbl2">Tamanho mínimo da letra</div>'+seg('zoom',[['0.9','Menor'],['1','Padrão'],['1.15','Maior'],['1.3','Muito maior']])+
    '<div class="lbl2">Repetições</div>'+seg('expand',[['false','Resumir (Fit-to-Page)'],['true','Mostrar tudo']])+
    '<div class="lbl2">Modo noturno</div><div class="seg2" data-k="tema">'+[['auto','Automático'],['claro','Claro'],['escuro','Noturno']].map(([v,l])=>'<button data-v="'+v+'" class="'+(getTema()===v?'on':'')+'">'+l+'</button>').join('')+'</div>',
    m=>$$('.seg2',m).forEach(g=>$$('button',g).forEach(b=>b.onclick=()=>{const k=g.dataset.k;let v=b.dataset.v;if(k==='tema'){setTema(v);$$('button',g).forEach(x=>x.classList.toggle('on',x===b));return}if(k==='zoom')v=+v;if(k==='expand')v=v==='true';prefs[k]=v;savePrefs();$$('button',g).forEach(x=>x.classList.toggle('on',x===b));done()})));
}

function chordproToRaw(text){
  const meta={},raw=[];
  for(const line of text.split(/\r?\n/)){
    const d=/^\s*\{\s*(\w+)\s*:?\s*(.*?)\s*\}\s*$/.exec(line);
    if(d){const k=d[1].toLowerCase(),v=d[2];if(k==='title'||k==='t')meta.t=v;else if(k==='artist'||k==='subtitle'||k==='st')meta.a=v;else if(k==='key')meta.k=v;else if(/^(soc|start_of_chorus)$/.test(k))raw.push('Refrão:');else if(/^(c|comment)$/.test(k))raw.push(v);continue}
    if(/\[[^\]]+\]/.test(line)){let ly='',cl='';const re=/\[([^\]]+)\]|([^\[]+)/g;let m;while((m=re.exec(line))){if(m[1]){const col=Math.max(ly.length,cl.length?cl.length+1:0);ly=ly.padEnd(col,' ');cl=cl.padEnd(col,' ')+m[1]}else ly+=m[2]}raw.push(cl,ly.trimEnd())}
    else raw.push(line.trimEnd());
  }
  return{meta,raw};
}
