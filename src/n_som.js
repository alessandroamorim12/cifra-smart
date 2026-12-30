/* ====================== pad e metrônomo (som gerado no aparelho, sem arquivos de áudio) ======================
   Pad: vozes sintetizadas que "respiram" (deriva aleatória, várias vozes abertas no estéreo, camada de ar,
   saturação leve, chorus e reverb de sala). Segue o tom REAL da música (já com o capotraste).
   Metrônomo: cliques agendados à frente no relógio do áudio, para não escorregar. */
const SOM=(()=>{
const NC=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'],ND=['Dó','Dó#','Ré','Mi♭','Mi','Fá','Fá#','Sol','Lá♭','Lá','Si♭','Si'];
const mtof=m=>440*2**((m-69)/12),rootMidi=k=>k<=6?48+k:36+k; /* tônica entre Sol 2 e Fá# 3 */
const LITE=(navigator.deviceMemory&&navigator.deviceMemory<=2)||(navigator.hardwareConcurrency||8)<=2; /* aparelho fraco: menos vozes */

/* ---------- peças do som ---------- */
const track=(c,n)=>((c.__oscs||(c.__oscs=[])).push(n),n);
function osc(c,type,f,det,dest,gain){const o=c.createOscillator();o.type=type;o.frequency.value=f;o.detune.value=det;const g=c.createGain();g.gain.value=gain;o.connect(g);g.connect(dest);o.start();return track(c,o)}
function lfo(c,rate,depth){const o=c.createOscillator();o.frequency.value=rate;const g=c.createGain();g.gain.value=depth;o.connect(g);o.start();track(c,o);return g}
function lp(c,fr,q,dest){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=fr;f.Q.value=q;f.connect(dest);return{node:f,base:fr}}
function waveSoft(c,roll){const w=c.__ws||(c.__ws={});if(w[roll])return w[roll];const n=48,re=new Float32Array(n),im=new Float32Array(n);for(let h=1;h<n;h++)im[h]=(1/h)*Math.exp(-h/roll);return w[roll]=c.createPeriodicWave(re,im)}
function driftBuf(c){if(c.__drift)return c.__drift;const n=c.sampleRate*12,b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);let i=0,a=Math.random()*2-1;
  while(i<n){const len=Math.floor(c.sampleRate*(.4+Math.random()*1.1)),z=Math.random()*2-1;for(let j=0;j<len&&i<n;j++,i++){const t=j/len;d[i]=a+(z-a)*(1-Math.cos(Math.PI*t))/2}a=z}
  const x=c.sampleRate/2;for(let j=0;j<x;j++){const t=j/x;d[n-1-j]=d[n-1-j]*(1-t)+d[j]*t}return c.__drift=b}
function noiseBuf(c){if(c.__noise)return c.__noise;const n=c.sampleRate*4,b=c.createBuffer(2,n,c.sampleRate);for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);let p=0;for(let i=0;i<n;i++){p=.97*p+.03*(Math.random()*2-1);d[i]=p*4}}return c.__noise=b}
function loopSrc(c,buf,rate){const s=c.createBufferSource();s.buffer=buf;s.loop=true;s.playbackRate.value=rate||1;s.start(0,Math.random()*buf.duration);return track(c,s)}
function drift(c,depth,rate){const g=c.createGain();g.gain.value=depth;loopSrc(c,driftBuf(c),rate||(.6+Math.random()*.8)).connect(g);return g}
function uni(c,wave,f,n,spread,dr,pan,dest,gain,vib){if(LITE)n=Math.min(n,2);
  for(let i=0;i<n;i++){const o=c.createOscillator();if(typeof wave==='string')o.type=wave;else o.setPeriodicWave(wave);o.frequency.value=f;o.detune.value=n>1?(-spread+2*spread*i/(n-1)):0;drift(c,dr).connect(o.detune);
    if(vib){const v=c.createOscillator();v.frequency.value=vib[0]*(.9+Math.random()*.2);const vg=c.createGain();vg.gain.value=vib[1]*(.6+Math.random()*.8);v.connect(vg);vg.connect(o.detune);v.start();track(c,v)}
    const g=c.createGain();g.gain.value=gain/Math.sqrt(n);drift(c,gain/Math.sqrt(n)*.18).connect(g.gain);const p=c.createStereoPanner();p.pan.value=n>1?(-pan+2*pan*i/(n-1)):0;
    o.connect(g);g.connect(p);p.connect(dest);o.start(c.currentTime+Math.random()*.05);track(c,o)}}
