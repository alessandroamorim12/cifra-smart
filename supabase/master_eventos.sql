-- Administrador Master: só ele muda perfis (colaborador / administrador / master)
alter table public.cs_perfis drop constraint if exists cs_perfis_papel_check;
alter table public.cs_perfis add constraint cs_perfis_papel_check check (papel in ('colaborador','admin','master'));

create or replace function public.cs_admin() returns boolean language sql stable security definer set search_path to 'public' as $f$
  select coalesce(public.cs_papel() in ('admin','master'), false)
$f$;
create or replace function public.cs_master() returns boolean language sql stable security definer set search_path to 'public' as $f$
  select coalesce(public.cs_papel() = 'master', false)
$f$;
revoke all on function public.cs_master() from public, anon;
grant execute on function public.cs_master() to authenticated;
create or replace function public.cs_pode_editar() returns boolean language sql stable security definer set search_path to 'public' as $f$
  select coalesce(public.cs_papel() in ('colaborador','admin','master'), false)
$f$;

create or replace function public.cs_perfis_guarda() returns trigger language plpgsql set search_path to 'public' as $f$
begin
  -- alterações pelo painel do banco (sem usuário logado) passam
  if auth.uid() is not null then
    if new.papel is distinct from old.papel and not public.cs_master() then
      raise exception 'Só o Administrador Master pode mudar o perfil de alguém.';
    end if;
    if new.status is distinct from old.status and old.papel in ('admin','master') and not public.cs_master() then
      raise exception 'Só o Administrador Master pode bloquear um administrador.';
    end if;
  end if;
  if old.papel='master' and old.status='aprovado' and (new.papel<>'master' or new.status<>'aprovado')
     and not exists(select 1 from public.cs_perfis where papel='master' and status='aprovado' and id<>old.id) then
    raise exception 'O aplicativo precisa de pelo menos um Administrador Master.';
  end if;
  return new;
end $f$;

create or replace function public.cs_novo_usuario() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare tem_admin boolean;
begin
  if coalesce(new.raw_user_meta_data->>'app','') <> 'cifra-smart' then return new; end if;
  select exists(select 1 from public.cs_perfis where papel in ('admin','master') and status='aprovado') into tem_admin;
  insert into public.cs_perfis (id, nome, email, status, papel)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome',''), new.email, 'aprovado', case when tem_admin then 'colaborador' else 'master' end)
  on conflict (id) do nothing;
  return new;
end $f$;

create or replace function public.cs_entrar(p_nome text default '') returns public.cs_perfis language plpgsql security definer set search_path to 'public' as $f$
declare tem_admin boolean; r public.cs_perfis; em text;
begin
  if auth.uid() is null then raise exception 'sem sessão'; end if;
  select * into r from public.cs_perfis where id = auth.uid();
  if found then return r; end if;
  select email into em from auth.users where id = auth.uid();
  select exists(select 1 from public.cs_perfis where papel in ('admin','master') and status='aprovado') into tem_admin;
  insert into public.cs_perfis (id, nome, email, status, papel)
  values (auth.uid(), coalesce(nullif(p_nome,''),''), em, 'aprovado', case when tem_admin then 'colaborador' else 'master' end)
  on conflict (id) do nothing returning * into r;
  if r.id is null then select * into r from public.cs_perfis where id = auth.uid(); end if;
  return r;
end $f$;

create or replace function public.cs_rejeitar_musica(p_id text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare m public.cs_musicas; t text; aud text[]; tirados text[] := '{}';
begin
  if not public.cs_admin() then raise exception 'Só administradores podem recusar músicas.'; end if;
  select * into m from public.cs_musicas where id = p_id;
  if not found then return jsonb_build_object('ok', false); end if;
  select coalesce(array_agg(caminho), '{}') into aud from public.cs_audios where musica_id = p_id;
  update public.cs_repertorios r set itens = coalesce((select jsonb_agg(e) from jsonb_array_elements(r.itens) e where e->>'sid' is distinct from p_id), '[]'::jsonb)
   where r.itens @> jsonb_build_array(jsonb_build_object('sid', p_id));
  delete from public.cs_musicas where id = p_id;
  foreach t in array coalesce(m.rotulos, '{}') loop
    if exists(select 1 from public.cs_rotulos ro where ro.nome = t and ro.criado_por is not null
              and (ro.criado_por = m.criado_por or not exists(select 1 from public.cs_perfis p where p.id = ro.criado_por and p.papel in ('admin','master'))))
       and not exists(select 1 from public.cs_musicas x where t = any(x.rotulos)) then
      delete from public.cs_rotulos where nome = t; tirados := tirados || t;
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'audios', to_jsonb(aud), 'rotulos', to_jsonb(tirados));
end $f$;

