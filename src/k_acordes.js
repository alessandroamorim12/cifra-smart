/* ====================== desenho dos acordes (violão) ======================
   A forma mostrada é a mais usada no violão: a aberta quando existe a usual; senão, a pestana mais baixa
   no braço (forma de E na 6ª corda ou de A na 5ª), como o F na 1ª casa, o Bb na 1ª, o B na 2ª e o C#m na 4ª.
   Acordes raros saem do banco aberto chords-db (MIT), escolhendo a forma mais tocável.
   Cordas: E A D G B e (grave → aguda); "x" = não tocar, 0 = solta. */
const OPEN_SHAPES={
  /* maiores, menores e com sétima */
  'C':'x32010','D':'xx0232','E':'022100','G':'320003','A':'x02220',
  'Dm':'xx0231|xxx231','Em':'022000','Am':'x02210',
  'C7':'x32310','D7':'xx0212','E7':'020100','G7':'320001','A7':'x02020','B7':'x21202',
  'Dm7':'xx0211','Em7':'022030','Am7':'x02010',
  'Cmaj7':'x32000','Dmaj7':'xx0222','Emaj7':'021100','Fmaj7':'xx3210','Gmaj7':'3x443x|1x342x','Amaj7':'x02120',
  /* 9 (como se escreve no Brasil: acorde com a nona), 2, 4 e 7(4) */
  'Cadd9':'x32030','Dadd9':'xx0230','Eadd9':'024100','Gadd9':'3x020x|2xx1xx','Aadd9':'x02200|xx12xx','Fadd9':'xx3213',
  'Csus2':'x30033','Dsus2':'xx0230','Esus2':'024400','Gsus2':'300033','Asus2':'x02200',
  'Csus4':'x33011','Dsus4':'xx0233','Esus4':'022200','Gsus4':'355533:3|123411','Asus4':'x02230',
  'C7sus4':'x33311','D7sus4':'xx0213','E7sus4':'020200','G7sus4':'330011','A7sus4':'x02030','B7sus4':'x22200',
  /* sextas, 7(9), m7(9), menor com nona */
  'C6':'x32210','D6':'xx0202','E6':'022120','G6':'320000','A6':'x02222','Am6':'x02212','Dm6':'xx0201','Em6':'022020',
  'E9':'020102','A9':'x02423','G9':'320201','D9':'xx0210','Em9':'022032','Am9':'x02013','Dm9':'xx0210',
  'Emadd9':'024000','Amadd9':'x02413','Dmadd9':'xx0230',
  'Edim7':'012020','Ddim7':'xx0101','Adim7':'x01212','Am7b5':'x0101x','Dm7b5':'xx0111','Em7b5':'012030',
  'E5':'022xxx','A5':'x022xx','D5':'xx023x','Caug':'x3211x','Eaug':'032110','Gaug':'32100x','Aaug':'x03221','Daug':'xx0332',
  /* com baixo trocado mais comuns */
  'C/E':'032010','C/G':'332010','C/B':'x22010','C/D':'xx0010','D/F#':'2x0232','D/A':'x00232','D/C':'x30232','D/E':'0x0232',
  'G/B':'x20033|x1xx23','G/D':'xx0003','G/F#':'2x0003','G/A':'5x543x|3x421x','G/E':'020003','A/C#':'x4222x','A/E':'002220','A/G':'3x2220',
  'A/B':'x22220','Am/G':'3x2210','Am/C':'x32210','Am/E':'002210','Am/F#':'2x2210','Em/D':'xx0000','Em/B':'x22000','Em/G':'322000',
  'Em/C#':'x42000','E/G#':'4x245x|2x134x','E/B':'x22100','E/D':'xx0100','F/A':'x03211','F/C':'x33211','F/G':'3x3211','Dm/F':'1x0231',
  'Dm/C':'x30231','Bm/A':'x00432','Bm/F#':'2x4432','F#m/E':'0x4222','C#m/B':'x2x654','Gadd9/B':'x20203','Cadd9/E':'032030',
  'Dadd9/F#':'2x0230','Aadd9/C#':'x42200','Eadd9/G#':'4x2100','Am7/G':'3x2010','D7/F#':'2x0212','G7/B':'x20001','C7/E':'032310',
  'Dsus4/F#':'2x0233','Asus4/C#':'x4223x','B/D#':'x6444x','G/F':'1x0003','D9/F#':'2x0230','E/F#':'2x2100','A/F#':'2x2220','C/A':'x02010','D/B':'x20232','Bm/G':'3x4432','E9/G#':'4x2102','A9/C#':'x4x220','C9/E':'032030','Em7/D':'xx0030','B7/D#':'x6x454','G#m/B':'x2x144|x2x134'
};
/* moldes móveis: deslocamento de cada corda em relação à casa da tônica (null = não tocar) */
const X=null;
const MOVE={
  E:{M:[0,2,2,1,0,0],m:[0,2,2,0,0,0],'7':[0,2,0,1,0,0],m7:[0,2,0,0,0,0],maj7:[0,X,1,1,0,X],sus4:[0,2,2,2,0,0],'7sus4':[0,2,0,2,0,0],
     '6':[0,2,2,1,2,0],m6:[0,2,2,0,2,0],dim7:[0,X,-1,0,-1,X],m7b5:[0,X,0,0,-1,X],'5':[0,2,2,X,X,X],aug:[0,X,2,1,1,X],
     '9':[0,X,0,1,0,2],m9:[0,X,0,0,0,2],sus2:[0,2,4,X,X,X],mmaj7:[0,2,1,0,0,0]},
  A:{M:[X,0,2,2,2,0],m:[X,0,2,2,1,0],'7':[X,0,2,0,2,0],m7:[X,0,2,0,1,0],maj7:[X,0,2,1,2,0],sus4:[X,0,2,2,3,0],sus2:[X,0,2,2,0,0],
     add9:[X,0,2,2,0,0],'7sus4':[X,0,2,0,3,0],'6':[X,0,2,2,2,2],m6:[X,0,2,-1,1,0],dim7:[X,0,1,-1,1,X],m7b5:[X,0,1,0,1,X],
     '9':[X,0,-1,0,0,X],m9:[X,0,-2,0,0,X],'69':[X,0,-1,-1,0,0],aug:[X,0,-1,-2,-2,X],'5':[X,0,2,2,X,X],madd9:[X,0,2,4,1,X],mmaj7:[X,0,2,1,1,0]},
  D:{add9:[X,X,0,-1,-2,0],sus2:[X,X,0,2,3,0]}
};
const CDB={"6":"x32210 x4332x xx0202 xx1313:1 022120 1x3231:1 2x4342:2 320000 4x354x x02222:2 x13333:3 x2110x","9":"8a878a:8 443444:4 554555:5 xx1021 020102 131213:1 242324:2 300001 464546:4 542000 x10111 x21222:2","11":"x32311:1 x43004 xx0012 x65644:4 000100 111211:1 212100 320011:1 444544:4 x00020 x11131:1 x21200","13":"x32355:5 x43302 xx0412 x65688:8 020120 131231:1 221300 302001 413112:1 544030 x10133:3 x21244:4","69":"x30055 x41321:1 x54200 xx1011 022122:2 100011 211122:1 300000 433344:3 x04422:2 x10011 x21122:1","7b9":"x32323:2 x43434:3 xx0542 xx1020 020101 131212:1 212020 320131:1 xx6575:5 x02323:2 x10101 x21212:1","mmaj7":"x3100x x4211x:1 x53220:2 xx1332 021000 132111:1 243222:2 310032 465444:4 x02110 x13221:1 x20302","m11":"x31331:1 x42422:2 xx0011:1 xx1122:1 000002 111113:1 202100 333335:3 424322:2 x00010 646544:4 x20220","maj9":"x30000 x41111:1 x52222:2 x63333:3 021102 102010 213121:1 300002 435343:3 x02424:2 633335:3 76867x:6","aug7":"x36354:3 x43201 xx0312 xx1423 030110 10122x xx4756 321001 4x4550 x03021 x14132:1 x21203","7b5":"x3435x:3 x43001 xx0112:1 xx1223 010130 101201 xx4556 3x342x 4x453x x01223 x1213x:1 x21201","madd9":"x31033 x4214x x53230 x6436x xx3113:1 xx3113:1 244224:2 310233:3 466446:4 x02410 64x56x 75067x","m9":"x31333:3 x42444:4 x53555:5 x64666:6 020002 131113:1 202120 300331 411102:1 x02413 64x564:4 x20222","aug":"x3211x:1 x44422:2 xx0332 x6544x:4 032110 xx3221 xx4332 32100x 43211x:1 x03221 x1433x x2100x","m6":"x31213:1 x42324:2 xx0201 x64546:4 022020 xx3534:3 2x1222:2 355353:3 466464:4 x02212 x13x23 799797:7","dim7":"x34242:2 x45353:3 xx0101 xx1212 012020 1x0101 234242:2 345353:3 4x3434:3 x01212 x12020 x23131:1","m7b5":"x3434x x4545x xx0111:1 xx1222:2 012333:3 xx3444:4 202210 3x332x 4x443x x0101x x1212x x2323x","sus2":"x30013 96689x:6 xx0230 111341:1 079977:7 133x13:1 2xx122 300033 466x46:4 x02200 63356x:3 224422:2","add9":"x32030 x43141:1 x54252:2 x65363:3 022102 xx3213 xx4324 300203 xx6546 x02420 x10311 x21x22"};
const CDB_ROOT=[0,1,2,3,4,5,6,7,8,9,10,11];
const SHARPN=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'],FLATN=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
const OPEN_PC=[4,9,2,7,11,4];
/* lê o sufixo do jeito que as cifras brasileiras escrevem: 9 = com nona, 7M/7+ = sétima maior, 4 = suspenso, º = diminuto */
function chordQuality(suf){
  let s=String(suf||'').replace(/[()\s,]/g,'');
  if(/^(ø|m7b5|m75-|m7-5|m5-7|m7\/5-|m7\/b5)/i.test(s))return'm7b5';
  if(/^(º|°|dim|o$|o7)/.test(s))return'dim7';
  const minor=/^m(?!aj)/.test(s);if(minor)s=s.slice(1);
  const maj7=/^(7M|7\+|M7|maj7|Maj7|7maj)/.test(s)||/7M|maj7/.test(s);
  const has=re=>re.test(s);
  if(minor){
    if(maj7||/^\+7|^7\+/.test(s))return'mmaj7';
    if(has(/7/)&&has(/11/))return'm11';
    if(has(/7/)&&has(/9/))return'm9';
    if(has(/^7/))return has(/4/)?'7sus4':'m7';
    if(has(/^6/))return'm6';
    if(has(/^(9|add9|2)/))return'madd9';
    if(has(/^4/))return'sus4';
    return'm';
  }
  if(maj7)return has(/9/)?'maj9':'maj7';
  if(has(/^(7|4\/7|47|sus4\/7|sus7)/)||(has(/7/)&&has(/^(4|sus)/))){
    if(has(/4|sus/))return'7sus4';
    if(has(/b9|9-/))return'7b9';if(has(/13/))return'13';if(has(/11/))return'11';if(has(/9/))return'9';
    if(has(/5\+|#5|aug/))return'aug7';if(has(/b5|5-/))return'7b5';
    return'7';
  }
  if(has(/^6/))return has(/9/)?'69':'6';
  if(has(/^(4|sus4|sus$)/))return'sus4';
  if(has(/^(2|sus2|sus9)/))return'sus2';
  if(has(/^(9|add9|add2)/))return'add9';
  if(has(/^11/))return'11';if(has(/^13/))return'13';
  if(has(/^(\+|aug|5\+)/))return'aug';
  if(has(/^5/))return has(/9/)?'sus2':'5';
  return'M';
}
const QN={M:'',m:'m'};
/* "4x245x|2x134x": casas de cada corda e, depois da barra, o dedo de cada uma (1 indicador … 4 mínimo) */
const parseShape=str=>{const [fb,dd]=String(str).split('|');const [f,b]=fb.split(':');const o={frets:[...f].map(c=>c==='x'?-1:parseInt(c,36)),barre:b?+b:0};if(dd)o.fingers=[...dd].map(c=>c==='x'?0:+c);return o};
function openLookup(root,q,bass){
  const qn=q==='M'?'':q==='m'?'m':q;const names=[SHARPN[root],FLATN[root]];const bn=bass==null?null:[SHARPN[bass],FLATN[bass]];
  for(const r of names){const base=r+qn;if(bn){for(const b of bn){if(OPEN_SHAPES[base+'/'+b])return parseShape(OPEN_SHAPES[base+'/'+b])}}else if(OPEN_SHAPES[base])return parseShape(OPEN_SHAPES[base])}
  return null;
}
function movable(root,q){
  const opts=[];
  for(const [str,si] of [['E',0],['A',1],['D',2]]){const t=MOVE[str][q];if(!t)continue;let r=mod(root-OPEN_PC[si]);
    const vals=t.filter(v=>v!=null);const lo=Math.min(...vals);if(r+lo<1&&r!==0)r+=12;if(r+lo<0)r+=12;
    const frets=t.map(v=>v==null?-1:v+r);const fr=frets.filter(v=>v>0);const span=fr.length?Math.max(...fr)-Math.min(...fr):0;
    if(r>12||span>4)continue;
    opts.push({frets,barre:r>0&&t.filter(v=>v===0).length>1?r:0,r,si});}
  if(!opts.length)return null;opts.sort((a,b)=>a.r-b.r||b.si-a.si);return opts[0];
}
function fromDB(root,q){const row=CDB[q];if(!row)return null;const c=row.split(' ')[root];return c?parseShape(c):null}
/* baixo trocado sem forma pronta: põe o baixo na 6ª ou 5ª corda, perto da forma, e abafa as cordas mais graves */
function withBass(sh,bass){
  const f=sh.frets.slice();const fr=f.filter(v=>v>0);const lo=fr.length?Math.min(...fr):0,hi=fr.length?Math.max(...fr):0;
  for(const si of [0,1]){
    for(let x=0;x<=Math.max(hi,4);x++){if(mod(OPEN_PC[si]+x)!==bass)continue;
      const nf=f.slice();nf[si]=x;for(let k=0;k<si;k++)nf[k]=-1;
      const all=nf.filter(v=>v>0);if(all.length&&Math.max(...all)-Math.min(...all)>3)continue;
      if(si===1&&nf[0]>=0)nf[0]=-1;
      return{frets:nf,barre:sh.barre&&nf.filter(v=>v===sh.barre).length>1?sh.barre:0};}
  }
  return sh;
}
/* notas que cada tipo de acorde aceita (intervalos a partir da tônica) e a terça que ele precisa ter */
const ALLOW={M:[0,4,7],m:[0,3,7],'7':[0,4,7,10],m7:[0,3,7,10],maj7:[0,4,7,11],sus4:[0,5,7],sus2:[0,2,7],add9:[0,2,4,7],'7sus4':[0,5,7,10,2],'6':[0,4,7,9],m6:[0,3,7,9],dim7:[0,3,6,9],m7b5:[0,3,6,10],'9':[0,4,7,10,2],m9:[0,3,7,10,2],'69':[0,4,7,9,2],aug:[0,4,8],'5':[0,7],madd9:[0,2,3,7,10],'11':[0,4,7,10,2,5],'13':[0,4,7,10,2,9],'7b9':[0,4,7,10,1],mmaj7:[0,3,7,11],m11:[0,3,7,10,2,5],maj9:[0,4,7,11,2],aug7:[0,4,8,10],'7b5':[0,4,6,10]};
const THIRD={M:4,m:3,'7':4,m7:3,maj7:4,'6':4,m6:3,dim7:3,m7b5:3,'9':4,m9:3,'69':4,aug:4,madd9:3,mmaj7:3,maj9:4,aug7:4,'7b5':4,'7b9':4,'13':4,m11:3};
const OPEN_MIDI=[40,45,50,55,59,64];
/* pestana: a menor casa repetida, com todas as cordas a partir dela tocadas e sem casa mais baixa */
function withBarre(sh){
  if(!sh)return sh;if(sh.barre)return sh;const f=sh.frets;const fr=f.filter(v=>v>0);if(!fr.length)return sh;const mn=Math.min(...fr);
  const idx=f.map((v,i)=>v===mn?i:-1).filter(i=>i>=0);
  /* pestana de verdade: 3 cordas ou mais na mesma casa, ou as duas mais agudas juntas (Dm7, F/A) */
  if(idx.length<2||(idx.length===2&&!(idx[0]===4&&idx[1]===5)))return sh;
  for(let i=idx[0];i<6;i++)if(f[i]<mn)return sh;
  return{frets:f,barre:mn,fingers:sh.fingers};
}
function fingers(sh){const f=sh.frets;const fr=f.filter(v=>v>0);return fr.length-(sh.barre?Math.max(0,f.filter(v=>v===sh.barre).length-1):0)}
/* confere o desenho: só notas do acorde, tônica e terça presentes, baixo certo, mão que alcança */
function shapeOk(sh,root,q,bass,curada){
  if(!sh)return false;const f=sh.frets;const pl=f.map((v,i)=>v<0?null:OPEN_MIDI[i]+v);const ps=pl.filter(v=>v!=null);if(ps.length<3)return false;
  const iv=ps.map(v=>mod(v-root));const allow=new Set(ALLOW[q]||[0,4,7]);if(bass!=null)allow.add(mod(bass-root));
  if(iv.some(v=>!allow.has(v)))return false;
  if(!iv.includes(0))return false;
  if(THIRD[q]!=null&&!iv.includes(THIRD[q]))return false;
  if(mod(Math.min(...ps))!==(bass!=null?bass:root))return false;
  const fr=f.filter(v=>v>0);if(fr.length&&Math.max(...fr)-Math.min(...fr)>3)return false;
  /* corda abafada no meio só nas formas consagradas da tabela (D/F# = 2x0232) */
  if(!curada){const first=f.findIndex(v=>v>=0);for(let i=first;i<6;i++)if(f[i]<0&&f.slice(i).some(v=>v>=0))return false}
  return fingers(withBarre(sh))<=4;
}
/* procura a digitação mais tocável nas primeiras casas quando não há forma pronta */
function searchShape(root,q,bass){
  const allow=new Set(ALLOW[q]||[0,4,7]);if(bass!=null)allow.add(mod(bass-root));let best=null,bs=-1e9;
  for(let p=0;p<=9;p++){
    const opts=OPEN_MIDI.map(o=>{const a=[-1];if(allow.has(mod(o-root)))a.push(0);for(let x=Math.max(1,p);x<=p+3;x++)if(allow.has(mod(o+x-root)))a.push(x);return a});
    const f=[0,0,0,0,0,0];
    const rec=i=>{if(i===6){const sh={frets:f.slice()};if(!shapeOk(sh,root,q,bass))return;const fr=f.filter(v=>v>0);
        const sc=f.filter(v=>v>=0).length*5+f.filter(v=>v===0).length*2-(fr.length?Math.min(...fr):0)*3-fingers(withBarre(sh))*2-(fr.length?Math.max(...fr)-Math.min(...fr):0);
        if(sc>bs){bs=sc;best=sh}return}
      for(const v of opts[i]){f[i]=v;rec(i+1)}};
    rec(0);
    if(best&&p>=2)break;
  }
  return best;
}
const shapeCache=new Map();
function chordShape(sym){
  if(shapeCache.has(sym))return shapeCache.get(sym);
  const m=/^\(?([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?\)?$/.exec(String(sym).trim());if(!m)return null;
  const root=PC[m[1]];if(root==null)return null;const q=chordQuality(m[2]);let bass=m[3]!=null?PC[m[3]]:null;if(bass===root)bass=null;
  let sh,cur=false;
  if(bass!=null){
    sh=openLookup(root,q,bass);cur=!!sh;
    if(!sh){const b=openLookup(root,q,null)||movable(root,q)||fromDB(root,q);sh=b?withBass(b,bass):null}
  }else{sh=openLookup(root,q,null);cur=!!sh;if(!sh)sh=movable(root,q)||fromDB(root,q)}
  if(!shapeOk(sh,root,q,bass,cur)){const s2=searchShape(root,q,bass);if(s2)sh=s2}
  sh=sh?withBarre(sh):null;shapeCache.set(sym,sh);return sh;
}
function chordSVG(name,shape){
  const fr=shape.frets,played=fr.filter(x=>x>0);const max=played.length?Math.max(...played):0,min=played.length?Math.min(...played):0;
  const base=max<=5?1:min;const W=62,H=78,x0=10,y0=18,dx=8.4,dy=12,N=5;
  let g='<svg viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" role="img" aria-label="Acorde '+esc(name)+'">';
  for(let i=0;i<6;i++)g+='<line x1="'+(x0+i*dx)+'" y1="'+y0+'" x2="'+(x0+i*dx)+'" y2="'+(y0+dy*N)+'"/>';
  for(let j=0;j<=N;j++)g+='<line x1="'+x0+'" y1="'+(y0+j*dy)+'" x2="'+(x0+5*dx)+'" y2="'+(y0+j*dy)+'"'+(j===0&&base===1?' class="nut"':'')+'/>';
  if(base>1)g+='<text x="'+(x0+5*dx+3)+'" y="'+(y0+dy*.75)+'" class="bf">'+base+'</text>';
  if(shape.barre&&shape.barre>=base){const cols=fr.map((v,i)=>v===shape.barre?i:-1).filter(i=>i>=0);if(cols.length>1){const y=y0+(shape.barre-base+.5)*dy;g+='<rect x="'+(x0+cols[0]*dx-3)+'" y="'+(y-3.2)+'" width="'+((cols[cols.length-1]-cols[0])*dx+6)+'" height="6.4" rx="3.2"/>'}}
  fr.forEach((v,i)=>{const x=x0+i*dx;if(v<0)g+='<text x="'+x+'" y="'+(y0-5)+'" class="mx">×</text>';else if(v===0)g+='<circle cx="'+x+'" cy="'+(y0-7)+'" r="2.4" class="op"/>';else if(shape.fingers&&shape.barre&&v===shape.barre&&fr.filter(w=>w===shape.barre).length>1){}else{const cy=y0+(v-base+.5)*dy,dn=shape.fingers&&shape.fingers[i];g+='<circle cx="'+x+'" cy="'+cy+'" r="'+(dn?4:3.3)+'"/>'+(dn?'<text x="'+x+'" y="'+(cy+2)+'" class="fn">'+dn+'</text>':'')}});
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
let adminCounts={sug:0,forum:0,don:0};
async function refreshAdminCounts(){
  if(!isAdmin()){paintAdminDot();return}
  try{adminCounts=await be.adminCounts()}catch(e){}
  paintAdminDot();
}
function adminPending(){return isAdmin()?SONGS.filter(pendingSong).length+adminCounts.sug+adminCounts.forum+(adminCounts.don||0):0}
function paintAdminDot(){
  const n=adminPending(),b=$('#conta');if(!b)return;
  b.classList.toggle('dot',n>0);b.setAttribute('data-n',n>99?'99+':String(n));
  if(n>0)b.setAttribute('aria-label','Minha conta: '+n+' pendência'+(n>1?'s':'')+' na administração');else b.removeAttribute('data-n');
}