function air(c,fr,q,gain,dest){const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=fr;f.Q.value=q;const g=c.createGain();g.gain.value=gain;drift(c,gain*.5,.5).connect(g.gain);loopSrc(c,noiseBuf(c)).connect(f);f.connect(g);g.connect(dest)}
/* reverb de sala: pré-atraso, reflexões iniciais e cauda que escurece */
function roomIR(c,sec){const sr=c.sampleRate,n=Math.floor(sr*sec),b=c.createBuffer(2,n,sr),pre=Math.floor(sr*.025);
  for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);let y=0;for(let i=pre;i<n;i++){const t=(i-pre)/(n-pre),a=.85-.8*Math.sqrt(t);y+=a*((Math.random()*2-1)-y);d[i]=y*Math.pow(1-t,2.2)*Math.min(1,(i-pre)/(sr*.03))*.9}
    [11,19,27,34,46,58,71].forEach((ms,k)=>{const i=pre+Math.floor(sr*ms/1000*(ch?1.07:1));if(i<n)d[i]+=(k%2?-1:1)*.5*Math.pow(.8,k)})}return b}
let SAT=null;function satCurve(){if(SAT)return SAT;const n=2048,k=1.8;SAT=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;SAT[i]=Math.tanh(k*x)/Math.tanh(k)}return SAT}

/* ---------- timbres (cada um monta as vozes em "o" e devolve os filtros que o Brilho controla) ---------- */
const TIM=[
 {id:'warm',nome:'Warm Analog',desc:'2 serras a +7 e −7 cents num filtro suave',wet:.28,dly:0,g:1.32,b(c,ns,o){const w=waveSoft(c,16),f=lp(c,1150,.5,o);drift(c,120,.25).connect(f.node.frequency);ns.forEach(m=>[-7,7].forEach((d,i)=>{const x=c.createOscillator();x.setPeriodicWave(w);x.frequency.value=mtof(m);x.detune.value=d;drift(c,3).connect(x.detune);const g=c.createGain();g.gain.value=.08;const p=c.createStereoPanner();p.pan.value=i?.5:-.5;x.connect(g);g.connect(p);p.connect(f.node);x.start();track(c,x)}));return[f]}},
 {id:'quente',nome:'Pad quente',desc:'Base cheia e calma',wet:.4,dly:0,g:1.5,b(c,ns,o){const w=waveSoft(c,14),f=lp(c,1050,.5,o);drift(c,160,.3).connect(f.node.frequency);ns.forEach(m=>uni(c,w,mtof(m),5,12,5,.75,f.node,.09));air(c,900,.8,.012,o);return[f]}},
 {id:'cordas',nome:'Cordas',desc:'Naipe de cordas com vibrato leve',wet:.36,dly:0,g:1.58,b(c,ns,o){const h=c.createBiquadFilter();h.type='highpass';h.frequency.value=160;const pk=c.createBiquadFilter();pk.type='peaking';pk.frequency.value=450;pk.gain.value=3;pk.Q.value=1;h.connect(pk);pk.connect(o);const f=lp(c,3000,.5,h);const w=waveSoft(c,18);ns.concat(ns.slice(1).map(m=>m+12)).forEach(m=>uni(c,w,mtof(m),3,9,6,.85,f.node,.06,[5.2,5]));air(c,3200,.7,.01,h);return[f]}},
 {id:'coral',nome:'Coral',desc:'Vozes em “aah”',wet:.52,dly:0,g:4.5,b(c,ns,o){const s=c.createGain();[[800,6,1],[1150,8,.55],[2900,10,.22]].forEach(([fr,q,gn])=>{const bp=c.createBiquadFilter();bp.type='bandpass';bp.frequency.value=fr;bp.Q.value=q;drift(c,fr*.05,.35).connect(bp.frequency);const g=c.createGain();g.gain.value=gn;s.connect(bp);bp.connect(g);g.connect(o)});const w=waveSoft(c,22);ns.forEach(m=>uni(c,w,mtof(m+12),4,10,8,.8,s,.11,[4.8,6]));air(c,1300,1,.018,o);return[]}},
 {id:'etereo',nome:'Etéreo',desc:'Agudo com eco longo, bom para oração',wet:.74,dly:.2,g:1.19,b(c,ns,o){const f=lp(c,2400,.5,o);lfo(c,.07,700).connect(f.node.frequency);ns.forEach(m=>{uni(c,'sine',mtof(m+12),3,6,4,.9,f.node,.1);uni(c,'triangle',mtof(m+24),2,5,4,.95,f.node,.025)});air(c,6500,.6,.006,o);return[f]}},
 {id:'shimmer',nome:'Shimmer',desc:'Uma oitava acima, reverb espacial e delay estéreo',wet:.84,dly:.38,g:1.4,b(c,ns,o){const f=lp(c,6500,.3,o);ns.forEach(m=>uni(c,'triangle',mtof(m+12),2,4,3,.9,f.node,.11));return[f]}},
 {id:'organica',nome:'Textura Orgânica',desc:'Filtro e volume em movimento lento',wet:.44,dly:.08,g:2,b(c,ns,o){const w=waveSoft(c,20);ns.forEach(m=>{const a=c.createGain();a.gain.value=.8;a.connect(o);lfo(c,.14+Math.random()*.12,.2).connect(a.gain);const f=lp(c,750,1.1,a);lfo(c,.08+Math.random()*.1,460).connect(f.node.frequency);uni(c,w,mtof(m),3,8,5,.7,f.node,.1)});air(c,800,.9,.012,o);return[]}},
 {id:'sub',nome:'Sub Bass',desc:'Seno uma oitava abaixo da tônica',wet:0,dly:0,g:.39,b(c,ns,o){osc(c,'sine',mtof(ns[0]-12),0,o,.5);osc(c,'sine',mtof(ns[0]),0,o,.06);return[]}}
];