update public.cs_perfis set papel = 'master' where lower(email) = 'alessandroamorim@gmail.com';
-- ===== Registro de eventos (auditoria): gravado pelo próprio banco; só o Administrador Master lê =====
create table if not exists public.cs_eventos (
  id bigint generated always as identity primary key,
  quando timestamptz not null default now(),
  usuario_id uuid,
  usuario_email text,
  usuario_nome text,
  acao text not null,
  alvo_tipo text,
  alvo_id text,
  alvo_nome text,
  detalhes jsonb not null default '{}'::jsonb
);
create index if not exists cs_eventos_quando_idx on public.cs_eventos(quando desc);
create index if not exists cs_eventos_usuario_idx on public.cs_eventos(usuario_id, quando desc);
create index if not exists cs_eventos_acao_idx on public.cs_eventos(acao, quando desc);
alter table public.cs_eventos enable row level security;
drop policy if exists cs_eventos_ver on public.cs_eventos;
create policy cs_eventos_ver on public.cs_eventos for select to authenticated using ((select public.cs_master()));
revoke insert, update, delete, truncate on public.cs_eventos from anon, authenticated;

-- grava um evento (uso interno dos gatilhos e funções)
create or replace function public.cs_log(p_acao text, p_alvo_tipo text, p_alvo_id text, p_alvo_nome text, p_det jsonb default '{}'::jsonb, p_ator uuid default null)
returns void language plpgsql security definer set search_path to 'public' as $f$
declare a uuid := coalesce(p_ator, auth.uid()); em text; nm text;
begin
  if current_setting('cs.silencio', true) = '1' then return; end if;
  if a is not null then
    select email, nome into em, nm from public.cs_perfis where id = a;
    if em is null then select email into em from auth.users where id = a; end if;
  end if;
  insert into public.cs_eventos(usuario_id, usuario_email, usuario_nome, acao, alvo_tipo, alvo_id, alvo_nome, detalhes)
  values (a, coalesce(em, case when a is null then 'sistema' end), nm, p_acao, p_alvo_tipo, p_alvo_id, p_alvo_nome, coalesce(p_det, '{}'::jsonb));
end $f$;
revoke all on function public.cs_log(text,text,text,text,jsonb,uuid) from public, anon, authenticated;

-- entrada e saída do app (chamado pelo app ao entrar/sair)
create or replace function public.cs_registrar_acesso(p_acao text, p_dispositivo text default '') returns void language plpgsql security definer set search_path to 'public' as $f$
begin
  if auth.uid() is null or p_acao not in ('login','logout') then return; end if;
  perform public.cs_log(p_acao, 'conta', auth.uid()::text, null, jsonb_build_object('dispositivo', left(coalesce(p_dispositivo,''), 120)));
end $f$;
revoke all on function public.cs_registrar_acesso(text,text) from public, anon;
grant execute on function public.cs_registrar_acesso(text,text) to authenticated;

-- ---------- perfis ----------
create or replace function public.cs_ev_perfis() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare quem text := coalesce(nullif(new.nome,''), new.email);
begin
  if tg_op = 'INSERT' then
    perform public.cs_log('conta_criada', 'conta', new.id::text, quem, jsonb_build_object('perfil', new.papel), new.id);
  else
    if new.papel is distinct from old.papel then perform public.cs_log('perfil_alterado', 'conta', new.id::text, quem, jsonb_build_object('de', old.papel, 'para', new.papel)); end if;
    if new.status is distinct from old.status then perform public.cs_log(case when new.status='bloqueado' then 'usuario_bloqueado' else 'usuario_reativado' end, 'conta', new.id::text, quem, '{}'::jsonb); end if;
  end if;
  return null;
end $f$;
drop trigger if exists cs_ev_perfis on public.cs_perfis;
create trigger cs_ev_perfis after insert or update on public.cs_perfis for each row execute function public.cs_ev_perfis();

