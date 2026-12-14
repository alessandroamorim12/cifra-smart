-- ===== Cifra Smart: perfis (colaborador/admin), músicas em avaliação, sugestões e privacidade de repertórios =====
-- usuários do Cifra Smart ficam em cs_perfis (separados da tabela "usuarios" da loja)
alter table public.cs_perfis drop constraint if exists cs_perfis_status_check;
alter table public.cs_perfis drop constraint if exists cs_perfis_papel_check;
update public.cs_perfis set papel='colaborador' where papel in ('musico','editor');
update public.cs_perfis set status='aprovado' where status='pendente';
alter table public.cs_perfis alter column status set default 'aprovado';
alter table public.cs_perfis alter column papel set default 'colaborador';
alter table public.cs_perfis add constraint cs_perfis_status_check check (status in ('aprovado','bloqueado'));
alter table public.cs_perfis add constraint cs_perfis_papel_check check (papel in ('colaborador','admin'));

create or replace function public.cs_novo_usuario() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare tem_admin boolean;
begin
  if coalesce(new.raw_user_meta_data->>'app','') <> 'cifra-smart' then return new; end if;
  select exists(select 1 from public.cs_perfis where papel='admin' and status='aprovado') into tem_admin;
  insert into public.cs_perfis (id, nome, email, status, papel)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome',''), new.email, 'aprovado', case when tem_admin then 'colaborador' else 'admin' end)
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
  select exists(select 1 from public.cs_perfis where papel='admin' and status='aprovado') into tem_admin;
  insert into public.cs_perfis (id, nome, email, status, papel)
  values (auth.uid(), coalesce(nullif(p_nome,''),''), em, 'aprovado', case when tem_admin then 'colaborador' else 'admin' end)
  on conflict (id) do nothing returning * into r;
  if r.id is null then select * into r from public.cs_perfis where id = auth.uid(); end if;
  return r;
end $f$;

create or replace function public.cs_pode_editar() returns boolean language sql stable security definer set search_path to 'public' as $f$
  select coalesce(public.cs_papel() in ('colaborador','admin'), false)
$f$;

-- nunca ficar sem administrador
create or replace function public.cs_perfis_guarda() returns trigger language plpgsql set search_path to 'public' as $f$
begin
  if old.papel='admin' and old.status='aprovado' and (new.papel<>'admin' or new.status<>'aprovado')
     and not exists(select 1 from public.cs_perfis where papel='admin' and status='aprovado' and id<>old.id) then
    raise exception 'O aplicativo precisa de pelo menos um administrador.';
  end if;
  return new;
end $f$;
drop trigger if exists cs_perfis_guarda on public.cs_perfis;
create trigger cs_perfis_guarda before update on public.cs_perfis for each row execute function public.cs_perfis_guarda();

-- ===== músicas: aprovada | avaliacao =====
alter table public.cs_musicas add column if not exists status text not null default 'aprovada';
alter table public.cs_musicas add column if not exists avaliado_por uuid references auth.users(id) on delete set null;
alter table public.cs_musicas add column if not exists avaliado_em timestamptz;
alter table public.cs_musicas drop constraint if exists cs_musicas_status_check;
alter table public.cs_musicas add constraint cs_musicas_status_check check (status in ('aprovada','avaliacao'));
create index if not exists cs_musicas_avaliacao_idx on public.cs_musicas(status) where status='avaliacao';
create index if not exists cs_musicas_avaliado_por_idx on public.cs_musicas(avaliado_por);

create or replace function public.cs_musica_guarda() returns trigger language plpgsql set search_path to 'public' as $f$
begin
  if tg_op='INSERT' then
    if not public.cs_admin() then new.status:='avaliacao'; new.criado_por:=auth.uid(); end if;
    if new.criado_por is null then new.criado_por:=auth.uid(); end if;
  else
    if not public.cs_admin() then new.status:=old.status; new.criado_por:=old.criado_por; end if;
    if old.status='avaliacao' and new.status='aprovada' then new.avaliado_por:=auth.uid(); new.avaliado_em:=now(); end if;
  end if;
  return new;
end $f$;
drop trigger if exists cs_musicas_guarda on public.cs_musicas;
create trigger cs_musicas_guarda before insert or update on public.cs_musicas for each row execute function public.cs_musica_guarda();

drop policy if exists cs_musicas_ver on public.cs_musicas;
drop policy if exists cs_musicas_ver_publico on public.cs_musicas;
drop policy if exists cs_musicas_criar on public.cs_musicas;
drop policy if exists cs_musicas_editar on public.cs_musicas;
create policy cs_musicas_ver_publico on public.cs_musicas for select to anon, authenticated using (not excluido and status='aprovada');
create policy cs_musicas_ver_minhas on public.cs_musicas for select to authenticated using (criado_por = (select auth.uid()) or (select public.cs_admin()));
create policy cs_musicas_criar on public.cs_musicas for insert to authenticated with check ((select public.cs_aprovado()));
create policy cs_musicas_editar on public.cs_musicas for update to authenticated
  using ((select public.cs_admin()) or (criado_por = (select auth.uid()) and status='avaliacao' and (select public.cs_aprovado())))
  with check ((select public.cs_admin()) or (criado_por = (select auth.uid()) and (select public.cs_aprovado())));