/* ---------- motor (também roda em OfflineAudioContext nos testes) ---------- */
function Engine(c){
  const E={c,voices:[]};
  E.lim=c.createDynamicsCompressor();E.lim.threshold.value=-8;E.lim.knee.value=6;E.lim.ratio.value=8;E.lim.attack.value=.005;E.lim.release.value=.25;
  E.padVol=c.createGain();E.padPan=c.createStereoPanner();E.padVol.connect(E.lim);E.lim.connect(E.padPan);E.padPan.connect(c.destination);
  E.rev=c.createConvolver();E.rev.buffer=roomIR(c,5.5);const rg=c.createGain();rg.gain.value=.9;E.rev.connect(rg);rg.connect(E.padVol);
  E.cho=c.createGain();const chD=c.createGain();chD.gain.value=.75;E.cho.connect(chD);chD.connect(E.padVol);
  [[.013,.31,-.7],[.019,.43,.7]].forEach(([t,r,p])=>{const d=c.createDelay(.05);d.delayTime.value=t;const l=c.createOscillator();l.frequency.value=r;const lg=c.createGain();lg.gain.value=.0022;l.connect(lg);lg.connect(d.delayTime);l.start();const g=c.createGain();g.gain.value=.35;const pn=c.createStereoPanner();pn.pan.value=p;E.cho.connect(d);d.connect(g);g.connect(pn);pn.connect(E.padVol)});
  const echo=(t,p)=>{const d=c.createDelay(2);d.delayTime.value=t;const fb=c.createGain();fb.gain.value=.38;const pn=c.createStereoPanner();pn.pan.value=p;const lo=c.createBiquadFilter();lo.type='lowpass';lo.frequency.value=3500;d.connect(lo);lo.connect(fb);fb.connect(d);lo.connect(pn);pn.connect(E.padVol);return d};
  E.dly=c.createGain();E.dly.connect(echo(.375,-.8));E.dly.connect(echo(.5,.8));
  E.clkVol=c.createGain();E.clkPan=c.createStereoPanner();E.clkVol.connect(E.clkPan);E.clkPan.connect(c.destination);
  E.voice=(tim,key,terca,sub,bright,fade,t0)=>{
    t0=t0??c.currentTime;const T=TIM.find(x=>x.id===tim)||TIM[0],r=rootMidi(key);
    const ns=[r,r+7,r+12];if(terca==='maior')ns.push(r+16);if(terca==='menor')ns.push(r+15);
    const env=c.createGain();env.gain.value=0;const lvl=c.createGain();lvl.gain.value=T.g;
    const sh=c.createWaveShaper();sh.curve=satCurve();sh.oversample='2x';const pg=c.createGain();pg.gain.value=1.4;const qg=c.createGain();qg.gain.value=1/1.4;env.connect(pg);pg.connect(sh);sh.connect(qg);qg.connect(lvl);
    const dry=c.createGain();dry.gain.value=1-T.wet*.6;lvl.connect(dry);dry.connect(E.cho);
    const ws=c.createGain();ws.gain.value=T.wet;lvl.connect(ws);ws.connect(E.rev);
    if(T.dly){const ds=c.createGain();ds.gain.value=T.dly;lvl.connect(ds);ds.connect(E.dly)}
    const before=(c.__oscs||[]).length;
    const filt=T.b(c,ns,env);
    if(sub&&T.id!=='sub'){osc(c,'sine',mtof(r-12),0,env,.16/T.g);osc(c,'sine',mtof(r),0,env,.02/T.g)}
    const oscs=(c.__oscs||[]).splice(before);
    filt.forEach(f=>f.node.frequency.value=f.base*bright);
    env.gain.setValueAtTime(0,t0);env.gain.linearRampToValueAtTime(1,t0+fade);
    const v={key,filt,stop(t,rel){t=t??c.currentTime;env.gain.cancelScheduledValues(t);env.gain.setValueAtTime(env.gain.value,t);env.gain.linearRampToValueAtTime(0,t+rel);
      oscs.forEach(o=>{try{o.stop(t+rel+.1)}catch(e){}});setTimeout(()=>{try{lvl.disconnect()}catch(e){}},(rel+.3)*1000);E.voices=E.voices.filter(x=>x!==v)}};
    E.voices.push(v);return v};
  E.bright=b=>E.voices.forEach(v=>v.filt.forEach(f=>f.node.frequency.setTargetAtTime(f.base*b,c.currentTime,.15)));
  E.click=(t,lv,som)=>{ /* lv: 2 = 1º tempo, 1 = tempo marcado (6/8), 0 = comum */
    const g=c.createGain();g.connect(E.clkVol);const o=c.createOscillator();
    if(som==='bip'){o.type='square';o.frequency.value=[880,1100,1320][lv];const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=3000;o.connect(f);f.connect(g);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.6,t+.002);g.gain.setValueAtTime(.6,t+.05);g.gain.exponentialRampToValueAtTime(.001,t+.08);o.start(t);o.stop(t+.1)}
    else if(som==='madeira'){o.type='triangle';const f0=[900,1100,1400][lv];o.frequency.setValueAtTime(f0*1.6,t);o.frequency.exponentialRampToValueAtTime(f0,t+.02);o.connect(g);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.9,t+.001);g.gain.exponentialRampToValueAtTime(.001,t+.06);o.start(t);o.stop(t+.08)}
    else{o.type='sine';o.frequency.value=[1600,1900,2300][lv];o.connect(g);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.8,t+.001);g.gain.exponentialRampToValueAtTime(.001,t+.035);o.start(t);o.stop(t+.05)}};
  return E;
}

