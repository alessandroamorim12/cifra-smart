(function(){
'use strict';
/* Cifra Smart, versão com login e nuvem (Supabase). */
/* ====================== configuração ====================== */
const CFG={url:'https://dqjgzmscwdptnthykrnc.supabase.co',key:'sb_publishable_Yda9wT-poNpBhruXqet22Q_br8NWyCe',bucket:'cifra-smart'};
const APP_URL=location.origin+location.pathname.replace(/index\.html$/,'');
const IMG={logo:'assets/marca/logo-560.webp',wm:'assets/marca/wordmark-claro-72.webp'};
(new Image()).src=IMG.logo;

/* ====================== utilidades ====================== */
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const FRAMED=(()=>{try{return window.self!==window.top}catch(e){return true}})();
const mem={};
const store={
  get(k,d){try{const v=localStorage.getItem('cs.'+k);return v?JSON.parse(v):d}catch(e){return k in mem?mem[k]:d}},
  set(k,v){mem[k]=v;try{localStorage.setItem('cs.'+k,JSON.stringify(v))}catch(e){}},
  del(k){delete mem[k];try{localStorage.removeItem('cs.'+k)}catch(e){}}
};
function toast(msg){const t=document.createElement('div');t.className='toast';t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),2600);}
function download(name,text,type='application/json'){const b=new Blob([text],{type});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);}
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const safeName=s=>String(s).normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/[^\w.\-]+/g,'_').slice(0,80);
const errMsg=e=>{const m=String((e&&(e.message||e.error_description))||e||'Erro');
  if(/Invalid login credentials/i.test(m))return'E-mail ou senha incorretos.';
  if(/Email not confirmed/i.test(m))return'Confirme o seu e-mail pelo link que enviamos e tente de novo.';
  if(/User already registered/i.test(m))return'Este e-mail já tem cadastro. Use Entrar ou Esqueci minha senha.';
  if(/Password should be at least/i.test(m))return'A senha precisa ter pelo menos 6 caracteres.';
  if(/should be different from the old/i.test(m))return'A nova senha precisa ser diferente da atual.';
  if(/weak|pwned|leaked/i.test(m))return'Essa senha é muito fácil de adivinhar. Escolha outra.';
  if(/email rate limit|over_email_send/i.test(m))return'O envio de e-mails do Cifra Smart atingiu o limite desta hora. Tente de novo em alguns minutos; não precisa repetir agora.';
  if(/rate limit|too many/i.test(m))return'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
  if(/Failed to fetch|NetworkError|network/i.test(m))return'Sem conexão com a internet.';
  if(/row-level security|permission denied/i.test(m))return'Seu usuário não tem permissão para isso.';
  return m;};

/* ====================== dados locais ====================== */
const CATS=['Nossa Senhora','Animação','Espírito Santo','Entrega e Momentos','Adoração','Cura e Libertação','Canções de Família'];
const DEFAULT_TAGS=[['Aspersão','missa',1],['Entrada','missa',2],['Ato Penitencial','missa',3],['Glória','missa',4],['Salmo','missa',5],['Aclamação','missa',6],['Ofertório','missa',7],['Santo','missa',8],['Amém','missa',9],['Pai Nosso','missa',10],['Paz','missa',11],['Cordeiro de Deus','missa',12],['Comunhão','missa',13],['Ação de Graças','missa',14],['Final','missa',15],
  ['Nossa Senhora','categoria',20],['Animação','categoria',21],['Espírito Santo','categoria',22],['Entrega e Momentos','categoria',23],['Adoração','categoria',24],['Cura e Libertação','categoria',25],['Canções de Família','categoria',26],['Outros momentos','categoria',27],
  ['Bênção','outro',40],['Consagração','outro',41],['Coroação de Nossa Senhora','outro',42],['Sacerdote','outro',43],['Advento','tempo',60],['Natal','tempo',61],['Quaresma','tempo',62],['Páscoa','tempo',63],['Pentecostes','tempo',64]].map(([nome,grupo,ordem])=>({nome,grupo,ordem}));
let prefs=Object.assign({notation:'br',acc:'auto',zoom:1,expand:false},store.get('prefs',{}));
let songState=store.get('songState',{});
let cacheSongs=store.get('songs',[]), songsSync=store.get('songsSync',null);
let setlists=store.get('sets',[]), pendingSets=store.get('pendingSets',[]);
let TAGS=store.get('tags',DEFAULT_TAGS), PERFIL=store.get('perfil',null);
let SONGS=[],byId=new Map();
function refreshSongs(){SONGS=cacheSongs.filter(s=>!s.del).sort((a,b)=>a.t.localeCompare(b.t,'pt-BR'));byId=new Map(SONGS.map(s=>[s.id,s]));}
refreshSongs();
const savePrefs=()=>store.set('prefs',prefs);
/* perfis: visitante (sem senha) consulta; colaborador (com senha) envia, edita e monta repertórios; administrador valida */
const logged=()=>!!PERFIL&&PERFIL.status==='aprovado';
const isAdmin=()=>logged()&&(PERFIL.papel==='admin'||PERFIL.papel==='master');
const isMaster=()=>logged()&&PERFIL.papel==='master';
const canEdit=()=>logged();
const PAPEL={colaborador:'Colaborador',admin:'Administrador',master:'Administrador Master',musico:'Colaborador',editor:'Colaborador'};
/* repertório: o dono e quem recebeu o link (com conta) editam; visitante com link só vê */
const isOwnerSet=sl=>!sl.shared&&(!sl.owner||(!!PERFIL&&sl.owner===PERFIL.id));
const isMemberSet=sl=>!sl.shared&&!!sl.owner&&!!PERFIL&&sl.owner!==PERFIL.id;
const canEditSet=sl=>logged()&&!sl.shared;
/* tons travados: só quem criou o repertório (ou um administrador) muda tom e capo; quem recebeu vê e toca */
const canKeys=sl=>!!sl&&canEditSet(sl)&&(!sl.owner||(PERFIL&&sl.owner===PERFIL.id)||isAdmin());
/* o tom do repertório é guardado por extenso ("E"); a diferença para o acervo é calculada na hora,
   então uma correção de tom no acervo não muda o repertório */
function itemSemi(song,it){
  if(it&&it.tom&&song){const a=keyInfo(it.tom),o=keyInfo(keyName(song,0));if(a&&o){let d=mod(a.pc-o.pc);if(d>6)d-=12;return d}}
  return (it&&+it.semi)||0;
}
const itemTom=(song,it)=>keyName(song,itemSemi(song,it));
const itemCapo=(song,it)=>it&&it.capo!=null&&it.capo!==''?+it.capo:((song&&song.capo)||0);
function setItemTom(song,it,semi){it.tom=keyName(song,semi);it.semi=semi}
/* capo pessoal: cada músico pode tocar com outro capo no próprio aparelho; o tom que soa é o mesmo */
let capoEu=store.get('capoEu',{});
const capoKey=(sl,it)=>sl.id+':'+it.sid;
const capoMine=(sl,it)=>Object.prototype.hasOwnProperty.call(capoEu,capoKey(sl,it))?capoEu[capoKey(sl,it)]:null;
const playCapo=(sl,song,it)=>{const c=capoMine(sl,it);return c!=null?c:itemCapo(song,it)};
function setCapoEu(sl,it,c){const k=capoKey(sl,it);if(c==null)delete capoEu[k];else capoEu[k]=+c;store.set('capoEu',capoEu)}
/* edição direta: administrador, música nova, ou música própria ainda em avaliação; o resto vira sugestão */
const editsDirect=s=>isAdmin()||!!s.isNew||(s.st==='avaliacao'&&!!PERFIL&&s.by===PERFIL.id);
const pendingSong=s=>!!s&&s.st==='avaliacao';
let sharedTokens=store.get('sharedTokens',[]);
/* ações que exigem conta: abre a tela de entrada com o motivo */
function needLogin(why){if(logged())return false;if(PERFIL&&PERFIL.status==='bloqueado'){toast('Seu acesso de edição está bloqueado. Fale com um administrador.');return true}showGate('entrar','Entre para '+why+'.');return true}
const tagOrder=t=>{const x=TAGS.find(g=>g.nome===t);return x?x.ordem:500};
const sortTags=a=>a.slice().sort((x,y)=>tagOrder(x)-tagOrder(y)||x.localeCompare(y,'pt-BR'));