-- ---------- músicas ----------
create or replace function public.cs_ev_musicas() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare mud text[] := '{}';
begin
  if tg_op = 'INSERT' then
    perform public.cs_log('musica_incluida', 'musica', new.id, new.titulo, jsonb_build_object('situacao', new.status, 'artista', new.artista, 'tom', new.tom, 'origem', new.origem));
  elsif tg_op = 'DELETE' then
    perform public.cs_log('musica_apagada', 'musica', old.id, old.titulo, jsonb_build_object('situacao', old.status));
  else
    if old.status = 'avaliacao' and new.status = 'aprovada' then perform public.cs_log('musica_validada', 'musica', new.id, new.titulo, '{}'::jsonb); end if;
    if new.excluido and not old.excluido then perform public.cs_log('musica_excluida', 'musica', new.id, new.titulo, '{}'::jsonb);
    elsif old.excluido and not new.excluido then perform public.cs_log('musica_restaurada', 'musica', new.id, new.titulo, '{}'::jsonb); end if;
    if new.titulo is distinct from old.titulo then mud := mud || 'título'; end if;
    if new.artista is distinct from old.artista then mud := mud || 'artista'; end if;
    if new.tom is distinct from old.tom then mud := mud || 'tom'; end if;
    if new.intro is distinct from old.intro then mud := mud || 'intro'; end if;
    if new.nota is distinct from old.nota then mud := mud || 'observação'; end if;
    if new.cifra is distinct from old.cifra then mud := mud || 'cifra'; end if;
    if new.rotulos is distinct from old.rotulos then mud := mud || 'rótulos'; end if;
    if new.categoria is distinct from old.categoria then mud := mud || 'categoria'; end if;
    if array_length(mud, 1) > 0 then
      perform public.cs_log('musica_editada', 'musica', new.id, new.titulo, jsonb_build_object('campos', to_jsonb(mud))
        || case when new.titulo is distinct from old.titulo then jsonb_build_object('titulo_antes', old.titulo) else '{}'::jsonb end
        || case when new.rotulos is distinct from old.rotulos then jsonb_build_object('rotulos_antes', to_jsonb(old.rotulos), 'rotulos_depois', to_jsonb(new.rotulos)) else '{}'::jsonb end);
    end if;
  end if;
  return null;
end $f$;
drop trigger if exists cs_ev_musicas on public.cs_musicas;
create trigger cs_ev_musicas after insert or update or delete on public.cs_musicas for each row execute function public.cs_ev_musicas();

-- ---------- sugestões ----------
create or replace function public.cs_ev_sugestoes() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare t text;
begin
  if tg_op = 'INSERT' then
    select titulo into t from public.cs_musicas where id = new.musica_id;
    perform public.cs_log('sugestao_enviada', 'musica', new.musica_id, t, '{}'::jsonb);
  else
    select titulo into t from public.cs_musicas where id = old.musica_id;
    perform public.cs_log(case when old.autor = auth.uid() then 'sugestao_cancelada' else 'sugestao_descartada' end, 'musica', old.musica_id, t,
      jsonb_build_object('autor', old.autor_nome));
  end if;
  return null;
end $f$;
drop trigger if exists cs_ev_sugestoes on public.cs_sugestoes;
create trigger cs_ev_sugestoes after insert or delete on public.cs_sugestoes for each row execute function public.cs_ev_sugestoes();

-- aplicar ou descartar sugestão numa operação só (registra quem decidiu)
create or replace function public.cs_resolver_sugestao(p_id uuid, p_aplicar boolean) returns void language plpgsql security definer set search_path to 'public' as $f$
declare g public.cs_sugestoes; d jsonb; t text;
begin
  if not public.cs_admin() then raise exception 'Só administradores podem decidir sugestões.'; end if;
  select * into g from public.cs_sugestoes where id = p_id;
  if not found then raise exception 'Esta sugestão já foi resolvida.'; end if;
  d := g.dados;
  perform set_config('cs.silencio', '1', true);
  if p_aplicar then
    update public.cs_musicas set
      titulo = coalesce(nullif(d->>'titulo',''), titulo), artista = coalesce(d->>'artista', artista), tom = coalesce(d->>'tom', tom),
      intro = coalesce(d->>'intro', intro), nota = coalesce(d->>'nota', nota),
      cifra = coalesce((select array_agg(x) from jsonb_array_elements_text(d->'cifra') x), cifra),
      rotulos = coalesce((select array_agg(x) from jsonb_array_elements_text(d->'rotulos') x), '{}'),
      categoria = nullif(d->>'categoria','')
    where id = g.musica_id;
  end if;
  delete from public.cs_sugestoes where id = p_id;
  perform set_config('cs.silencio', '0', true);
  select titulo into t from public.cs_musicas where id = g.musica_id;
  perform public.cs_log(case when p_aplicar then 'sugestao_aplicada' else 'sugestao_descartada' end, 'musica', g.musica_id, t,
    jsonb_build_object('autor', g.autor_nome, 'autor_id', g.autor));