/* ---------- estado (as escolhas ficam neste aparelho) ---------- */
const S=Object.assign({tim:'warm',terca:'sem',sub:false,vol:75,bright:100,fade:2.5,segue:true,key:7,nt:'C',out:'junto',bpm:72,comp:'4/4',som:'clique',mvol:80,mute:false},store.get('som',{}));
const eu=store.get('somMusicas',{}); /* andamento pessoal por música: {id:{bpm,comp}} */
const save=()=>{store.set('som',S);store.set('somMusicas',eu)};
const COMP={'2/4':[2,[0]],'3/4':[3,[0]],'4/4':[4,[0]],'6/8':[6,[0,3]]};
let A=null,E=null,cur=null,padOn=false,metOn=false,ctx=null,next=0,beat=0,timer=null,queue=[],raf=0,taps=[],lastBeat=-1;
const nome=k=>(S.nt==='C'?NC:ND)[k];
const effKey=()=>S.segue&&ctx&&ctx.pc!=null?ctx.pc:S.key;
function audio(){
  if(!A){A=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}E=Engine(A);levels()}
  if(A.state!=='running')A.resume().catch(()=>{});return A}
function levels(){if(!E)return;const t=A.currentTime;E.padVol.gain.setTargetAtTime((S.vol/100)**2*1.1,t,.05);E.clkVol.gain.setTargetAtTime(S.mute?0:(S.mvol/100)**2*1.2,t,.02);E.padPan.pan.value=S.out==='mesa'?1:0;E.clkPan.pan.value=S.out==='mesa'?-1:0}
const awake=()=>keepAwake(padOn||metOn,'som');

/* ---------- pad ---------- */
function padStart(cross){audio();const old=cur,f=cross?Math.min(S.fade,1.8):S.fade;cur=E.voice(S.tim,effKey(),S.terca,S.sub,S.bright/100,f);if(old)old.stop(A.currentTime,f)}
function padStop(){if(cur){cur.stop(A.currentTime,S.fade);cur=null}}
function padRefresh(){if(padOn)padStart(true)}
function padToggle(){padOn=!padOn;padOn?padStart(false):padStop();awake();draw()}