/* ====================== banco (Supabase) ====================== */
const toSong=r=>({id:r.id,t:r.titulo,a:r.artista||'',comp:r.compositor||'',capo:r.capo||0,bpm:r.bpm||null,ts:r.compasso||null,video:r.video||'',k:r.tom||'',intro:r.intro||'',note:r.nota||'',raw:r.cifra||[],tags:r.rotulos||[],c:r.categoria||null,review:r.revisar||[],src:r.origem||'',rev:r.rev,upd:r.atualizado_em,del:!!r.excluido,st:r.status||'aprovada',by:r.criado_por||null});
const toRow=s=>({id:s.id,titulo:s.t,artista:s.a||'',compositor:s.comp||'',capo:+s.capo||0,bpm:+s.bpm||null,compasso:s.ts||null,video:s.video||null,tom:s.k||'',intro:s.intro||'',nota:s.note||'',cifra:s.raw||[],rotulos:s.tags||[],categoria:s.c||null,revisar:s.review||[],origem:s.src||null,excluido:!!s.del});
const toSet=r=>({id:r.id,name:r.nome,date:r.data,type:r.tipo,items:r.itens||[],owner:r.criado_por,upd:r.atualizado_em,del:!!r.excluido,token:r.token||null});
const fromSet=s=>({id:s.id,nome:s.name,data:s.date||null,tipo:s.type||null,itens:s.items||[],excluido:!!s.del});
const SUG_FIELDS=['titulo','artista','compositor','capo','bpm','compasso','video','tom','intro','nota','cifra','rotulos','categoria'];
const toTopic=r=>({id:r.id,by:r.autor,byName:r.autor_nome||'',tipo:r.tipo,t:r.titulo,txt:r.texto||'',sit:r.situacao,resp:r.resposta||'',hid:!!r.oculto,votes:r.votos||0,ncom:r.comentarios||0,at:r.criado_em,upd:r.atualizado_em});
const toComment=r=>({id:r.id,tid:r.topico_id,by:r.autor,byName:r.autor_nome||'',txt:r.texto,hid:!!r.oculto,at:r.criado_em});
const toSug=r=>({id:r.id,sid:r.musica_id,data:r.dados||{},by:r.autor,byName:r.autor_nome||'',at:r.criado_em});
function makeBackend(){
  if(window.CS_TEST_BACKEND)return window.CS_TEST_BACKEND;
  const sb=window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'cs.auth'}});
  const ok=({data,error})=>{if(error)throw error;return data};
  return{
    async session(){return ok(await sb.auth.getSession()).session},
    onAuth(cb){sb.auth.onAuthStateChange((ev,s)=>cb(ev,s))},
    async signIn(email,pw){return ok(await sb.auth.signInWithPassword({email,password:pw})).session},
    async signUp(nome,email,pw){return ok(await sb.auth.signUp({email,password:pw,options:{data:{app:'cifra-smart',nome},emailRedirectTo:APP_URL}}))},
    async logAccess(a){try{await sb.rpc('cs_registrar_acesso',{p_acao:a,p_dispositivo:deviceName()})}catch(e){}},
    async resolveSuggestion(id,apply){ok(await sb.rpc('cs_resolver_sugestao',{p_id:id,p_aplicar:!!apply}))},
    async events(f){let q=sb.from('cs_eventos').select('*').order('quando',{ascending:false}).limit(f.limit||200);if(f.before)q=q.lt('quando',f.before);if(f.since)q=q.gte('quando',f.since);if(f.acao)q=q.in('acao',f.acao);if(f.usuario)q=q.eq('usuario_id',f.usuario);return ok(await q)},
    async signOut(){try{await sb.auth.signOut({scope:'local'})}catch(e){}try{Object.keys(localStorage).filter(k=>/^sb-.+-auth-token/.test(k)).forEach(k=>localStorage.removeItem(k))}catch(e){}},
    async reset(email){ok(await sb.auth.resetPasswordForEmail(email,{redirectTo:APP_URL}))},
    async newPassword(pw){ok(await sb.auth.updateUser({password:pw}))},
    async findComposers(refazer){const {data,error}=await sb.functions.invoke('cs-compositores',{body:{lote:6,refazer:!!refazer}});if(error){let m=error.message;try{const j=await error.context.json();if(j&&j.erro)m=j.erro}catch(e){}throw new Error(m)}if(data&&data.erro)throw new Error(data.erro);return data},
    async findVideo(id,trocar){const {data,error}=await sb.functions.invoke('cs-midia',{body:{id,trocar:!!trocar}});if(error){let m=error.message;try{const j=await error.context.json();if(j&&j.erro)m=j.erro}catch(e){}throw new Error(m)}if(data&&data.erro)throw new Error(data.erro);return data},
    async findVideos(){const {data,error}=await sb.functions.invoke('cs-midia',{body:{lote:8}});if(error){let m=error.message;try{const j=await error.context.json();if(j&&j.erro)m=j.erro}catch(e){}throw new Error(m)}if(data&&data.erro)throw new Error(data.erro);return data},
    async importLink(url){const {data,error}=await sb.functions.invoke('cs-importar-link',{body:{url}});if(error){let m=error.message;try{const j=await error.context.json();if(j&&j.erro)m=j.erro}catch(e){}throw new Error(m)}if(data&&data.erro)throw new Error(data.erro);return data},
    async songIds(){return ok(await sb.from('cs_musicas').select('id').eq('excluido',false)).map(r=>r.id)},
    async entrar(nome){return ok(await sb.rpc('cs_entrar',{p_nome:nome||''}))},
    async perfil(){const u=ok(await sb.auth.getUser()).user;if(!u)return null;const p=ok(await sb.from('cs_perfis').select('*').eq('id',u.id).maybeSingle());return p||{id:u.id,email:u.email,status:'sem-perfil',papel:'musico'}},
    async songs(since){let all=[];for(let from=0;;from+=1000){let q=sb.from('cs_musicas').select('*').order('id').range(from,from+999);if(since)q=q.gt('atualizado_em',since);const d=ok(await q);all=all.concat(d);if(d.length<1000)break}return all.map(toSong)},
    async saveSongs(list,ignore){const uidv=PERFIL&&PERFIL.id;for(let i=0;i<list.length;i+=100){const rows=list.slice(i,i+100).map(s=>Object.assign(toRow(s),s.isNew?{criado_por:uidv}:{}));ok(await sb.from('cs_musicas').upsert(rows,ignore?{onConflict:'id',ignoreDuplicates:true}:{onConflict:'id'}))}},
    async sets(){return ok(await sb.from('cs_repertorios').select('*').eq('excluido',false)).map(toSet)},
    async saveSet(s,ignore){if(isMemberSet(s)){const row=fromSet(s);delete row.id;delete row.excluido;ok(await sb.from('cs_repertorios').update(row).eq('id',s.id));return}const row=fromSet(s);if(!s.owner)row.criado_por=PERFIL&&PERFIL.id;else row.criado_por=s.owner;ok(await sb.from('cs_repertorios').upsert(row,ignore?{onConflict:'id',ignoreDuplicates:true}:{onConflict:'id'}))},
    async tags(){return ok(await sb.from('cs_rotulos').select('*').order('ordem'))},
    async addTag(nome,grupo){const r=await sb.from('cs_rotulos').insert({nome,grupo:grupo||'outro',ordem:200});if(r.error&&!/duplicate/i.test(r.error.message))throw r.error},
    async audios(id){return ok(await sb.from('cs_audios').select('*').eq('musica_id',id).order('criado_em'))},
    async uploadAudio(id,file){const path='audios/'+id+'/'+Date.now()+'-'+safeName(file.name);ok(await sb.storage.from(CFG.bucket).upload(path,file,{contentType:file.type||'audio/mpeg'}));ok(await sb.from('cs_audios').insert({musica_id:id,caminho:path,titulo:file.name.replace(/\.[^.]+$/,''),criado_por:PERFIL&&PERFIL.id}))},
    async audioUrl(path){return ok(await sb.storage.from(CFG.bucket).createSignedUrl(path,3600)).signedUrl},
    async deleteAudio(a){await sb.storage.from(CFG.bucket).remove([a.caminho]);ok(await sb.from('cs_audios').delete().eq('id',a.id))},
    async uploadOriginal(file){const path='originais/'+today()+'-'+Date.now()+'-'+safeName(file.name);await sb.storage.from(CFG.bucket).upload(path,file,{contentType:file.type||'application/octet-stream'})},
    async suggest(s){const row=toRow(s);const d={};SUG_FIELDS.forEach(k=>d[k]=row[k]);ok(await sb.from('cs_sugestoes').insert({musica_id:s.id,dados:d,autor:PERFIL.id,autor_nome:PERFIL.nome||PERFIL.email||''}))},
    async suggestions(){return ok(await sb.from('cs_sugestoes').select('*').order('criado_em')).map(toSug)},
    async dropSuggestion(id){ok(await sb.from('cs_sugestoes').delete().eq('id',id))},
    async adminCounts(){const [g,f,d]=await Promise.all([sb.from('cs_sugestoes').select('id',{count:'exact',head:true}),sb.from('cs_forum_topicos').select('id',{count:'exact',head:true}).eq('situacao','nova').eq('oculto',false),isMaster()?sb.rpc('cs_doacoes_pendentes'):Promise.resolve({data:0})]);return{sug:g.count||0,forum:f.count||0,don:+(d&&d.data)||0}},
    async doar(d){return ok(await sb.rpc('cs_registrar_doacao',{p_valor:d.valor,p_codigo:d.codigo,p_nome:d.nome||null,p_mensagem:d.mensagem||null}))},
    async doacoes(){return ok(await sb.rpc('cs_doacoes_lista'))||[]},
    async confirmarDoacao(id,sim){ok(await sb.rpc('cs_confirmar_doacao',{p_id:id,p_ok:!!sim}))},
    async doacaoCopiou(d){return ok(await sb.rpc('cs_doacao_copiou',{p_valor:d.valor,p_codigo:d.codigo}))},
    async pixConfig(){return ok(await sb.rpc('cs_pix_config'))},
    async salvarPix(c){return ok(await sb.rpc('cs_pix_config_salvar',{p:c}))},
    /* fórum de sugestões do aplicativo */
    async topics(){return ok(await sb.from('cs_forum_topicos').select('*').order('criado_em',{ascending:false}).limit(500)).map(toTopic)},
    async topic(id){const r=ok(await sb.from('cs_forum_topicos').select('*').eq('id',id).maybeSingle());return r?toTopic(r):null},
    async comments(id){return ok(await sb.from('cs_forum_comentarios').select('*').eq('topico_id',id).order('criado_em')).map(toComment)},
    async myVotes(){if(!PERFIL)return[];return ok(await sb.from('cs_forum_votos').select('topico_id').eq('usuario_id',PERFIL.id)).map(r=>r.topico_id)},
    async newTopic(t){return toTopic(ok(await sb.from('cs_forum_topicos').insert({tipo:t.tipo,titulo:t.titulo,texto:t.texto,autor_nome:PERFIL.nome||PERFIL.email||''}).select().single()))},
    async editTopic(id,f){return toTopic(ok(await sb.from('cs_forum_topicos').update(f).eq('id',id).select().single()))},
    async dropTopic(id){ok(await sb.from('cs_forum_topicos').delete().eq('id',id))},
    async comment(id,texto){return toComment(ok(await sb.from('cs_forum_comentarios').insert({topico_id:id,texto,autor_nome:PERFIL.nome||PERFIL.email||''}).select().single()))},
    async editComment(id,f){ok(await sb.from('cs_forum_comentarios').update(f).eq('id',id))},
    async dropComment(id){ok(await sb.from('cs_forum_comentarios').delete().eq('id',id))},
    async vote(id,on){if(on)ok(await sb.from('cs_forum_votos').insert({topico_id:id}));else ok(await sb.from('cs_forum_votos').delete().eq('topico_id',id).eq('usuario_id',PERFIL.id))},
    async approveSong(id){ok(await sb.from('cs_musicas').update({status:'aprovada'}).eq('id',id))},
    async rejectSong(id){const r=ok(await sb.rpc('cs_rejeitar_musica',{p_id:id}));try{if(r&&r.audios&&r.audios.length)await sb.storage.from(CFG.bucket).remove(r.audios)}catch(e){}return r},
    async setByToken(t){const r=ok(await sb.rpc('cs_repertorio_link',{p_token:t}));if(!r||!r.rep)return null;return{set:Object.assign(toSet(r.rep),{ownerName:r.dono||''}),songs:(r.musicas||[]).map(toSong)}},
    async setToken(id){const r=ok(await sb.from('cs_repertorios').select('token').eq('id',id).maybeSingle());return r&&r.token},
    async stopSharing(id){return ok(await sb.rpc('cs_parar_compartilhar',{p_rep:id}))},
    async leaveSet(id){ok(await sb.from('cs_rep_membros').delete().eq('repertorio_id',id).eq('usuario_id',PERFIL.id))},
    async owners(){return ok(await sb.rpc('cs_donos_repertorios'))||[]},
    async perfis(){return ok(await sb.from('cs_perfis').select('*').order('criado_em',{ascending:false}))},
    async updatePerfil(id,patch){ok(await sb.from('cs_perfis').update(patch).eq('id',id))}
  };
}
let be=null;