end $f$;
revoke all on function public.cs_resolver_sugestao(uuid, boolean) from public, anon;
grant execute on function public.cs_resolver_sugestao(uuid, boolean) to authenticated;

-- ---------- repertórios ----------
create or replace function public.cs_ev_repertorios() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare ult public.cs_eventos;
begin
  if tg_op = 'INSERT' then
    perform public.cs_log('repertorio_criado', 'repertorio', new.id, new.nome, jsonb_build_object('tipo', new.tipo, 'data', new.data, 'musicas', jsonb_array_length(new.itens)));
  else
    if new.excluido and not old.excluido then perform public.cs_log('repertorio_excluido', 'repertorio', new.id, new.nome, '{}'::jsonb); return null; end if;
    if new.nome is distinct from old.nome then perform public.cs_log('repertorio_renomeado', 'repertorio', new.id, new.nome, jsonb_build_object('nome_antes', old.nome)); end if;
    if new.itens is distinct from old.itens then
      -- várias mudanças seguidas da mesma pessoa no mesmo repertório viram um registro só (janela de 15 min)
      select * into ult from public.cs_eventos where acao = 'repertorio_alterado' and alvo_id = new.id and usuario_id is not distinct from auth.uid()
        and quando > now() - interval '15 minutes' order by quando desc limit 1;
      if found and current_setting('cs.silencio', true) is distinct from '1' then
        update public.cs_eventos set quando = now(), alvo_nome = new.nome,
          detalhes = jsonb_build_object('musicas', jsonb_array_length(new.itens), 'alteracoes', coalesce((ult.detalhes->>'alteracoes')::int, 1) + 1)
        where id = ult.id;
      else
        perform public.cs_log('repertorio_alterado', 'repertorio', new.id, new.nome, jsonb_build_object('musicas', jsonb_array_length(new.itens), 'alteracoes', 1));
      end if;
    end if;
  end if;
  return null;
end $f$;
drop trigger if exists cs_ev_repertorios on public.cs_repertorios;
create trigger cs_ev_repertorios after insert or update on public.cs_repertorios for each row execute function public.cs_ev_repertorios();

create or replace function public.cs_ev_membros() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare n text; r text := coalesce(new.repertorio_id, old.repertorio_id); u uuid := coalesce(new.usuario_id, old.usuario_id);
begin
  select nome into n from public.cs_repertorios where id = r;
  if tg_op = 'INSERT' then perform public.cs_log('repertorio_recebido', 'repertorio', r, n, '{}'::jsonb);
  else perform public.cs_log(case when u = auth.uid() then 'repertorio_saiu' else 'participante_removido' end, 'repertorio', r, n,
    jsonb_build_object('participante', (select coalesce(nullif(nome,''), email) from public.cs_perfis where id = u))); end if;
  return null;
end $f$;
drop trigger if exists cs_ev_membros on public.cs_rep_membros;
create trigger cs_ev_membros after insert or delete on public.cs_rep_membros for each row execute function public.cs_ev_membros();

-- ---------- áudios e rótulos ----------
create or replace function public.cs_ev_audios() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare t text;
begin
  select titulo into t from public.cs_musicas where id = coalesce(new.musica_id, old.musica_id);
  if tg_op = 'INSERT' then perform public.cs_log('audio_enviado', 'musica', new.musica_id, t, jsonb_build_object('arquivo', new.titulo));
  else perform public.cs_log('audio_apagado', 'musica', old.musica_id, t, jsonb_build_object('arquivo', old.titulo)); end if;
  return null;
end $f$;
drop trigger if exists cs_ev_audios on public.cs_audios;
create trigger cs_ev_audios after insert or delete on public.cs_audios for each row execute function public.cs_ev_audios();

create or replace function public.cs_ev_rotulos() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if tg_op = 'INSERT' then perform public.cs_log('rotulo_criado', 'rotulo', new.nome, new.nome, jsonb_build_object('grupo', new.grupo));
  else perform public.cs_log('rotulo_apagado', 'rotulo', old.nome, old.nome, '{}'::jsonb); end if;
  return null;