/* ---------- metrônomo ---------- */
function sched(){const per=60/S.bpm,[n,acc]=COMP[S.comp];while(next<A.currentTime+.12){if(beat>=n)beat=0;const lv=beat===0?2:acc.includes(beat)?1:0;E.click(next,lv,S.som);queue.push({t:next,b:beat});next+=per;beat=(beat+1)%n}}
function vis(){const now=A.currentTime;let last=null;while(queue.length&&queue[0].t<=now)last=queue.shift();if(last)pulse(last.b);raf=requestAnimationFrame(vis)}
function pulse(b){lastBeat=b;$$('.sd-dots i').forEach((d,i)=>d.classList.toggle('hit',i===b));const ch=$('#somdock');if(ch&&b>=0){ch.classList.toggle('acc',b===0);ch.classList.remove('beat');void ch.offsetWidth;ch.classList.add('beat')}}
function metStart(){audio();next=A.currentTime+.08;beat=0;queue=[];sched();timer=setInterval(sched,25);raf=requestAnimationFrame(vis)}
function metStop(){clearInterval(timer);cancelAnimationFrame(raf);queue=[];pulse(-1)}
function metToggle(){metOn=!metOn;metOn?metStart():metStop();awake();draw()}
function setBpm(v){S.bpm=Math.max(30,Math.min(240,Math.round(v)));if(ctx)eu[ctx.song.id]={bpm:S.bpm,comp:S.comp};save();drawBpm()}
function tap(){const t=performance.now();if(taps.length&&t-taps[taps.length-1]>2000)taps=[];taps.push(t);if(taps.length>5)taps.shift();if(taps.length>=2){let s=0;for(let i=1;i<taps.length;i++)s+=taps[i]-taps[i-1];setBpm(60000/(s/(taps.length-1)))}}

/* ---------- música aberta (biblioteca, repertório ou palco) ---------- */
function song(s,semi){
  if(!s){if(ctx&&ctx.pc!=null&&S.segue)S.key=ctx.pc;ctx=null;save();draw();return}
  const k=keyInfo(s.k),pc=k?mod(k.pc+(s.capo||0)+(semi||0)):null,nova=!ctx||ctx.song.id!==s.id;
  ctx={song:s,semi:semi||0,pc,name:k?keyName(s,semi||0):''};
  if(nova){const p=eu[s.id];const b=(p&&p.bpm)||s.bpm,cp=(p&&p.comp)||s.ts;if(b)S.bpm=b;if(cp&&COMP[cp]){S.comp=cp;beat=0}}
  if(padOn&&cur&&cur.key!==effKey())padStart(true);
  draw();
}