/* ====================== sincronização ====================== */
let syncing=false;
function setOffline(){const off=!navigator.onLine;const el=$('#offline');if(el)el.hidden=!off;}
window.addEventListener('online',()=>{setOffline();syncAll()});window.addEventListener('offline',setOffline);
function mergeSongs(list){const m=new Map(cacheSongs.map(s=>[s.id,s]));let max=songsSync;for(const s of list){m.set(s.id,s);if(!max||s.upd>max)max=s.upd}cacheSongs=[...m.values()];songsSync=max;persistSongs();refreshSongs();paintAdminDot();}
async function pushSet(sl){try{await be.saveSet(sl);pendingSets=pendingSets.filter(id=>id!==sl.id)}catch(e){if(!pendingSets.includes(sl.id))pendingSets.push(sl.id)}store.set('pendingSets',pendingSets);}
function saveSets(sl){store.set('sets',setlists);if(sl){sl.upd=new Date().toISOString();store.set('sets',setlists);pushSet(sl)}}
/* salva músicas respeitando o perfil: o que não pode ser editado direto vai como sugestão para os administradores */
async function saveSongEdits(list){
  const direct=[],sugg=[];
  for(const s of list){if(editsDirect(s)){if(s.isNew&&!isAdmin()){s.st='avaliacao';s.by=PERFIL.id}direct.push(s)}else sugg.push(s)}
  if(direct.length)await be.saveSongs(direct);
  for(const s of sugg)await be.suggest(s);
  direct.forEach(s=>{delete s.isNew;s.upd=new Date().toISOString()});
  if(direct.length)mergeSongs(direct);
  /* música nova sem vídeo: procura um no YouTube em segundo plano */
  const semVideo=direct.filter(s=>!s.video&&!s.del).slice(0,6);
  if(semVideo.length&&navigator.onLine)(async()=>{for(const s of semVideo){try{const r=await be.findVideo(s.id);const v=r&&r.itens&&r.itens[0]&&r.itens[0].video;if(v){const c=byId.get(s.id);if(c){mergeSongs([Object.assign({},c,{video:v})])}}}catch(e){}}})();
  return{direct,sugg};
}
async function syncAll(quiet){
  if(syncing||!navigator.onLine||!be)return;syncing=true;
  try{
    let p=null;try{if(await be.session())p=await be.perfil()}catch(e){}
    if(p&&p.status!=='sem-perfil'){PERFIL=p;store.set('perfil',p);paintAccount()}
    if(logged())for(const id of pendingSets.slice()){const sl=setlists.find(x=>x.id===id);if(sl)await pushSet(sl)}
    /* links abertos sem conta: ao entrar, a pessoa vira participante desses repertórios */
    if(logged()&&sharedTokens.length){for(const t of sharedTokens.slice()){try{await be.setByToken(t);sharedTokens=sharedTokens.filter(x=>x!==t)}catch(e){}}store.set('sharedTokens',sharedTokens)}
    if(logged())try{(await be.owners()).forEach(o=>PERFIS_CACHE[o.id]=o.nome);store.set('perfisNomes',PERFIS_CACHE)}catch(e){}
    const [songs,sets,tags]=await Promise.all([be.songs(songsSync),logged()?be.sets():Promise.resolve([]),be.tags().catch(()=>null)]);
    if(songs.length)mergeSongs(songs);
    /* música excluída some também de quem consulta sem login (que não recebe a marca de exclusão) */
    try{const ids=await be.songIds();if(ids&&ids.length){const set=new Set(ids);const gone=cacheSongs.filter(x=>!x.del&&!set.has(x.id));if(gone.length&&gone.length<cacheSongs.length/2)mergeSongs(gone.map(x=>Object.assign({},x,{del:true})))}}catch(e){}
    const local=new Map(setlists.map(s=>[s.id,s]));
    const shared=[];
    for(const t of sharedTokens.slice()){try{const r=await be.setByToken(t);if(!r){sharedTokens=sharedTokens.filter(x=>x!==t);continue}if(r.songs.length)mergeSongs(r.songs.filter(x=>!byId.has(x.id)));if(!sets.some(x=>x.id===r.set.id))shared.push(Object.assign(r.set,{shared:true}))}catch(e){const old=setlists.find(x=>x.shared&&x.token===t);if(old)shared.push(old)}}
    store.set('sharedTokens',sharedTokens);
    setlists=sets.map(s=>pendingSets.includes(s.id)&&local.get(s.id)?local.get(s.id):s).concat(setlists.filter(s=>pendingSets.includes(s.id)&&!sets.some(x=>x.id===s.id)),shared);
    store.set('sets',setlists);
    if(tags&&tags.length){TAGS=tags;store.set('tags',TAGS)}
    const r=(location.hash.slice(2).split('/')[0]||'');
    if(!quiet&&(['','biblioteca','missa','r','offline'].includes(r.split('?')[0])||$('#snf'))&&$('#modal').hidden)route();
    else if(r.split('?')[0]==='admin'&&$('#cmp')){if(!cmpBusy)drawComposers();if(!vidBusy)drawVideos()}
  }catch(e){console.warn('sync',e)}
  syncing=false;
  refreshAdminCounts();
}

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
  if(parts[0]==='som')return viewSom();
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

/* ====================== perfis, avaliação de músicas e repertórios compartilhados ====================== */
let PERFIS_CACHE=store.get('perfisNomes',{});
const authorName=id=>PERFIS_CACHE[id]||'';
function visLine(sl){
  const dono=sl.ownerName||authorName(sl.owner);
  if(sl.shared)return'<p class="hint vis-line">'+IC.link+' Compartilhado com você'+(dono?' por '+esc(dono):'')+'. Entre com sua conta para incluir músicas.</p>';
  if(isMemberSet(sl))return'<p class="hint vis-line">'+IC.users+' Compartilhado com você'+(dono?' por '+esc(dono):'')+'. Você também pode incluir e reorganizar músicas.</p>';
  if(!logged())return'';
  return'<p class="hint vis-line">'+IC.lock+' Só você e quem recebeu o link veem e alteram este repertório.</p>';
}
async function shareSetLink(sl,done){
  if(!navigator.onLine){toast('Sem internet: conecte-se para gerar o link');return}
  try{
    if(!sl.token&&canEditSet(sl)){if(pendingSets.includes(sl.id)||!sl.upd)await pushSet(sl);sl.token=await be.setToken(sl.id);store.set('sets',setlists)}
    if(!sl.token){toast('Não consegui gerar o link agora. Tente de novo em instantes.');return}
    const url=APP_URL+'#/c/'+sl.token;const txt=sl.name+(sl.date?' ('+fmtDate(sl.date)+')':'')+': repertório no Cifra Smart. Quem tiver conta também pode incluir músicas.';
    if(navigator.share){try{await navigator.share({title:sl.name,text:txt,url});return}catch(e){if(e&&e.name==='AbortError')return}}
    await copyText(url);toast('Link copiado. Cole no WhatsApp ou no e-mail.');
  }catch(e){toast(errMsg(e))}
}
async function stopSharing(sl,done){
  try{sl.token=await be.stopSharing(sl.id);store.set('sets',setlists);toast('Compartilhamento encerrado. O link antigo não funciona mais.');done&&done()}
  catch(e){toast(errMsg(e))}
}
async function leaveSet(sl){
  try{
    if(isMemberSet(sl))await be.leaveSet(sl.id);
    sharedTokens=sharedTokens.filter(t=>t!==sl.token);store.set('sharedTokens',sharedTokens);
    setlists=setlists.filter(x=>x!==sl);store.set('sets',setlists);toast('Você saiu de “'+sl.name+'”');location.hash='#/r';
  }catch(e){toast(errMsg(e))}
}
/* abrir um link #/c/<código>: com conta vira participante (vê e edita); sem conta, fica em "Compartilhados comigo" neste aparelho */
async function openSharedSet(token){
  const had=setlists.find(s=>s.token===token&&!s.del);
  if(had&&!navigator.onLine){location.replace('#/r/'+had.id);return}
  view.innerHTML='<div class="page-pad"><p class="empty">Abrindo o repertório compartilhado…</p></div>';
  try{
    const r=await be.setByToken(token);
    if(!r){view.innerHTML='<div class="page-pad"><p class="empty">Este link não está mais disponível. Quem criou o repertório pode ter parado de compartilhar ou excluído.</p><p><a class="btn" href="#/r">Ver repertórios</a></p></div>';return}
    if(r.songs.length)mergeSongs(r.songs.filter(x=>!byId.has(x.id)));
    if(r.set.owner&&r.set.ownerName){PERFIS_CACHE[r.set.owner]=r.set.ownerName;store.set('perfisNomes',PERFIS_CACHE)}
    const cur=setlists.find(s=>s.id===r.set.id);
    if(logged()){if(!cur)setlists.push(r.set);else Object.assign(cur,r.set,{shared:false})}
    else{if(cur)Object.assign(cur,r.set,{shared:true});else setlists.push(Object.assign(r.set,{shared:true}));if(!sharedTokens.includes(token))sharedTokens.push(token);store.set('sharedTokens',sharedTokens)}
    store.set('sets',setlists);
    location.replace('#/r/'+r.set.id);
  }catch(e){
    if(had){location.replace('#/r/'+had.id);return}
    view.innerHTML='<div class="page-pad"><p class="empty">Não consegui abrir o link: '+esc(errMsg(e))+'</p></div>';
  }
}
async function approveSong(song,done){
  try{await be.approveSong(song.id);const s=Object.assign({},song,{st:'aprovada',upd:new Date().toISOString()});mergeSongs([s]);toast('Música validada: todos já podem ver');done&&done()}
  catch(e){toast(errMsg(e))}
}
async function rejectSong(song){
  const r=await be.rejectSong(song.id);
  cacheSongs=cacheSongs.filter(x=>x.id!==song.id);persistSongs();refreshSongs();paintAdminDot();
  setlists.forEach(sl=>{if(sl.items.some(it=>it.sid===song.id))sl.items=sl.items.filter(it=>it.sid!==song.id)});store.set('sets',setlists);
  if(r&&r.rotulos&&r.rotulos.length){TAGS=TAGS.filter(t=>!r.rotulos.includes(t.nome));store.set('tags',TAGS)}
  toast('Música recusada e apagada'+(r&&r.rotulos&&r.rotulos.length?', com '+r.rotulos.length+' rótulo(s) novo(s)':''));
  return r;
}
/* sugestão de correção: mostra o que muda antes de aplicar */
function sugDiff(s,g){
  const cur=toRow(s),d=g.data,lab={titulo:'Título',artista:'Artista',compositor:'Composição',capo:'Capotraste',bpm:'Andamento (BPM)',compasso:'Compasso',video:'Vídeo',tom:'Tom',intro:'Intro',nota:'Observação',rotulos:'Rótulos',categoria:'Categoria'};
  const out=[];
  for(const k of Object.keys(lab)){const a=Array.isArray(cur[k])?cur[k].join(', '):(cur[k]||''),b=Array.isArray(d[k])?d[k].join(', '):(d[k]||'');if(a!==b)out.push('<li><b>'+lab[k]+':</b> <s>'+esc(a||'(vazio)')+'</s> → '+esc(b||'(vazio)')+'</li>')}
  const ca=(cur.cifra||[]).join('\n'),cb=(d.cifra||[]).join('\n');
  if(ca!==cb){const A=cur.cifra||[],B=d.cifra||[];let n=0;const rows=[];for(let i=0;i<Math.max(A.length,B.length)&&rows.length<40;i++){if((A[i]||'')!==(B[i]||'')){n++;rows.push('<div class="dl"><span class="dn">'+(i+1)+'</span><del>'+esc(A[i]||'')+'</del><ins>'+esc(B[i]||'')+'</ins></div>')}}
    out.push('<li><b>Cifra:</b> '+n+' linha(s) diferente(s)<div class="diff">'+rows.join('')+'</div></li>')}
  return out.length?'<ul class="sugd">'+out.join('')+'</ul>':'<p class="hint">Nenhuma diferença em relação à versão atual.</p>';
}
function openSuggestion(g,after){
  const s=byId.get(g.sid);if(!s){toast('A música desta sugestão não existe mais');return}
  const d=g.data;const n=Object.assign({},s,{t:d.titulo||s.t,a:d.artista||'',comp:d.compositor!=null?d.compositor:(s.comp||''),k:d.tom||'',capo:d.capo!=null?+d.capo:(s.capo||0),bpm:'bpm' in d?(+d.bpm||null):s.bpm,ts:'compasso' in d?(d.compasso||null):s.ts,video:d.video||s.video||'',intro:d.intro||'',note:d.nota||'',raw:d.cifra||s.raw,tags:d.rotulos||[],c:d.categoria||null});
  const sheet=x=>'<div class="prevwrap"><div class="prevhd"><b>'+esc(x.t)+'</b>'+(x.k?' <span class="pill">Tom '+esc(x.k)+'</span>':'')+(x.a?'<small>'+esc(x.a)+'</small>':'')+'</div><div class="sheet scroll prev">'+songHTML(x,0,x.capo||0)+'</div></div>';
  openModal(mHead('Sugestão de correção',s.t+(g.byName?', enviada por '+g.byName:''))+
    '<div class="chips segs" role="tablist"><button class="chip on" data-tab="nova" role="tab">Como vai ficar</button><button class="chip" data-tab="atual" role="tab">Versão atual</button><button class="chip" data-tab="dif" role="tab">O que mudou</button></div>'+
    '<div id="sgv"></div>'+
    '<div class="btns" style="margin-top:12px"><button class="btn gold" id="sg-ok">Aplicar sugestão</button><button class="btn ghost danger" id="sg-no">Descartar</button></div>',
  m=>{
    const show=t=>{$$('[data-tab]',m).forEach(b=>b.classList.toggle('on',b.dataset.tab===t));$('#sgv',m).innerHTML=t==='nova'?sheet(n):t==='atual'?sheet(s):sugDiff(s,g)};
    $$('[data-tab]',m).forEach(b=>b.onclick=()=>show(b.dataset.tab));show('nova');
    m.querySelector('.box,.sheetbox,.modal-box')&&m.querySelector('.box,.sheetbox,.modal-box').classList.add('wide');
    $('#sg-ok',m).onclick=async()=>{try{await be.resolveSuggestion(g.id,true);n.upd=new Date().toISOString();mergeSongs([n]);closeModal();toast('Sugestão aplicada');refreshAdminCounts();after&&after()}catch(e){toast(errMsg(e))}};
    $('#sg-no',m).onclick=async()=>{try{await be.resolveSuggestion(g.id,false);closeModal();toast('Sugestão descartada');refreshAdminCounts();after&&after()}catch(e){toast(errMsg(e))}};
  });
}

