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