/* ---------- painel ---------- */
const PLAY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none"/></svg>',STOP='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/></svg>';
function mount(){
  if($('#somdock'))return;
  const d=document.createElement('div');d.id='somdock';d.className='somdock';d.hidden=true;d.setAttribute('role','region');d.setAttribute('aria-label','Pad e metrônomo');
  d.innerHTML='<div class="sd-h"><button type="button" class="sd-tt" id="sdtt" aria-label="Mostrar o painel"><span class="cd" aria-hidden="true"></span><b>Pad e metrônomo</b><span id="sdctx"></span></button>'+
      '<button type="button" class="sd-x" id="sdmin" aria-label="Minimizar o painel (o som continua)">–</button><button type="button" class="sd-x" id="sdx" aria-label="Fechar e parar o som">'+IC.close+'</button></div><div class="sd-body" id="sdbody">'+
    '<div class="sd-row"><button type="button" class="sd-play" id="sdp" aria-pressed="false"></button><button type="button" class="sd-key" id="sdk" aria-expanded="false" aria-controls="sdkeys"></button>'+
      '<label class="sd-sel"><span class="sr">Timbre</span><select id="sdt">'+TIM.map(t=>'<option value="'+t.id+'">'+t.nome+'</option>').join('')+'</select></label></div>'+
    '<label class="sd-ck" id="sdfw"><input type="checkbox" id="sdf"> <span id="sdfl">Seguir o tom da música</span></label>'+
    '<div class="sd-keys" id="sdkeys" hidden><div class="sd-nt" role="group" aria-label="Notação"><button type="button" data-nt="C">C D E</button><button type="button" data-nt="D">Dó Ré Mi</button></div><div class="sd-kg" id="sdkg" role="group" aria-label="Tom do pad"></div></div>'+
    '<div class="sd-row met"><button type="button" class="sd-play" id="sdm" aria-pressed="false"></button>'+
      '<div class="sd-bpm"><button type="button" data-b="-1" aria-label="Diminuir 1 BPM">−</button><span><b id="sdb"></b><small>BPM</small></span><button type="button" data-b="1" aria-label="Aumentar 1 BPM">+</button></div>'+
      '<button type="button" class="sd-tap" id="sdtap">Toque o tempo</button></div>'+
    '<div class="sd-dots" id="sddots" aria-hidden="true"></div><p class="sd-pd" id="sdpd"></p>'+
    '<details class="sd-more" id="sdmore"><summary>Mais ajustes</summary>'+
      '<p class="sd-l">Terça do pad</p><div class="sd-seg" id="sdter" role="group" aria-label="Terça"><button type="button" data-t="sem">Sem terça</button><button type="button" data-t="maior">Maior</button><button type="button" data-t="menor">Menor</button></div>'+
      '<label class="sd-ck"><input type="checkbox" id="sdsub"> Somar o Sub Bass por baixo</label>'+
      '<div class="sd-g2"><label class="sd-sl"><span>Volume do pad <output id="sdvo"></output></span><input type="range" id="sdv" min="0" max="100"></label>'+
      '<label class="sd-sl"><span>Brilho <output id="sdbo"></output></span><input type="range" id="sdbr" min="40" max="200" step="5"></label>'+
      '<label class="sd-sl"><span>Entrada e saída suaves <output id="sdfo"></output></span><input type="range" id="sdfd" min="0.5" max="8" step="0.5"></label>'+
      '<label class="sd-sl"><span>Volume do clique <output id="sdmo"></output></span><input type="range" id="sdmv" min="0" max="100"></label></div>'+
      '<p class="sd-l">Compasso</p><div class="sd-seg" id="sdcp" role="group" aria-label="Compasso">'+Object.keys(COMP).map(k=>'<button type="button" data-c="'+k+'">'+k+'</button>').join('')+'</div>'+
      '<p class="sd-h68" id="sdh68" hidden>No 6/8 cada clique é uma colcheia; o 1 e o 4 são marcados.</p>'+
      '<p class="sd-l">Som do clique</p><div class="sd-seg" id="sdsm" role="group" aria-label="Som do clique"><button type="button" data-s="clique">Clique</button><button type="button" data-s="madeira">Madeira</button><button type="button" data-s="bip">Bip</button></div>'+
      '<label class="sd-ck"><input type="checkbox" id="sdmu"> Só o pulso na tela, sem som de clique</label>'+
      '<p class="sd-l">Saída do som</p><div class="sd-out" role="radiogroup" aria-label="Saída do som">'+
        '<label><input type="radio" name="sdo" value="junto"> <span><b>Celular, caixa Bluetooth ou fone</b><small>Pad e clique juntos, nos dois lados.</small></span></label>'+
        '<label><input type="radio" name="sdo" value="mesa"> <span><b>Mesa de som (cabo estéreo)</b><small>Clique só no lado esquerdo (L) e pad só no direito (R). Na mesa, mande o L só para o retorno.</small></span></label></div>'+
      '<div class="sd-seg"><button type="button" id="sdtl">Testar lado L</button><button type="button" id="sdtr">Testar lado R</button></div>'+
      '<p class="sd-n">Caixa ou fone Bluetooth atrasam o som em cerca de 0,2 s: para tocar junto com o clique, prefira o pulso na tela ou o cabo.</p>'+
    '</details></div>';
  document.body.appendChild(d);
  $('#sdx').onclick=()=>{if($('#somdock').classList.contains('full')){location.hash='#/';return}stopAll()};$('#sdmin').onclick=()=>minimize(!d.classList.contains('min'));$('#sdtt').onclick=()=>{if(d.classList.contains('min'))minimize(false)};
  $('#sdp').onclick=padToggle;$('#sdm').onclick=metToggle;
  $('#sdk').onclick=()=>{const k=$('#sdkeys');k.hidden=!k.hidden;$('#sdk').setAttribute('aria-expanded',!k.hidden)};
  $('#sdkg').onclick=e=>{const b=e.target.closest('[data-k]');if(!b)return;S.key=+b.dataset.k;if(ctx&&ctx.pc!=null&&S.key!==ctx.pc)S.segue=false;save();padRefresh();draw()};
  $$('#somdock [data-nt]').forEach(b=>b.onclick=()=>{S.nt=b.dataset.nt;save();draw()});
  $('#sdf').onchange=e=>{S.segue=e.target.checked;save();if(padOn&&cur&&cur.key!==effKey())padStart(true);draw()};
  $('#sdt').onchange=e=>{S.tim=e.target.value;save();padRefresh();draw()};
  $$('#somdock [data-b]').forEach(b=>b.onclick=()=>setBpm(S.bpm+(+b.dataset.b)));
  $('#sdtap').onclick=tap;
  $('#sdter').onclick=e=>{const b=e.target.closest('[data-t]');if(!b)return;S.terca=b.dataset.t;save();padRefresh();draw()};
  $('#sdsub').onchange=e=>{S.sub=e.target.checked;save();padRefresh();draw()};
  $('#sdv').oninput=e=>{S.vol=+e.target.value;levels();save();outs()};
  $('#sdbr').oninput=e=>{S.bright=+e.target.value;if(E)E.bright(S.bright/100);save();outs()};
  $('#sdfd').oninput=e=>{S.fade=+e.target.value;save();outs()};
  $('#sdmv').oninput=e=>{S.mvol=+e.target.value;levels();save();outs()};
  $('#sdcp').onclick=e=>{const b=e.target.closest('[data-c]');if(!b)return;S.comp=b.dataset.c;beat=0;if(ctx)eu[ctx.song.id]={bpm:S.bpm,comp:S.comp};save();draw()};
  $('#sdsm').onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;S.som=b.dataset.s;save();draw();if(!metOn){audio();E.click(A.currentTime+.03,2,S.som)}};
  $('#sdmu').onchange=e=>{S.mute=e.target.checked;levels();save()};
  $$('#somdock input[name=sdo]').forEach(r=>r.onchange=()=>{S.out=r.value;levels();save()});
  const side=p=>{audio();const t=A.currentTime+.05,o=A.createOscillator(),g=A.createGain(),pn=A.createStereoPanner();pn.pan.value=p;o.frequency.value=p<0?660:440;o.connect(g);g.connect(pn);pn.connect(A.destination);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.3,t+.02);g.gain.setValueAtTime(.3,t+.5);g.gain.linearRampToValueAtTime(0,t+.6);o.start(t);o.stop(t+.7)};
  $('#sdtl').onclick=()=>side(-1);$('#sdtr').onclick=()=>side(1);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&A&&A.state!=='running')A.resume().catch(()=>{});if(!document.hidden)awake()});
  draw();
}
function outs(){$('#sdvo').textContent=S.vol+'%';$('#sdbo').textContent=S.bright<80?'escuro':S.bright>130?'aberto':'normal';$('#sdfo').textContent=String(S.fade).replace('.',',')+' s';$('#sdmo').textContent=S.mvol+'%'}
function drawBpm(){if(!$('#sdb'))return;$('#sdb').textContent=S.bpm;drawPd();chip()}
/* linha do andamento padrão da música: usar o padrão, salvar (administrador) ou sugerir (colaborador) */
function drawPd(){
  const el=$('#sdpd');if(!el)return;if(!ctx){el.innerHTML='';el.hidden=true;return}el.hidden=false;
  const s=ctx.song,mine=eu[s.id],dif=s.bpm?(S.bpm!==s.bpm||(s.ts&&S.comp!==s.ts)):true;
  let h=s.bpm?'Padrão da música: <b>'+s.bpm+' BPM'+(s.ts?', '+s.ts:'')+'</b>.':'Esta música ainda não tem andamento padrão.';
  if(s.bpm&&mine&&dif)h+=' <button type="button" class="lnk" id="sdpu">Voltar ao padrão</button>';
  if(dif&&canEdit())h+=' <button type="button" class="lnk" id="sdps">'+(editsDirect(s)?'Salvar '+S.bpm+' BPM, '+S.comp+' como padrão':'Sugerir '+S.bpm+' BPM, '+S.comp+' como padrão')+'</button>';
  el.innerHTML=h;
  if($('#sdpu'))$('#sdpu').onclick=()=>{delete eu[s.id];S.bpm=s.bpm;if(s.ts)S.comp=s.ts;beat=0;save();draw()};
  if($('#sdps'))$('#sdps').onclick=async e=>{const b=e.target;b.disabled=true;
    try{const r=await saveSongEdits([Object.assign({},s,{bpm:S.bpm,ts:S.comp})]);delete eu[s.id];save();
      if(r&&r.sugg&&r.sugg.length)toast('Sugestão enviada. Um administrador vai avaliar.');else{toast('Andamento padrão salvo na música');const ns=byId.get(s.id);if(ns)ctx.song=ns}draw()}
    catch(err){b.disabled=false;toast(errMsg(err))}};
}
function chip(){const d=$('#somdock');if(!d)return;const on=padOn||metOn,min=d.classList.contains('min');d.classList.toggle('tocando',on);
  $('#sdctx').textContent=min&&on?[padOn?'Pad '+nome(effKey()):'',metOn?S.bpm+' BPM':''].filter(Boolean).join(' | '):(ctx?ctx.song.t:'');
  $('#sdtt').disabled=!min;$('#sdtt').setAttribute('aria-label',min?'Mostrar o painel'+(on?': '+$('#sdctx').textContent:''):'Pad e metrônomo')}