/* ====================== registro de eventos (só Administrador Master) ====================== */
function deviceName(){
  const u=navigator.userAgent||'';
  const so=/Android/i.test(u)?'Android':/iPhone|iPad|iPod/i.test(u)?'iPhone/iPad':/Windows/i.test(u)?'Windows':/Mac OS/i.test(u)?'Mac':/Linux/i.test(u)?'Linux':'outro';
  const nav=/Edg\//.test(u)?'Edge':/OPR\//.test(u)?'Opera':/Chrome\//.test(u)?'Chrome':/Firefox\//.test(u)?'Firefox':/Safari\//.test(u)?'Safari':'navegador';
  const app=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)?' (app instalado)':'';
  return so+', '+nav+app;
}
const EV={
  conta_criada:['Criou a conta','conta'],login:['Entrou no app','conta'],logout:['Saiu do app','conta'],senha_alterada:['Trocou a senha','conta'],
  perfil_alterado:['Mudou o perfil','conta'],usuario_bloqueado:['Bloqueou acesso','conta'],usuario_reativado:['Reativou acesso','conta'],
  musica_incluida:['Incluiu música','musica'],musica_editada:['Editou música','musica'],musica_validada:['Validou música','musica'],
  musica_recusada:['Recusou música','musica'],musica_excluida:['Excluiu música','musica'],musica_restaurada:['Restaurou música','musica'],musica_apagada:['Apagou música','musica'],
  sugestao_enviada:['Sugeriu correção','musica'],sugestao_aplicada:['Aplicou sugestão','musica'],sugestao_descartada:['Descartou sugestão','musica'],sugestao_cancelada:['Cancelou a própria sugestão','musica'],
  repertorio_criado:['Criou repertório','repertorio'],repertorio_alterado:['Alterou repertório','repertorio'],tom_repertorio_alterado:['Mudou o tom no repertório','repertorio'],tons_repertorio_bloqueados:['Tentou mudar tom travado','repertorio'],repertorio_renomeado:['Renomeou repertório','repertorio'],
  repertorio_excluido:['Excluiu repertório','repertorio'],repertorio_recebido:['Entrou num repertório pelo link','repertorio'],repertorio_saiu:['Saiu de um repertório','repertorio'],
  participante_removido:['Removeu participante','repertorio'],compartilhamento_encerrado:['Parou de compartilhar','repertorio'],
  audio_enviado:['Enviou áudio','musica'],audio_apagado:['Apagou áudio','musica'],rotulo_criado:['Criou rótulo','rotulo'],rotulo_apagado:['Apagou rótulo','rotulo'],
  compositores_buscados:['Buscou compositores na internet','musica'],compositores_importados:['Importou compositores de planilha','musica'],
  doacao_copiou:['Copiou o código Pix','doacao'],doacao_informada:['Informou uma doação','doacao'],pix_config_alterada:['Alterou os dados do Pix','doacao'],doacao_confirmada:['Confirmou o recebimento de uma doação','doacao'],doacao_desmarcada:['Desfez a confirmação de uma doação','doacao']
};
const EV_GRUPOS=[['','Todas as ações'],['acesso','Contas e acessos',['conta_criada','login','logout']],['perfil','Perfis e bloqueios',['perfil_alterado','usuario_bloqueado','usuario_reativado']],
  ['musica','Músicas',['compositores_buscados','compositores_importados','musica_incluida','musica_editada','musica_excluida','musica_restaurada','musica_apagada','audio_enviado','audio_apagado','rotulo_criado','rotulo_apagado']],
  ['aval','Validações e sugestões',['musica_validada','musica_recusada','sugestao_enviada','sugestao_aplicada','sugestao_descartada','sugestao_cancelada']],
  ['rep','Repertórios',['repertorio_criado','repertorio_alterado','tom_repertorio_alterado','tons_repertorio_bloqueados','repertorio_renomeado','repertorio_excluido','repertorio_recebido','repertorio_saiu','participante_removido','compartilhamento_encerrado']],['doacao','Doações',['doacao_copiou','doacao_informada','doacao_confirmada','doacao_desmarcada','pix_config_alterada']]];