end $f$;
drop trigger if exists cs_ev_rotulos on public.cs_rotulos;
create trigger cs_ev_rotulos after insert or delete on public.cs_rotulos for each row execute function public.cs_ev_rotulos();

-- recusar música: um registro só, com o que saiu junto
create or replace function public.cs_rejeitar_musica(p_id text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare m public.cs_musicas; t text; aud text[]; tirados text[] := '{}'; nrep int;
begin
  if not public.cs_admin() then raise exception 'Só administradores podem recusar músicas.'; end if;
  select * into m from public.cs_musicas where id = p_id;
  if not found then return jsonb_build_object('ok', false); end if;
  perform set_config('cs.silencio', '1', true);
  select coalesce(array_agg(caminho), '{}') into aud from public.cs_audios where musica_id = p_id;
  update public.cs_repertorios r set itens = coalesce((select jsonb_agg(e) from jsonb_array_elements(r.itens) e where e->>'sid' is distinct from p_id), '[]'::jsonb)
   where r.itens @> jsonb_build_array(jsonb_build_object('sid', p_id));
  get diagnostics nrep = row_count;
  delete from public.cs_musicas where id = p_id;
  foreach t in array coalesce(m.rotulos, '{}') loop
    if exists(select 1 from public.cs_rotulos ro where ro.nome = t and ro.criado_por is not null
              and (ro.criado_por = m.criado_por or not exists(select 1 from public.cs_perfis p where p.id = ro.criado_por and p.papel in ('admin','master'))))
       and not exists(select 1 from public.cs_musicas x where t = any(x.rotulos)) then
      delete from public.cs_rotulos where nome = t; tirados := tirados || t;
    end if;
  end loop;
  perform set_config('cs.silencio', '0', true);
  perform public.cs_log('musica_recusada', 'musica', m.id, m.titulo, jsonb_build_object('enviada_por', (select coalesce(nullif(nome,''), email) from public.cs_perfis where id = m.criado_por),
    'rotulos_apagados', to_jsonb(tirados), 'repertorios_afetados', nrep, 'audios_apagados', coalesce(array_length(aud,1),0)));
  return jsonb_build_object('ok', true, 'audios', to_jsonb(aud), 'rotulos', to_jsonb(tirados));
end $f$;
revoke all on function public.cs_rejeitar_musica(text) from public, anon;
grant execute on function public.cs_rejeitar_musica(text) to authenticated;

create or replace function public.cs_parar_compartilhar(p_rep text) returns text language plpgsql security definer set search_path to 'public' as $f$
declare t text := substr(replace(gen_random_uuid()::text,'-',''),1,16); n int; nm text;
begin
  if not public.cs_dono(p_rep) then raise exception 'Só quem criou o repertório pode parar de compartilhar.'; end if;
  perform set_config('cs.silencio', '1', true);
  update public.cs_repertorios set token = t where id = p_rep returning nome into nm;
  delete from public.cs_rep_membros where repertorio_id = p_rep;
  get diagnostics n = row_count;
  perform set_config('cs.silencio', '0', true);
  perform public.cs_log('compartilhamento_encerrado', 'repertorio', p_rep, nm, jsonb_build_object('participantes_removidos', n));
  return t;
end $f$;
revoke all on function public.cs_parar_compartilhar(text) from public, anon;
grant execute on function public.cs_parar_compartilhar(text) to authenticated;

-- histórico anterior: contas que já existiam
insert into public.cs_eventos(quando, usuario_id, usuario_email, usuario_nome, acao, alvo_tipo, alvo_id, alvo_nome, detalhes)
select p.criado_em, p.id, p.email, p.nome, 'conta_criada', 'conta', p.id::text, coalesce(nullif(p.nome,''), p.email), jsonb_build_object('perfil', p.papel, 'registro', 'anterior ao log')
from public.cs_perfis p where not exists(select 1 from public.cs_eventos e where e.acao='conta_criada' and e.alvo_id = p.id::text);

select public.cs_log('perfil_alterado', 'conta', p.id::text, coalesce(nullif(p.nome,''), p.email), jsonb_build_object('de','admin','para','master','motivo','definido pelo desenvolvedor'), p.id)
from public.cs_perfis p where lower(p.email) = 'alessandroamorim@gmail.com' and p.papel = 'master';