function draw(){
  if(!$('#somdock'))return;
  const T=TIM.find(t=>t.id===S.tim)||TIM[0],k=effKey();
  $('#sdp').innerHTML=(padOn?STOP+' Parar pad':PLAY+' Pad');$('#sdp').classList.toggle('on',padOn);$('#sdp').setAttribute('aria-pressed',padOn);
  $('#sdm').innerHTML=(metOn?STOP+' Parar':PLAY+' Metrônomo');$('#sdm').classList.toggle('on',metOn);$('#sdm').setAttribute('aria-pressed',metOn);
  $('#sdk').innerHTML='<small>Tom</small><b>'+esc(nome(k))+'</b>';$('#sdk').title=T.desc;
  $('#sdt').value=S.tim;
  const cap=ctx&&ctx.song.capo;
  $('#sdfw').hidden=!ctx||ctx.pc==null;$('#sdf').checked=S.segue;
  $('#sdfl').textContent=ctx&&ctx.pc!=null?'Seguir o tom da música ('+nome(ctx.pc)+(cap?', o tom real com o capo':'')+')':'Seguir o tom da música';
  $('#sdkg').innerHTML=NC.map((_,i)=>'<button type="button" data-k="'+i+'" class="'+(i===k?'on':'')+'" aria-pressed="'+(i===k)+'">'+nome(i)+'</button>').join('');
  $$('#somdock [data-nt]').forEach(b=>b.classList.toggle('on',b.dataset.nt===S.nt));
  $$('#sdter [data-t]').forEach(b=>{b.classList.toggle('on',b.dataset.t===S.terca);b.setAttribute('aria-pressed',b.dataset.t===S.terca)});
  $('#sdsub').checked=S.sub;$('#sdsub').disabled=S.tim==='sub';
  $('#sdv').value=S.vol;$('#sdbr').value=S.bright;$('#sdfd').value=S.fade;$('#sdmv').value=S.mvol;$('#sdmu').checked=S.mute;outs();
  $$('#sdcp [data-c]').forEach(b=>{b.classList.toggle('on',b.dataset.c===S.comp);b.setAttribute('aria-pressed',b.dataset.c===S.comp)});$('#sdh68').hidden=S.comp!=='6/8';
  $$('#sdsm [data-s]').forEach(b=>{b.classList.toggle('on',b.dataset.s===S.som);b.setAttribute('aria-pressed',b.dataset.s===S.som)});
  $$('#somdock input[name=sdo]').forEach(r=>r.checked=r.value===S.out);
  const [n,acc]=COMP[S.comp];$('#sddots').innerHTML=Array.from({length:n},(_,i)=>'<i class="'+(i===0||acc.includes(i)?'a':'')+(metOn&&i===lastBeat?' hit':'')+'"></i>').join('');
  drawBpm();
}
function minimize(m){const d=$('#somdock');if(!d)return;d.classList.toggle('min',m);$('#sdmin').textContent=m?'▢':'–';$('#sdmin').setAttribute('aria-label',m?'Mostrar o painel':'Minimizar o painel (o som continua)');document.body.classList.toggle('som-aberto',!m);chip()}
function open(){mount();$('#somdock').hidden=false;minimize(false);draw()}
function close(){if(!$('#somdock'))return;$('#somdock').hidden=true;document.body.classList.remove('som-aberto')}
/* fechar no X, ao sair da música ou do palco: para o pad e o metrônomo */
function stopAll(){const d=$('#somdock');if(d&&d.classList.contains('full'))full(false);if(padOn){padOn=false;padStop()}if(metOn){metOn=false;metStop()}awake();close();draw()}
/* tela cheia de estudo (aberta pela tela inicial): tons sempre à vista e ajustes abertos */
function full(on){mount();const d=$('#somdock');d.classList.toggle('full',on);if(on){open();$('#sdkeys').hidden=false;$('#sdk').setAttribute('aria-expanded','true');$('#sdmore').open=true}else{close();$('#sdkeys').hidden=true;$('#sdk').setAttribute('aria-expanded','false');$('#sdmore').open=false}
  $('#sdmin').hidden=on;$('#sdx').setAttribute('aria-label',on?'Sair do pad e metrônomo':'Fechar e parar o som')}
function toggle(){mount();const d=$('#somdock');if(d.hidden||d.classList.contains('min'))open();else minimize(true)}
return{open,close,toggle,song,stopAll,full,get playing(){return padOn||metOn},_test:{TIM,Engine,S,eu}};
})();

/* rota #/som: estudo em tela cheia; ao sair, o som para */
function viewSom(){document.body.classList.add('immersive');view.innerHTML='<div class="page-pad"><h2 class="view">Pad e metrônomo</h2></div>';SOM.full(true);cleanup=()=>SOM.stopAll()}