const evState={periodo:'7',grupo:'',usuario:'',q:''};
function evDetail(e){
  const d=e.detalhes||{},P=x=>PAPEL[x]||x;const out=[];
  if(e.acao==='perfil_alterado')out.push(P(d.de)+' → '+P(d.para));
  if(d.dispositivo)out.push(d.dispositivo);
  if(e.acao==='pix_config_alterada'){const a=d.antes||{},b=d.depois||{};['chave','nome','cidade'].forEach(k=>{if(a[k]!==b[k])out.push(({chave:'Chave',nome:'Recebedor',cidade:'Cidade'})[k]+': '+(a[k]||'—')+' → '+(b[k]||'—'))});if(JSON.stringify(a.valores)!==JSON.stringify(b.valores))out.push('Valores: '+(a.valores||[]).map(brl).join(', ')+' → '+(b.valores||[]).map(brl).join(', '))}
  if(/^doacao_/.test(e.acao))out.push((d.valor?brl(d.valor):'valor não informado')+(d.codigo?' | código '+d.codigo:''));
  if(d.situacao)out.push(d.situacao==='avaliacao'?'entrou em avaliação':'já validada');
  if(d.campos)out.push('mudou: '+d.campos.join(', '));
  if('bpm_depois' in d||'compasso_depois' in d)out.push('andamento: '+(d.bpm_antes?d.bpm_antes+' BPM':'sem')+(d.compasso_antes?' '+d.compasso_antes:'')+' → '+(d.bpm_depois?d.bpm_depois+' BPM':'sem')+(d.compasso_depois?' '+d.compasso_depois:''));
  if(d.titulo_antes)out.push('antes: “'+d.titulo_antes+'”');
  if(d.nome_antes)out.push('antes: “'+d.nome_antes+'”');
  if(d.musicas!=null&&/^repertorio_(alterado|criado)$/.test(e.acao))out.push(d.musicas+' música'+(d.musicas==1?'':'s')+(d.alteracoes>1?', '+d.alteracoes+' alterações seguidas':''));
  if(e.acao==='tom_repertorio_alterado'&&d.mudancas)out.push(d.mudancas.map(m=>m.musica+': '+(m.tom_antes||'?')+(m.capo_antes?' capo '+m.capo_antes:'')+' → '+(m.tom_depois||'?')+(m.capo_depois?' capo '+m.capo_depois:'')).join('; '));
  if(e.acao==='tons_repertorio_bloqueados'&&d.musicas_mantidas)out.push(d.musicas_mantidas+' tom(ns) mantido(s): só quem criou o repertório muda');
  if(d.autor)out.push('sugestão de '+d.autor);
  if(d.enviada_por)out.push('enviada por '+d.enviada_por);
  if(d.rotulos_apagados&&d.rotulos_apagados.length)out.push('rótulos apagados: '+d.rotulos_apagados.join(', '));
  if(d.repertorios_afetados)out.push('saiu de '+d.repertorios_afetados+' repertório(s)');
  if(d.participante)out.push(d.participante);
  if(d.participantes_removidos!=null)out.push(d.participantes_removidos+' participante(s) perderam o acesso');
  if(d.arquivo)out.push(d.arquivo);
  if(d.verificadas!=null)out.push(d.verificadas+' verificadas, '+d.encontradas+' encontradas');
  if(d.fonte&&d.atualizadas!=null)out.push(d.atualizadas+' músicas, de '+d.fonte);
  if(d.perfil&&e.acao==='conta_criada')out.push('entrou como '+P(d.perfil));
  if(d.registro)out.push(d.registro);
  return out.join(' | ');
}
function fmtWhen(iso){const d=new Date(iso);return d.toLocaleDateString('pt-BR')+' '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}
async function viewEvents(){
  view.innerHTML='<div class="page-pad evpage"><a class="backlnk" href="#/admin">'+IC.back+' Administração</a><h2 class="view">Registro de eventos</h2>'+
    '<p class="hint">Tudo o que foi feito no app: quem fez (conta), a ação, data e hora. O registro é gravado pelo próprio banco de dados e só o Administrador Master consegue ver.</p>'+
    '<div class="evfil"><div class="search"><input id="evq" type="search" placeholder="Filtrar por pessoa, e-mail, música, repertório…" aria-label="Filtrar eventos" autocomplete="off"></div>'+
    '<select id="evp" aria-label="Período"><option value="1">Hoje</option><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="">Tudo</option></select>'+
    '<select id="evg" aria-label="Tipo de ação">'+EV_GRUPOS.map(g=>'<option value="'+g[0]+'">'+g[1]+'</option>').join('')+'</select>'+
    '<select id="evu" aria-label="Pessoa"><option value="">Todas as pessoas</option></select>'+
    '<button class="btn ghost" id="evx">Exportar planilha (.csv)</button></div>'+
    '<p class="hint" id="evn"></p><div id="evl" class="evlist"><p class="hint">Carregando…</p></div><div class="btns"><button class="btn" id="evm" hidden>Carregar mais</button></div></div>';
  $('#evp').value=evState.periodo;$('#evg').value=evState.grupo;$('#evq').value=evState.q;
  let rows=[],end=false;
  try{const ps=await be.perfis();ps.sort((a,b)=>(a.nome||a.email||'').localeCompare(b.nome||b.email||''));$('#evu').innerHTML+=ps.map(p=>'<option value="'+p.id+'">'+esc(p.nome||p.email)+'</option>').join('');$('#evu').value=evState.usuario}catch(e){}
  const filt=()=>{const g=EV_GRUPOS.find(x=>x[0]===evState.grupo);const f={limit:200,acao:g&&g[2]?g[2]:null,usuario:evState.usuario||null};
    if(evState.periodo){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(+evState.periodo-1));f.since=d.toISOString()}return f};
  const draw=()=>{
    const ws=norm(evState.q).split(/\s+/).filter(Boolean);
    const vis=rows.filter(e=>!ws.length||ws.every(w=>norm([e.usuario_nome,e.usuario_email,(EV[e.acao]||[e.acao])[0],e.alvo_nome,evDetail(e)].join(' ')).includes(w)));
    $('#evn').textContent=vis.length+' evento'+(vis.length===1?'':'s')+(ws.length?' (de '+rows.length+' carregados)':'')+(end?'':' | há mais antigos');
    let lastDay='';
    $('#evl').innerHTML=vis.length?vis.map(e=>{const day=new Date(e.quando).toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
      const hd=day!==lastDay?'<h4 class="evday">'+esc(day)+'</h4>':'';lastDay=day;const lab=EV[e.acao]||[e.acao,''];
      return hd+'<div class="ev ev-'+lab[1]+'"><time>'+new Date(e.quando).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'})+'</time>'+
        '<div class="evw"><b>'+esc(e.usuario_nome||e.usuario_email||'sistema')+'</b>'+(e.usuario_nome&&e.usuario_email?'<small>'+esc(e.usuario_email)+'</small>':'')+'</div>'+
        '<div class="eva"><span class="evt">'+esc(lab[0])+'</span>'+(e.alvo_nome&&(e.alvo_tipo!=='conta'||e.alvo_id!==e.usuario_id)?' <span class="evo">'+esc(e.alvo_nome)+'</span>':'')+
        (evDetail(e)?'<small>'+esc(evDetail(e))+'</small>':'')+'</div></div>'}).join(''):'<p class="hint">Nenhum evento neste filtro.</p>';
    $('#evm').hidden=end;
  };
  const load=async more=>{
    try{const f=filt();if(more&&rows.length)f.before=rows[rows.length-1].quando;const r=await be.events(f);end=r.length<f.limit;rows=more?rows.concat(r):r;draw()}
    catch(e){$('#evl').innerHTML='<p class="msg err">'+esc(errMsg(e))+'</p>'}
  };
  $('#evq').oninput=e=>{evState.q=e.target.value;draw()};
  $('#evp').onchange=e=>{evState.periodo=e.target.value;load()};
  $('#evg').onchange=e=>{evState.grupo=e.target.value;load()};
  $('#evu').onchange=e=>{evState.usuario=e.target.value;load()};
  $('#evm').onclick=()=>load(true);
  $('#evx').onclick=()=>{const c=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
    const lines=[['Data','Hora','Nome','Login (e-mail)','Ação','Sobre','Detalhes'].map(c).join(';')].concat(rows.map(e=>{const d=new Date(e.quando);return[d.toLocaleDateString('pt-BR'),d.toLocaleTimeString('pt-BR'),e.usuario_nome,e.usuario_email,(EV[e.acao]||[e.acao])[0],e.alvo_nome,evDetail(e)].map(c).join(';')}));
    download('cifra-smart-eventos-'+today()+'.csv','\ufeff'+lines.join('\r\n'),'text/csv;charset=utf-8')};
  load();
}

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