-- rótulos: quem criou (os padrão ficam sem autor e nunca são apagados)
alter table public.cs_rotulos add column if not exists criado_por uuid default auth.uid() references auth.users(id) on delete set null;
create index if not exists cs_rotulos_criado_por_idx on public.cs_rotulos(criado_por);
drop policy if exists cs_rotulos_criar on public.cs_rotulos;
drop policy if exists cs_rotulos_ver on public.cs_rotulos;
create policy cs_rotulos_criar on public.cs_rotulos for insert to authenticated with check ((select public.cs_aprovado()));
drop policy if exists cs_rotulos_apagar on public.cs_rotulos;
create policy cs_rotulos_apagar on public.cs_rotulos for delete to authenticated using ((select public.cs_admin()));

-- ===== sugestões de edição em músicas já validadas =====
create table if not exists public.cs_sugestoes (
  id uuid primary key default gen_random_uuid(),
  musica_id text not null references public.cs_musicas(id) on delete cascade,
  dados jsonb not null,
  autor uuid not null default auth.uid() references auth.users(id) on delete cascade,
  autor_nome text,
  criado_em timestamptz not null default now()
);
create index if not exists cs_sugestoes_musica_idx on public.cs_sugestoes(musica_id);
create index if not exists cs_sugestoes_autor_idx on public.cs_sugestoes(autor);
alter table public.cs_sugestoes enable row level security;
drop policy if exists cs_sug_criar on public.cs_sugestoes;
drop policy if exists cs_sug_ver on public.cs_sugestoes;
drop policy if exists cs_sug_apagar on public.cs_sugestoes;
create policy cs_sug_criar on public.cs_sugestoes for insert to authenticated with check ((select public.cs_aprovado()) and autor = (select auth.uid()));
create policy cs_sug_ver on public.cs_sugestoes for select to authenticated using (autor = (select auth.uid()) or (select public.cs_admin()));
create policy cs_sug_apagar on public.cs_sugestoes for delete to authenticated using (autor = (select auth.uid()) or (select public.cs_admin()));

-- recusar: apaga a música e tudo o que veio com ela (posição nos repertórios, áudios, sugestões, rótulos novos sem uso)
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
              and (ro.criado_por = m.criado_por or not exists(select 1 from public.cs_perfis p where p.id = ro.criado_por and p.papel='admin')))
       and not exists(select 1 from public.cs_musicas x where t = any(x.rotulos)) then
      delete from public.cs_rotulos where nome = t; tirados := tirados || t;
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'audios', to_jsonb(aud), 'rotulos', to_jsonb(tirados));
end $f$;
revoke all on function public.cs_rejeitar_musica(text) from public, anon;
grant execute on function public.cs_rejeitar_musica(text) to authenticated;

-- ===== repertórios: público | link (não listado) | privado =====
alter table public.cs_repertorios add column if not exists visibilidade text not null default 'publico';
alter table public.cs_repertorios add column if not exists token text default substr(replace(gen_random_uuid()::text,'-',''),1,16);
update public.cs_repertorios set token = substr(replace(gen_random_uuid()::text,'-',''),1,16) where token is null;
alter table public.cs_repertorios alter column token set not null;
create unique index if not exists cs_repertorios_token_idx on public.cs_repertorios(token);
alter table public.cs_repertorios drop constraint if exists cs_repertorios_vis_check;
alter table public.cs_repertorios add constraint cs_repertorios_vis_check check (visibilidade in ('publico','link','privado'));

create or replace function public.cs_repertorio_guarda() returns trigger language plpgsql set search_path to 'public' as $f$
begin
  if not public.cs_admin() and new.visibilidade='publico' and (tg_op='INSERT' or old.visibilidade<>'publico') then new.visibilidade:='link'; end if;
  if tg_op='UPDATE' and not public.cs_admin() then new.criado_por:=old.criado_por; end if;
  return new;
end $f$;
drop trigger if exists cs_repertorios_guarda on public.cs_repertorios;
create trigger cs_repertorios_guarda before insert or update on public.cs_repertorios for each row execute function public.cs_repertorio_guarda();

drop policy if exists cs_rep_ver on public.cs_repertorios;
drop policy if exists cs_rep_ver_publico on public.cs_repertorios;
drop policy if exists cs_rep_editar on public.cs_repertorios;
create policy cs_rep_ver_publico on public.cs_repertorios for select to anon, authenticated using (not excluido and visibilidade='publico');
create policy cs_rep_ver_meus on public.cs_repertorios for select to authenticated using (criado_por = (select auth.uid()) or (select public.cs_admin()));
create policy cs_rep_editar on public.cs_repertorios for update to authenticated
  using ((select public.cs_aprovado()) and (criado_por = (select auth.uid()) or (select public.cs_admin())))
  with check ((select public.cs_aprovado()) and (criado_por = (select auth.uid()) or (select public.cs_admin())));

-- abrir repertório compartilhado por link (sem login); traz também as músicas dele
create or replace function public.cs_repertorio_link(p_token text) returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('rep', to_jsonb(r) - 'criado_por', 'musicas',
    coalesce((select jsonb_agg(to_jsonb(m) - 'criado_por' - 'avaliado_por') from public.cs_musicas m
              where not m.excluido and m.status='aprovada' and m.id in (select e->>'sid' from jsonb_array_elements(r.itens) e)), '[]'::jsonb))
  from public.cs_repertorios r where r.token = p_token and not r.excluido and r.visibilidade in ('publico','link')
$f$;
grant execute on function public.cs_repertorio_link(text) to anon, authenticated;
