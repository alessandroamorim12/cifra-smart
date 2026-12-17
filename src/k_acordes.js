/* ====================== desenho dos acordes (violão) ====================== */
/* cordas: E A D G B e (grave → aguda); -1 = não tocar, 0 = solta */
const OPEN_SHAPES={
  'C':[-1,3,2,0,1,0],'C7':[-1,3,2,3,1,0],'Cmaj7':[-1,3,2,0,0,0],'Cadd9':[-1,3,2,0,3,0],'C/E':[0,3,2,0,1,0],'C/G':[3,3,2,0,1,0],
  'D':[-1,-1,0,2,3,2],'Dm':[-1,-1,0,2,3,1],'D7':[-1,-1,0,2,1,2],'Dm7':[-1,-1,0,2,1,1],'Dmaj7':[-1,-1,0,2,2,2],'Dsus4':[-1,-1,0,2,3,3],'Dsus2':[-1,-1,0,2,3,0],'D/F#':[2,-1,0,2,3,2],'D/A':[-1,0,0,2,3,2],
  'E':[0,2,2,1,0,0],'Em':[0,2,2,0,0,0],'E7':[0,2,0,1,0,0],'Em7':[0,2,0,0,0,0],'Esus4':[0,2,2,2,0,0],'Emaj7':[0,2,1,1,0,0],'Em/D':[-1,-1,0,0,0,0],
  'F':[1,3,3,2,1,1],'Fmaj7':[-1,-1,3,2,1,0],'F/C':[-1,3,3,2,1,1],
  'G':[3,2,0,0,0,3],'G7':[3,2,0,0,0,1],'Gmaj7':[3,2,0,0,0,2],'G/B':[-1,2,0,0,0,3],'G/D':[-1,-1,0,0,0,3],'Gsus4':[3,3,0,0,1,3],'Gadd9':[3,0,0,2,0,3],
  'A':[-1,0,2,2,2,0],'Am':[-1,0,2,2,1,0],'A7':[-1,0,2,0,2,0],'Am7':[-1,0,2,0,1,0],'Amaj7':[-1,0,2,1,2,0],'Asus4':[-1,0,2,2,3,0],'Asus2':[-1,0,2,2,0,0],'A/C#':[-1,4,2,2,2,0],'Am/G':[3,0,2,2,1,0],'A/E':[0,0,2,2,2,0],
  'B7':[-1,2,1,2,0,2],'Bm':[-1,2,4,4,3,2],'Bm7':[-1,2,0,2,0,2]
};
/* formas móveis: E (fundamental na 6ª corda) e A (fundamental na 5ª) */
const MOVE={
  E:{M:[0,2,2,1,0,0],m:[0,2,2,0,0,0],'7':[0,2,0,1,0,0],m7:[0,2,0,0,0,0],maj7:[0,2,1,1,0,0],sus4:[0,2,2,2,0,0],'5':[0,2,2,-1,-1,-1],'6':[0,2,2,1,2,0]},
  A:{M:[-1,0,2,2,2,0],m:[-1,0,2,2,1,0],'7':[-1,0,2,0,2,0],m7:[-1,0,2,0,1,0],maj7:[-1,0,2,1,2,0],sus4:[-1,0,2,2,3,0],sus2:[-1,0,2,2,0,0],add9:[-1,0,2,2,0,0],dim:[-1,0,1,2,1,-1],m7b5:[-1,0,1,0,1,-1],'5':[-1,0,2,2,-1,-1],'6':[-1,0,2,2,2,2]}
};
const SHARPN=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
function chordQuality(suf){
  const s=String(suf||'').replace(/[()]/g,'');
  if(/^m7b5|ø/.test(s))return'm7b5';
  if(/^(dim|º|°)/.test(s))return'dim';
  if(/^m(?!aj)/.test(s)){if(/7/.test(s)&&!/7M|maj7/.test(s))return'm7';return'm'}
  if(/7M|maj7|7\+/.test(s))return'maj7';
  if(/^7?sus4|^4|^7\(?4/.test(s))return/7/.test(s)?'7':'sus4';
  if(/^(sus2|2)$/.test(s))return'sus2';
  if(/^(add9|9|2)/.test(s))return'add9';
  if(/^7/.test(s))return'7';
  if(/^5$/.test(s))return'5';
  if(/^6/.test(s))return'6';
  return'M';
}
function chordShape(sym){
  const m=/^\(?([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?\)?$/.exec(String(sym).trim());if(!m)return null;
  const pc=PC[m[1]];if(pc==null)return null;const q=chordQuality(m[2]);
  const root=SHARPN[pc],bass=m[3]?SHARPN[PC[m[3]]]:'';
  const qn={M:'',m:'m','7':'7',m7:'m7',maj7:'maj7',sus4:'sus4',sus2:'sus2',add9:'add9',dim:'dim',m7b5:'m7b5','5':'5','6':'6'}[q];
  if(bass&&OPEN_SHAPES[root+qn+'/'+bass])return{frets:OPEN_SHAPES[root+qn+'/'+bass],base:1};
  if(OPEN_SHAPES[root+qn])return{frets:OPEN_SHAPES[root+qn],base:1};
  if(!qn&&q!=='M'&&OPEN_SHAPES[root])return{frets:OPEN_SHAPES[root],base:1};
  const opts=[];
  for(const [str,open] of [['E',4],['A',9]]){const t=MOVE[str][q]||MOVE[str][q==='add9'||q==='sus2'?'M':q==='dim'||q==='m7b5'?'m':'M'];if(!t)continue;const f=mod(pc-open);opts.push({f,frets:t.map(x=>x<0?-1:x+f),barre:f>0?f:0})}
  if(!opts.length)return null;opts.sort((a,b)=>a.f-b.f);const o=opts[0];
  return{frets:o.frets,barre:o.barre};
}
function chordSVG(name,shape){
  const fr=shape.frets,played=fr.filter(x=>x>0);const max=played.length?Math.max(...played):0,min=played.length?Math.min(...played):0;
  const base=max<=4?1:min;const W=62,H=78,x0=10,y0=18,dx=8.4,dy=12,N=5;
  let g='<svg viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" role="img" aria-label="Acorde '+esc(name)+'">';
  for(let i=0;i<6;i++)g+='<line x1="'+(x0+i*dx)+'" y1="'+y0+'" x2="'+(x0+i*dx)+'" y2="'+(y0+dy*N)+'"/>';
  for(let j=0;j<=N;j++)g+='<line x1="'+x0+'" y1="'+(y0+j*dy)+'" x2="'+(x0+5*dx)+'" y2="'+(y0+j*dy)+'"'+(j===0&&base===1?' class="nut"':'')+'/>';
  if(base>1)g+='<text x="'+(x0+5*dx+3)+'" y="'+(y0+dy*.75)+'" class="bf">'+base+'</text>';
  if(shape.barre&&shape.barre>=base){const cols=fr.map((v,i)=>v===shape.barre?i:-1).filter(i=>i>=0);if(cols.length>1){const y=y0+(shape.barre-base+.5)*dy;g+='<rect x="'+(x0+cols[0]*dx-3)+'" y="'+(y-3.2)+'" width="'+((cols[cols.length-1]-cols[0])*dx+6)+'" height="6.4" rx="3.2"/>'}}
  fr.forEach((v,i)=>{const x=x0+i*dx;if(v<0)g+='<text x="'+x+'" y="'+(y0-5)+'" class="mx">×</text>';else if(v===0)g+='<circle cx="'+x+'" cy="'+(y0-7)+'" r="2.4" class="op"/>';else g+='<circle cx="'+x+'" cy="'+(y0+(v-base+.5)*dy)+'" r="3.3"/>'});
  return g+'</svg>';
}
/* tira de acordes da música, na ordem em que aparecem, já no tom e capo escolhidos */
function chordStrip(song,semi,capo){
  const tf=chordFn(song,semi,capo);const seen=new Set(),names=[];
  for(const c of songChords(song)){const n=tf(c);if(!seen.has(n)){seen.add(n);names.push(n)}}
  const cells=names.slice(0,24).map(n=>{const sh=chordShape(n);return sh?'<figure class="cd"><figcaption>'+esc(n)+'</figcaption>'+chordSVG(n,sh)+'</figure>':''}).filter(Boolean);
  return cells.length?'<div class="cdg" aria-label="Desenhos dos acordes">'+cells.join('')+'</div>':'';
}
let showDiagrams=store.get('diagramas',true);

/* ====================== vídeo / áudio da música (YouTube) ====================== */
let miniEl=null;
function closeMini(){if(miniEl){miniEl.remove();miniEl=null}}
function openMini(song){
  closeMini();
  miniEl=document.createElement('div');miniEl.className='mini';miniEl.setAttribute('role','region');miniEl.setAttribute('aria-label','Vídeo da música');
  miniEl.innerHTML='<div class="mini-hd"><b>'+esc(song.t)+'</b><button class="mini-b" data-m="min" aria-label="Minimizar vídeo">–</button><button class="mini-b" data-m="x" aria-label="Fechar vídeo">'+IC.close+'</button></div>'+
    '<div class="mini-v"><iframe src="https://www.youtube-nocookie.com/embed/'+encodeURIComponent(song.video)+'?autoplay=1&playsinline=1&rel=0&modestbranding=1" title="Vídeo: '+esc(song.t)+'" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>';
  document.body.appendChild(miniEl);
  $('[data-m=x]',miniEl).onclick=closeMini;
  $('[data-m=min]',miniEl).onclick=()=>{const m=miniEl.classList.toggle('small');$('[data-m=min]',miniEl).textContent=m?'▢':'–';$('[data-m=min]',miniEl).setAttribute('aria-label',m?'Mostrar vídeo':'Minimizar vídeo')};
}
async function songVideo(song,btn){
  if(song.video){if(miniEl)closeMini();else openMini(song);return}
  if(!logged()||!navigator.onLine){window.open('https://www.youtube.com/results?search_query='+encodeURIComponent(song.t+' '+(song.a||'')),'_blank','noopener');return}
  btn.disabled=true;btn.classList.add('busy');
  try{const r=await be.findVideo(song.id);const v=r&&r.itens&&r.itens[0]&&r.itens[0].video;
    if(v){song.video=v;mergeSongs([Object.assign({},song,{video:v})]);openMini(song);btn.classList.add('has')}
    else{toast('Não achei vídeo desta música. Você pode colar um link do YouTube em Editar música.')}}
  catch(e){toast(errMsg(e))}
  btn.disabled=false;btn.classList.remove('busy');
}

/* ====================== bolinha dourada da administração ====================== */
let adminCounts={sug:0,forum:0};
async function refreshAdminCounts(){
  if(!isAdmin()){paintAdminDot();return}
  try{adminCounts=await be.adminCounts()}catch(e){}
  paintAdminDot();
}
function adminPending(){return isAdmin()?SONGS.filter(pendingSong).length+adminCounts.sug+adminCounts.forum:0}
function paintAdminDot(){
  const n=adminPending(),b=$('#conta');if(!b)return;
  b.classList.toggle('dot',n>0);b.setAttribute('data-n',n>99?'99+':String(n));
  if(n>0)b.setAttribute('aria-label','Minha conta: '+n+' pendência'+(n>1?'s':'')+' na administração');else b.removeAttribute('data-n');
}