/* ====================== sugestões para o aplicativo (fórum) ====================== */
const F_TIPO={ideia:'Ideia',problema:'Problema',pergunta:'Pergunta'};
const F_SIT={nova:'Nova',analise:'Em análise',planejada:'Planejada',feita:'Feita',recusada:'Não será feita'};
const F_ABERTAS=['nova','analise','planejada'];
let forumState={q:'',tipo:'',sit:'abertas',ord:'apoio'},forumCache=null,forumVotes=new Set();
function fAgo(iso){const d=new Date(iso),s=(Date.now()-d)/1000;if(s<60)return'agora';if(s<3600)return'há '+Math.floor(s/60)+' min';if(s<86400)return'há '+Math.floor(s/3600)+' h';if(s<86400*7){const n=Math.floor(s/86400);return'há '+n+' dia'+(n>1?'s':'')}return d.toLocaleDateString('pt-BR')}
function fChips(t){return'<span class="fchip t-'+t.tipo+'">'+F_TIPO[t.tipo]+'</span><span class="fchip s-'+t.sit+'">'+F_SIT[t.sit]+'</span>'+(t.hid?'<span class="fchip s-oculto">Oculto</span>':'')}
function fVoteBtn(t){const on=forumVotes.has(t.id);return'<button class="fvote'+(on?' on':'')+'" data-v="'+t.id+'" aria-pressed="'+on+'" aria-label="'+(on?'Retirar apoio':'Apoiar')+': '+esc(t.t)+'"><span class="ar">▲</span><b>'+t.votes+'</b><small>'+(on?'apoiado':'apoiar')+'</small></button>'}
async function fVote(id,after){
  if(needLogin('apoiar sugestões'))return;
  const t=(forumCache||[]).find(x=>x.id===id);const on=!forumVotes.has(id);
  on?forumVotes.add(id):forumVotes.delete(id);if(t)t.votes+=on?1:-1;after();
  try{await be.vote(id,on)}catch(e){on?forumVotes.delete(id):forumVotes.add(id);if(t)t.votes-=on?1:-1;after();toast(errMsg(e))}
}
async function loadForum(){
  const [ts,vs]=await Promise.all([be.topics(),logged()?be.myVotes().catch(()=>[]):Promise.resolve([])]);
  forumCache=ts;forumVotes=new Set(vs);return ts;
}
function viewForum(){
  view.innerHTML='<div class="page-pad forum"><h2 class="view">Sugestões para o app</h2>'+
    '<p class="hint" style="margin-top:-6px">Ideias, problemas e perguntas sobre o Cifra Smart. Apoie o que você também quer: os administradores respondem e mostram em que pé está.</p>'+
    '<div class="adm-top"><button class="btn gold" id="fnew">Nova sugestão</button></div>'+
    '<div class="search"><input id="fq" type="search" placeholder="Buscar nas sugestões" aria-label="Buscar nas sugestões" autocomplete="off" value="'+esc(forumState.q)+'"></div>'+
    '<div class="fbar"><div class="chips" role="tablist" aria-label="Tipo">'+[['','Todas'],['ideia','Ideias'],['problema','Problemas'],['pergunta','Perguntas']].map(([k,l])=>'<button class="chip'+(forumState.tipo===k?' on':'')+'" data-tp="'+k+'" role="tab" aria-selected="'+(forumState.tipo===k)+'">'+l+'</button>').join('')+'</div>'+
    '<div class="fsel"><label><span class="sr">Situação</span><select id="fsit"><option value="abertas">Em aberto</option><option value="feita">Feitas</option><option value="recusada">Não serão feitas</option><option value="">Todas</option></select></label>'+
    '<label><span class="sr">Ordenar</span><select id="ford"><option value="apoio">Mais apoiadas</option><option value="recente">Mais recentes</option><option value="ativa">Com atividade recente</option></select></label></div></div>'+
    '<ul class="flist" id="fl"><li class="hint">Carregando…</li></ul></div>';
  $('#fsit').value=forumState.sit;$('#ford').value=forumState.ord;
  const draw=()=>{
    const el=$('#fl');if(!el)return;
    if(!forumCache){el.innerHTML='<li class="empty">'+(navigator.onLine?'Carregando…':'As sugestões precisam de internet. Conecte-se para ver e participar.')+'</li>';return}
    const ws=norm(forumState.q).split(/\s+/).filter(Boolean);
    let list=forumCache.filter(t=>(!forumState.tipo||t.tipo===forumState.tipo)&&(!forumState.sit||(forumState.sit==='abertas'?F_ABERTAS.includes(t.sit):t.sit===forumState.sit))&&(!ws.length||ws.every(w=>norm(t.t+' '+t.txt+' '+t.byName).includes(w))));
    const o=forumState.ord;list.sort(o==='recente'?(a,b)=>b.at.localeCompare(a.at):o==='ativa'?(a,b)=>b.upd.localeCompare(a.upd):(a,b)=>b.votes-a.votes||b.at.localeCompare(a.at));
    el.innerHTML=list.length?list.map(t=>'<li class="ftopic">'+fVoteBtn(t)+'<a href="#/sugestoes/'+t.id+'"><span class="ft">'+esc(t.t)+'</span><span class="fm">'+fChips(t)+'<span>'+esc(t.byName||'Alguém da equipe')+', '+fAgo(t.at)+'</span>'+(t.ncom?'<span class="fc">'+t.ncom+' comentário'+(t.ncom>1?'s':'')+'</span>':'')+(t.resp?'<span class="fr">respondida</span>':'')+'</span></a></li>').join(''):
      '<li class="empty">'+(forumCache.length?'Nada com esses filtros.':'Ainda não há sugestões. Que tal a primeira? Conte o que facilitaria o uso do app no dia a dia do ministério.')+'</li>';
    $$('[data-v]',el).forEach(b=>b.onclick=()=>fVote(b.dataset.v,draw));
  };
  $$('[data-tp]').forEach(b=>b.onclick=()=>{forumState.tipo=b.dataset.tp;$$('[data-tp]').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-selected',x===b)});draw()});
  $('#fq').oninput=e=>{forumState.q=e.target.value;draw()};
  $('#fsit').onchange=e=>{forumState.sit=e.target.value;draw()};
  $('#ford').onchange=e=>{forumState.ord=e.target.value;draw()};
  $('#fnew').onclick=()=>{if(needLogin('enviar sugestões'))return;openTopicForm(null)};
  draw();
  if(navigator.onLine&&be)loadForum().then(draw).catch(e=>{const el=$('#fl');if(el)el.innerHTML='<li class="empty">Não foi possível carregar: '+esc(errMsg(e))+'</li>'});
}
function openTopicForm(t){
  const tp=t?t.tipo:'ideia';
  openModal('<h3>'+(t?'Editar sugestão':'Nova sugestão')+'</h3>'+
    '<div class="field"><span class="lb">Tipo</span><div class="chips segs" role="radiogroup">'+Object.entries(F_TIPO).map(([k,l])=>'<button class="chip'+(k===tp?' on':'')+'" data-k="'+k+'" role="radio" aria-checked="'+(k===tp)+'">'+l+'</button>').join('')+'</div></div>'+
    '<div class="field"><label for="ftt">Título</label><input id="ftt" maxlength="140" value="'+esc(t?t.t:'')+'" placeholder="Em uma frase: o que você quer ou o que aconteceu"></div>'+
    '<div class="field"><label for="ftx">Detalhes</label><textarea id="ftx" rows="6" maxlength="4000" placeholder="Para um problema: em qual tela, o que você fez e o que apareceu. Para uma ideia: em que momento ela ajudaria.">'+esc(t?t.txt:'')+'</textarea></div>'+
    '<div class="btns"><button class="btn gold" id="fok">'+(t?'Salvar':'Publicar sugestão')+'</button><button class="btn ghost" id="fcx">Cancelar</button></div>',
  m=>{let k=tp;$$('[data-k]',m).forEach(b=>b.onclick=()=>{k=b.dataset.k;$$('[data-k]',m).forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-checked',x===b)})});
    $('#fcx',m).onclick=closeModal;$('#ftt',m).focus();
    $('#fok',m).onclick=async()=>{const titulo=$('#ftt',m).value.trim(),texto=$('#ftx',m).value.trim();if(titulo.length<3){toast('Escreva um título com pelo menos 3 letras');$('#ftt',m).focus();return}
      $('#fok',m).disabled=true;
      try{if(t){const n=await be.editTopic(t.id,{tipo:k,titulo,texto});closeModal();toast('Sugestão salva');viewTopic(n.id)}
        else{const n=await be.newTopic({tipo:k,titulo,texto});if(forumCache)forumCache.unshift(n);closeModal();toast('Sugestão publicada');location.hash='#/sugestoes/'+n.id}}
      catch(e){$('#fok',m).disabled=false;toast(errMsg(e))}};
  });
}
async function viewTopic(id){
  view.innerHTML='<div class="page-pad forum"><a class="backlnk" href="#/sugestoes">'+IC.back+' Sugestões</a><div id="ftop"><p class="hint">Carregando…</p></div></div>';
  if(!navigator.onLine||!be){$('#ftop').innerHTML='<p class="empty">As sugestões precisam de internet.</p>';return}
  let t,cs;
  try{[t,cs]=await Promise.all([be.topic(id),be.comments(id)]);if(logged()&&!forumCache)forumVotes=new Set(await be.myVotes().catch(()=>[]))}
  catch(e){$('#ftop').innerHTML='<p class="empty">Não foi possível carregar: '+esc(errMsg(e))+'</p>';return}
  const box=$('#ftop');if(!box)return;
  if(!t){box.innerHTML='<p class="empty">Esta sugestão não existe mais.</p>';return}
  if(forumCache){const i=forumCache.findIndex(x=>x.id===t.id);if(i>=0)forumCache[i]=t}else forumCache=null;
  const mine=PERFIL&&t.by===PERFIL.id,adm=isAdmin();
  const draw=()=>{
    box.innerHTML='<article class="fdet"><div class="fhd">'+fVoteBtn(t)+'<div><h2 class="view">'+esc(t.t)+'</h2><div class="fm">'+fChips(t)+'<span>'+esc(t.byName||'Alguém da equipe')+', '+fAgo(t.at)+'</span></div></div></div>'+
      (t.txt?'<div class="ftxt">'+esc(t.txt)+'</div>':'')+
      (t.resp?'<div class="fresp"><b>Resposta da equipe</b><div>'+esc(t.resp)+'</div></div>':'')+
      ((mine||adm)?'<div class="btns fown">'+(mine?'<button class="btn ghost" id="fed">Editar</button>':'')+'<button class="btn ghost danger" id="fdel">Apagar</button></div>':'')+
      (adm?'<section class="fadm"><h3 class="grp">Andamento (administração)</h3><div class="grid2"><div class="field"><label for="fas">Situação</label><select id="fas">'+Object.entries(F_SIT).map(([k,l])=>'<option value="'+k+'"'+(k===t.sit?' selected':'')+'>'+l+'</option>').join('')+'</select></div></div>'+
        '<div class="field"><label for="far">Resposta para quem sugeriu</label><textarea id="far" rows="3" maxlength="2000" placeholder="Ex.: Entrou na próxima versão. Obrigado!">'+esc(t.resp)+'</textarea></div>'+
        '<div class="btns"><button class="btn gold" id="fasv">Salvar andamento</button><button class="btn ghost" id="fhide">'+(t.hid?'Mostrar para todos':'Ocultar da lista')+'</button></div></section>':'')+
      '</article><h3 class="grp">Comentários <small>'+cs.length+'</small></h3><ul class="fcoms">'+(cs.length?cs.map(c=>'<li'+(c.hid?' class="hid"':'')+'><div class="fm"><b>'+esc(c.byName||'Alguém da equipe')+'</b><span>'+fAgo(c.at)+'</span>'+(c.hid?'<span class="fchip s-oculto">Oculto</span>':'')+
        ((PERFIL&&c.by===PERFIL.id)||adm?'<span class="cact">'+(adm?'<button class="lnk" data-ch="'+c.id+'">'+(c.hid?'Mostrar':'Ocultar')+'</button>':'')+'<button class="lnk danger" data-cd="'+c.id+'">Apagar</button></span>':'')+'</div><div class="ftxt">'+esc(c.txt)+'</div></li>').join(''):'<li class="hint">Ninguém comentou ainda.</li>')+'</ul>'+
      (logged()?'<div class="fnewc"><label for="fct" class="sr">Seu comentário</label><textarea id="fct" rows="3" maxlength="2000" placeholder="Comente, complemente ou conte se aconteceu com você também"></textarea><div class="btns"><button class="btn gold" id="fcs">Comentar</button></div></div>':'<p class="hint"><a href="#" id="flog">Entre com sua conta</a> para apoiar e comentar.</p>');
    $$('[data-v]',box).forEach(b=>b.onclick=()=>{if(needLogin('apoiar sugestões'))return;const on=!forumVotes.has(t.id);on?forumVotes.add(t.id):forumVotes.delete(t.id);t.votes+=on?1:-1;draw();be.vote(t.id,on).catch(e=>{on?forumVotes.delete(t.id):forumVotes.add(t.id);t.votes-=on?1:-1;draw();toast(errMsg(e))})});
    if($('#flog'))$('#flog').onclick=e=>{e.preventDefault();needLogin('apoiar e comentar')};
    if($('#fed'))$('#fed').onclick=()=>openTopicForm(t);
    if($('#fdel'))$('#fdel').onclick=()=>askConfirm('Apagar a sugestão “'+t.t+'” e os comentários dela?',async()=>{try{await be.dropTopic(t.id);if(forumCache)forumCache=forumCache.filter(x=>x.id!==t.id);toast('Sugestão apagada');refreshAdminCounts();location.hash='#/sugestoes'}catch(e){toast(errMsg(e))}});
    if($('#fasv'))$('#fasv').onclick=async()=>{try{t=await be.editTopic(t.id,{situacao:$('#fas').value,resposta:$('#far').value.trim()});toast('Andamento salvo');refreshAdminCounts();draw()}catch(e){toast(errMsg(e))}};
    if($('#fhide'))$('#fhide').onclick=async()=>{try{t=await be.editTopic(t.id,{oculto:!t.hid});toast(t.hid?'Sugestão oculta da lista':'Sugestão visível para todos');refreshAdminCounts();draw()}catch(e){toast(errMsg(e))}};
    $$('[data-cd]',box).forEach(b=>b.onclick=()=>askConfirm('Apagar este comentário?',async()=>{try{await be.dropComment(b.dataset.cd);cs=cs.filter(c=>c.id!==b.dataset.cd);t.ncom=Math.max(0,t.ncom-1);draw()}catch(e){toast(errMsg(e))}}));
    $$('[data-ch]',box).forEach(b=>b.onclick=async()=>{const c=cs.find(x=>x.id===b.dataset.ch);try{await be.editComment(c.id,{oculto:!c.hid});c.hid=!c.hid;draw()}catch(e){toast(errMsg(e))}});
    if($('#fcs'))$('#fcs').onclick=async()=>{const v=$('#fct').value.trim();if(!v){$('#fct').focus();return}$('#fcs').disabled=true;try{const c=await be.comment(t.id,v);cs.push(c);t.ncom++;draw();toast('Comentário publicado')}catch(e){$('#fcs').disabled=false;toast(errMsg(e))}};
  };
  draw();
}

/* ====================== doação por Pix (aberta a todos; o registro fica no banco) ====================== */
/* Dados do Pix: vêm do banco (o Administrador Master altera na Administração); estes são o padrão se estiver sem internet */
const PIX_PADRAO={chave:'apoio@cifrasmart.com.br',nome:'ALESSANDRO M AMORIM',cidade:'CAMPO GRANDE',valores:[10,20,50]};
let PIX=Object.assign({},PIX_PADRAO,store.get('pixCfg',null)||{});
let pixLoad=null;
function pixOk(c){return c&&typeof c.chave==='string'&&c.chave&&typeof c.nome==='string'&&typeof c.cidade==='string'&&Array.isArray(c.valores)}
function loadPix(){return pixLoad||(pixLoad=(async()=>{try{const c=await be.pixConfig();if(pixOk(c)){PIX=c;store.set('pixCfg',c)}}catch(e){}finally{setTimeout(()=>pixLoad=null,60000)}return PIX})())}
/* EMV aceita só letras sem acento no nome e na cidade */
const semAcento=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9 .-]/g,'').replace(/\s+/g,' ').trim().toUpperCase();
const tituloNome=t=>String(t||'').toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase());
/* tipo da chave já gravada (formato normalizado) */
function tipoChave(k){k=String(k||'');
  if(k.includes('@'))return{tipo:'e-mail',chave:k};
  if(/^\+55\d{10,11}$/.test(k))return{tipo:'celular',chave:k};
  if(/^[0-9a-f-]{36}$/.test(k))return{tipo:'chave aleatória',chave:k};
  if(/^\d{11}$/.test(k))return{tipo:'CPF',chave:k};
  if(/^\d{14}$/.test(k))return{tipo:'CNPJ',chave:k};
  return null}
/* o que o Master digita → chave no formato do Pix (ou mensagem do problema) */
function normChave(tipo,t){t=String(t||'').trim();const n=t.replace(/\D/g,'');
  if(tipo==='email')return/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(t)&&t.length<=77?{chave:t.toLowerCase()}:{erro:'Digite um e-mail válido.'};
  if(tipo==='cpf')return n.length===11?{chave:n}:{erro:'O CPF tem 11 números.'};
  if(tipo==='cnpj')return n.length===14?{chave:n}:{erro:'O CNPJ tem 14 números.'};
  if(tipo==='cel'){const c=n.length>=12&&n.startsWith('55')?n:'55'+n;return/^55\d{10,11}$/.test(c)?{chave:'+'+c}:{erro:'Digite o celular com DDD, por exemplo (67) 99999-8888.'}}
  if(tipo==='evp')return/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)?{chave:t.toLowerCase()}:{erro:'A chave aleatória tem 36 caracteres, com hífens.'};
  return{erro:'Escolha o tipo da chave.'}}
