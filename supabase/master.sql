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