const TIPO_COD={'e-mail':'email','CPF':'cpf','CNPJ':'cnpj','celular':'cel','chave aleatória':'evp'};
function chaveVisivel(k){const t=tipoChave(k);if(!t)return k;const c=t.chave;
  if(t.tipo==='CPF')return c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/,'$1.$2.$3-$4');
  if(t.tipo==='CNPJ')return c.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/,'$1.$2.$3/$4-$5');
  if(t.tipo==='celular')return c.replace(/^\+55(\d{2})(\d{4,5})(\d{4})$/,'($1) $2-$3');
  return c}
const lerValor=t=>{t=String(t||'').replace(/[^\d,.]/g,'');if(!t)return NaN;return Math.round(parseFloat(t.replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.'))*100)/100};
/* BR Code do Pix (padrão EMV do Banco Central): campos ID + tamanho + valor, fechados pelo CRC16 */
function pixCampo(id,v){return id+String(v.length).padStart(2,'0')+v}
function pixCRC(s){let c=0xFFFF;for(let i=0;i<s.length;i++){c^=s.charCodeAt(i)<<8;for(let j=0;j<8;j++)c=(c&0x8000)?((c<<1)^0x1021):(c<<1);c&=0xFFFF}return c.toString(16).toUpperCase().padStart(4,'0')}
function pixCodigo(valor,txid,cfg){
  const P=cfg||PIX;const p=pixCampo('00','01')+pixCampo('26',pixCampo('00','br.gov.bcb.pix')+pixCampo('01',P.chave))+pixCampo('52','0000')+pixCampo('53','986')+
    (valor?pixCampo('54',(+valor).toFixed(2)):'')+pixCampo('58','BR')+pixCampo('59',P.nome)+pixCampo('60',P.cidade)+pixCampo('62',pixCampo('05',txid))+'6304';
  return p+pixCRC(p);
}
function novoCodigoDoacao(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let s='CS';const r=new Uint32Array(6);crypto.getRandomValues(r);for(const x of r)s+=A[x%A.length];return s}
const brl=v=>(+v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
let qrLib=null;
function loadQR(){return qrLib||(qrLib=new Promise((ok,no)=>{if(window.qrcode)return ok(window.qrcode);const s=document.createElement('script');s.src='vendor/qrcode.min.js';s.onload=()=>ok(window.qrcode);s.onerror=()=>{qrLib=null;no(new Error('Não deu para carregar o QR Code. Use o código copia e cola.'))};document.head.appendChild(s)}))}
async function qrSVG(text){const q=(await loadQR())(0,'M');q.addData(text);q.make();return q.createSvgTag({cellSize:4,margin:3,scalable:true,alt:'QR Code do Pix'})}

async function openDonate(){
  if(navigator.onLine)await Promise.race([loadPix(),new Promise(r=>setTimeout(r,2500))]);
  const codigo=novoCodigoDoacao();let valor=0;
  openModal(mHead('Apoiar o Cifra Smart','Sua doação ajuda a manter o app no ar para todo o ministério.')+
    '<div class="don">'+
      '<p class="don-l">Escolha um valor</p>'+
      '<div class="don-vals" role="group" aria-label="Valor da doação">'+PIX.valores.map(v=>'<button type="button" class="chip" data-v="'+v+'">'+brl(v)+'</button>').join('')+
        '<label class="don-outro"><span>Outro valor</span><input id="dv" type="text" inputmode="decimal" autocomplete="off" maxlength="9" placeholder="R$ 0,00" aria-label="Outro valor em reais"></label></div>'+
      '<p class="don-h" id="dvh">Sem valor escolhido: você digita o valor no app do banco.</p>'+
      '<div class="don-qr" id="dqr" aria-live="polite"><p class="hint">Gerando QR Code…</p></div>'+
      '<div class="don-pix"><div><span>Recebedor</span><b>'+esc(tituloNome(PIX.nome))+'</b></div><div><span>Chave Pix ('+esc((tipoChave(PIX.chave)||{tipo:'chave'}).tipo)+')</span><b>'+esc(chaveVisivel(PIX.chave))+'</b></div><div><span>Código da doação</span><b>'+codigo+'</b></div></div>'+
      '<div class="btns"><button class="btn gold" id="dcp" type="button">'+IC.copy+' Copiar código Pix</button></div>'+
      '<details class="don-cc"><summary>Ver o código copia e cola</summary><textarea id="dcc" readonly rows="4" aria-label="Código Pix copia e cola"></textarea></details>'+
      '<form id="dfm" class="don-fm"><p class="don-l">Depois de fazer o Pix</p>'+
        (logged()?'<p class="hint">A doação fica registrada no seu nome ('+esc(PERFIL.nome||PERFIL.email||'')+').</p>':'<div class="field"><label for="dnm">Seu nome (opcional)</label><input id="dnm" maxlength="80" autocomplete="name"></div>')+
        '<div class="field"><label for="dms">Mensagem (opcional)</label><input id="dms" maxlength="300"></div>'+
        '<div id="dmsg" class="tp-m" role="alert" hidden></div>'+
        '<button class="btn" id="dok" type="submit">Já fiz a doação</button></form>'+
    '</div>',
  m=>{
    const refresh=async()=>{
      const cc=pixCodigo(valor,codigo);$('#dcc',m).value=cc;
      $('#dvh',m).textContent=valor?'Valor no QR Code: '+brl(valor)+'.':'Sem valor escolhido: você digita o valor no app do banco.';
      $$('.don-vals .chip',m).forEach(b=>b.classList.toggle('on',+b.dataset.v===valor&&!$('#dv',m).value));
      try{$('#dqr',m).innerHTML=await qrSVG(cc)}catch(e){$('#dqr',m).innerHTML='<p class="hint">'+esc(e.message)+'</p>'}
    };
    $$('.don-vals .chip',m).forEach(b=>b.onclick=()=>{$('#dv',m).value='';valor=+b.dataset.v;refresh()});
    $('#dv',m).oninput=e=>{const v=lerValor(e.target.value);valor=v>=1&&v<=100000?v:0;refresh()};
    $('#dcp',m).onclick=async()=>{
      const t=$('#dcc',m).value;let ok=false;
      /* referência de quem tocou em copiar (sem internet, só não registra) */
      if(navigator.onLine)be.doacaoCopiou({valor:valor||null,codigo}).catch(()=>{});
      try{await navigator.clipboard.writeText(t);ok=true}catch(e){}
      if(ok)toast('Código Pix copiado. Cole no app do seu banco, em Pix copia e cola.');
      else{const d=$('.don-cc',m);d.open=true;const ta=$('#dcc',m);ta.focus();ta.select();toast('Selecione o código e copie (Ctrl+C ou segurar e copiar).')}
    };
    $('#dfm',m).onsubmit=async e=>{
      e.preventDefault();const b=$('#dok',m),msg=$('#dmsg',m);msg.hidden=true;
      if(!navigator.onLine){msg.hidden=false;msg.textContent='Sem internet agora. Quando voltar a conexão, toque de novo em “Já fiz a doação”.';return}
      b.disabled=true;
      try{
        await be.doar({valor:valor||null,codigo,nome:$('#dnm',m)?$('#dnm',m).value:'',mensagem:$('#dms',m).value});
        const agora=new Date();
        $('.don',m).innerHTML='<div class="don-ok"><div class="don-ic">'+IC.heart+'</div><h4>Obrigado pela sua doação!</h4><p>Registramos'+(valor?' '+brl(valor):'')+' em '+agora.toLocaleDateString('pt-BR')+' às '+agora.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+', com o código <b>'+codigo+'</b>.</p><p class="hint">Deus abençoe a sua generosidade.</p><div class="btns"><button class="btn gold" type="button" id="dfe">Fechar</button></div></div>';
        $('#dfe',m).onclick=closeModal;
      }catch(err){b.disabled=false;msg.hidden=false;msg.textContent=errMsg(err)}
    };
    refresh();
  });
}

/* Administração: lista de doações (só Administrador Master) */
const DON_ST={copiou:['copiou o código','cop'],informada:['aguardando conferência',''],confirmada:['recebida','adm']};
let donFiltro='todas';
async function drawDonations(){
  const box=$('#dons');if(!box)return;
  let list=[];try{list=await be.doacoes()}catch(e){box.innerHTML='<p class="msg err">'+esc(errMsg(e))+'</p>';return}
  const by=st=>list.filter(d=>d.status===st),conf=by('confirmada'),pend=by('informada'),cop=by('copiou');
  const soma=a=>a.reduce((t,d)=>t+(+d.valor||0),0),n=(a,um,v)=>a.length+' '+(a.length===1?um:v);
  const quem=d=>d.usuario_id?(d.usuario_nome||d.usuario_email||'(conta sem nome)')+(d.usuario_email&&d.usuario_nome?' | '+d.usuario_email:''):(d.nome_informado?d.nome_informado+' (sem conta)':'Anônimo (sem conta)');
  const dt=x=>new Date(x).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
  const row=d=>{const st=DON_ST[d.status]||DON_ST.informada;
    const quando=d.status==='copiou'?'copiou em '+dt(d.copiado_em||d.criado_em):dt(d.informado_em||d.criado_em);
    return '<div class="u" data-did="'+d.id+'"><div><b>'+(d.valor?brl(d.valor):'valor não informado')+'</b> <span class="pill'+(st[1]?' '+st[1]:'')+'">'+st[0]+'</span>'+
    '<div class="e">'+esc([quando,quem(d),'código '+d.codigo].join(' | '))+'</div>'+
    (d.mensagem?'<div class="e">“'+esc(d.mensagem)+'”</div>':'')+'</div>'+
    '<div class="acts">'+(d.status==='confirmada'?'<button class="btn ghost" data-dc="0">Desfazer</button>':'<button class="btn gold" data-dc="1">Confirmar recebimento</button>')+'</div></div>'};
  const FIL=[['todas','Todas',list],['informada','Aguardando',pend],['confirmada','Recebidas',conf],['copiou','Só copiaram',cop]];
  if(!FIL.some(f=>f[0]===donFiltro))donFiltro='todas';
  const vis=FIL.find(f=>f[0]===donFiltro)[2];
  box.innerHTML='<p class="hint">O dinheiro cai na conta da chave Pix '+esc(chaveVisivel(PIX.chave))+'. Confira no extrato pelo <b>código da doação</b> (vai junto no Pix) e marque como recebida. “Copiou o código” é só a referência de quem tocou no botão: quem paga lendo o QR Code só aparece se tocar em “Já fiz a doação”.</p>'+
    '<div class="don-sum"><div><span>Recebidas</span><b>'+brl(soma(conf))+'</b><small>'+n(conf,'doação','doações')+'</small></div><div><span>Aguardando conferência</span><b>'+brl(soma(pend))+'</b><small>'+n(pend,'doação','doações')+'</small></div><div><span>Copiaram o código</span><b>'+cop.length+'</b><small>sem informar a doação</small></div></div>'+
    (list.length?'<div class="don-fil" role="group" aria-label="Mostrar">'+FIL.map(f=>'<button type="button" class="chip'+(f[0]===donFiltro?' on':'')+'" data-df="'+f[0]+'" aria-pressed="'+(f[0]===donFiltro)+'">'+f[1]+' ('+f[2].length+')</button>').join('')+'</div>':'')+
    (vis.length?vis.map(row).join(''):'<p class="hint">'+(list.length?'Nada nesta situação.':'Nenhuma doação registrada ainda.')+'</p>');
  $$('#dons [data-df]').forEach(b=>b.onclick=()=>{donFiltro=b.dataset.df;drawDonations()});
  $$('#dons [data-did]').forEach(el=>{const d=list.find(x=>x.id===el.dataset.did);const b=$('[data-dc]',el);
    b.onclick=async()=>{b.disabled=true;try{await be.confirmarDoacao(d.id,b.dataset.dc==='1');toast(b.dataset.dc==='1'?'Doação marcada como recebida':'Confirmação desfeita');await drawDonations();refreshAdminCounts()}catch(e){b.disabled=false;toast(errMsg(e))}};
  });
}

/* Administração: dados do Pix (só Administrador Master) */
async function drawPixConfig(){
  const box=$('#pixcfg');if(!box)return;
  pixLoad=null;await loadPix();
  const t=tipoChave(PIX.chave)||{tipo:'e-mail'};const cod=TIPO_COD[t.tipo]||'email';
  const opt=(v,l)=>'<option value="'+v+'"'+(v===cod?' selected':'')+'>'+l+'</option>';
  box.innerHTML='<form id="pxf" class="pxf" novalidate><p class="hint">Estes dados aparecem na tela “Apoiar o Cifra Smart” e vão dentro do QR Code. A chave precisa estar cadastrada no seu banco.</p>'+
    '<div class="pxg"><div class="field"><label for="pxt">Tipo da chave</label><select id="pxt">'+opt('email','E-mail')+opt('cpf','CPF')+opt('cnpj','CNPJ')+opt('cel','Celular')+opt('evp','Chave aleatória')+'</select></div>'+
    '<div class="field"><label for="pxk">Chave Pix</label><input id="pxk" autocomplete="off" spellcheck="false" maxlength="77" value="'+esc(chaveVisivel(PIX.chave))+'"></div>'+
    '<div class="field"><label for="pxn">Nome do recebedor <small>(até 25 letras)</small></label><input id="pxn" maxlength="40" autocomplete="off" value="'+esc(PIX.nome)+'"></div>'+
    '<div class="field"><label for="pxc">Cidade <small>(até 15 letras)</small></label><input id="pxc" maxlength="30" autocomplete="off" value="'+esc(PIX.cidade)+'"></div>'+
    '<div class="field"><label for="pxv">Valores sugeridos <small>(separe com ponto e vírgula; até 6)</small></label><input id="pxv" autocomplete="off" inputmode="decimal" value="'+esc(PIX.valores.map(v=>String(v).replace('.',',')).join('; '))+'"></div></div>'+
    '<p class="hint">O campo de valor aberto continua na tela de doação, junto com os valores sugeridos.</p>'+
    '<div id="pxm" class="tp-m" role="alert" hidden></div>'+
    '<div class="btns"><button type="button" class="btn ghost" id="pxq">Testar QR Code</button><button class="btn gold" id="pxs">Salvar dados do Pix</button></div>'+
    '<div id="pxp" class="pxp" hidden></div></form>';
  const ler=()=>{const msg=[];const k=normChave($('#pxt').value,$('#pxk').value);if(k.erro)msg.push(k.erro);
    const nome=semAcento($('#pxn').value),cidade=semAcento($('#pxc').value);
    if(nome.length<3)msg.push('Digite o nome do recebedor.');else if(nome.length>25)msg.push('O nome do recebedor passa de 25 letras. Abrevie, por exemplo ALESSANDRO M AMORIM.');
    if(cidade.length<2)msg.push('Digite a cidade.');else if(cidade.length>15)msg.push('A cidade passa de 15 letras. Abrevie.');
    const partes=$('#pxv').value.split(/;|\n/).map(x=>x.trim()).filter(Boolean),vals=[];
    for(const x of partes){const v=lerValor(x);if(!(v>=1&&v<=100000)){msg.push('Valor sugerido inválido: '+x+'. Use valores entre R$ 1 e R$ 100.000.');break}if(!vals.includes(v))vals.push(v)}
    if(vals.length>6)msg.push('Use no máximo 6 valores sugeridos.');
    vals.sort((a,b)=>a-b);
    return{msg,cfg:{chave:k.chave,nome,cidade,valores:vals}}};
  const erro=m=>{const e=$('#pxm');e.hidden=!m.length;e.innerHTML=m.map(esc).join('<br>')};
  $('#pxt').onchange=()=>{$('#pxk').value='';$('#pxk').focus()};
  $('#pxq').onclick=async()=>{const r=ler();erro(r.msg);if(r.msg.length)return;const p=$('#pxp');p.hidden=false;
    const cc=pixCodigo(r.cfg.valores[0]||0,'CSTESTE',r.cfg);
    p.innerHTML='<p class="hint">Leia com o app do seu banco <b>sem pagar</b>: confira se aparecem o seu nome e a chave '+esc(chaveVisivel(r.cfg.chave))+(r.cfg.valores[0]?' e o valor '+brl(r.cfg.valores[0]):'')+'.</p><div class="don-qr"><p class="hint">Gerando QR Code…</p></div>';
    try{$('.don-qr',p).innerHTML=await qrSVG(cc)}catch(e){$('.don-qr',p).innerHTML='<p class="hint">'+esc(e.message)+'</p>'}};
  $('#pxf').onsubmit=async e=>{e.preventDefault();const r=ler();erro(r.msg);if(r.msg.length)return;
    if(!navigator.onLine){erro(['Sem internet agora. Tente de novo quando a conexão voltar.']);return}
    const b=$('#pxs');b.disabled=true;
    try{const c=await be.salvarPix(r.cfg);if(pixOk(c)){PIX=c;store.set('pixCfg',c)}toast('Dados do Pix salvos. A tela de doação já usa a chave '+chaveVisivel(PIX.chave)+'.');drawPixConfig();drawDonations()}
    catch(err){b.disabled=false;erro([errMsg(err)])}};
}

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

/* inicia o app depois que todas as partes foram carregadas */
start();

})();
