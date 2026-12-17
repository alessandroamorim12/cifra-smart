-- ===== capotraste e vídeo por música =====
alter table public.cs_musicas add column if not exists capo smallint not null default 0;
alter table public.cs_musicas drop constraint if exists cs_musicas_capo_check;
alter table public.cs_musicas add constraint cs_musicas_capo_check check (capo between 0 and 11);
alter table public.cs_musicas add column if not exists video text;
alter table public.cs_musicas add column if not exists video_busca timestamptz;

-- as 5 músicas que tinham o capo só escrito na observação: tom = formas escritas, capo = casa
update public.cs_musicas set tom='A', capo=2, nota='' where id='sequencia-de-pentecostes';
update public.cs_musicas set tom='G', capo=2, nota='' where id='jardim';
update public.cs_musicas set tom='G', capo=5, nota='' where id='em-santidade';
update public.cs_musicas set tom='D', capo=3, nota='' where id='eu-preciso-ser-curado';
update public.cs_musicas set tom='C', capo=5, nota='' where id='quero-ver-a-tua-gloria';

create or replace function public.cs_ev_musicas() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare mud text[] := '{}'::text[];
begin
  if tg_op = 'INSERT' then
    perform public.cs_log('musica_incluida', 'musica', new.id, new.titulo, jsonb_build_object('situacao', new.status, 'artista', new.artista, 'tom', new.tom, 'capo', new.capo, 'origem', new.origem));
  elsif tg_op = 'DELETE' then
    perform public.cs_log('musica_apagada', 'musica', old.id, old.titulo, jsonb_build_object('situacao', old.status));
  else
    if old.status = 'avaliacao' and new.status = 'aprovada' then perform public.cs_log('musica_validada', 'musica', new.id, new.titulo, '{}'::jsonb); end if;
    if new.excluido and not old.excluido then perform public.cs_log('musica_excluida', 'musica', new.id, new.titulo, '{}'::jsonb);
    elsif old.excluido and not new.excluido then perform public.cs_log('musica_restaurada', 'musica', new.id, new.titulo, '{}'::jsonb); end if;
    if new.titulo is distinct from old.titulo then mud := array_append(mud, 'título'::text); end if;
    if new.artista is distinct from old.artista then mud := array_append(mud, 'artista'::text); end if;
    if new.compositor is distinct from old.compositor and auth.uid() is not null then mud := array_append(mud, 'compositor'::text); end if;
    if new.tom is distinct from old.tom then mud := array_append(mud, 'tom'::text); end if;
    if new.capo is distinct from old.capo then mud := array_append(mud, 'capotraste'::text); end if;
    if new.video is distinct from old.video and auth.uid() is not null then mud := array_append(mud, 'vídeo'::text); end if;
    if new.intro is distinct from old.intro then mud := array_append(mud, 'intro'::text); end if;
    if new.nota is distinct from old.nota then mud := array_append(mud, 'observação'::text); end if;
    if new.cifra is distinct from old.cifra then mud := array_append(mud, 'cifra'::text); end if;
    if new.rotulos is distinct from old.rotulos then mud := array_append(mud, 'rótulos'::text); end if;
    if new.categoria is distinct from old.categoria then mud := array_append(mud, 'categoria'::text); end if;
    if coalesce(array_length(mud, 1), 0) > 0 then
      perform public.cs_log('musica_editada', 'musica', new.id, new.titulo, jsonb_build_object('campos', to_jsonb(mud))
        || case when new.titulo is distinct from old.titulo then jsonb_build_object('titulo_antes', old.titulo) else '{}'::jsonb end
        || case when new.capo is distinct from old.capo or new.tom is distinct from old.tom then jsonb_build_object('tom_antes', old.tom, 'tom_depois', new.tom, 'capo_antes', old.capo, 'capo_depois', new.capo) else '{}'::jsonb end
        || case when new.compositor is distinct from old.compositor then jsonb_build_object('compositor_antes', old.compositor, 'compositor_depois', new.compositor) else '{}'::jsonb end
        || case when new.rotulos is distinct from old.rotulos then jsonb_build_object('rotulos_antes', to_jsonb(old.rotulos), 'rotulos_depois', to_jsonb(new.rotulos)) else '{}'::jsonb end);
    end if;
  end if;
  return null;
end $f$;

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
      titulo = coalesce(nullif(d->>'titulo',''), titulo), artista = coalesce(d->>'artista', artista), compositor = coalesce(d->>'compositor', compositor), tom = coalesce(d->>'tom', tom),
      capo = coalesce((d->>'capo')::smallint, capo), video = coalesce(d->>'video', video),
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

-- vídeos encontrados (função cs-midia; qualquer pessoa com conta grava só onde ainda não há vídeo; admin pode trocar)
create or replace function public.cs_gravar_videos(p_itens jsonb) returns int language plpgsql security definer set search_path to 'public' as $f$
declare n int := 0; x jsonb;
begin
  if not public.cs_aprovado() then raise exception 'Entre com sua conta.'; end if;
  perform set_config('cs.silencio', '1', true);
  for x in select * from jsonb_array_elements(p_itens) loop
    update public.cs_musicas set video = case when coalesce(x->>'video','') <> '' and (video is null or video = '' or public.cs_admin() and (x->>'trocar')::boolean is true) then x->>'video' else video end,
      video_busca = now() where id = x->>'id';
    if coalesce(x->>'video','') <> '' then n := n + 1; end if;
  end loop;
  perform set_config('cs.silencio', '0', true);
  if jsonb_array_length(p_itens) > 1 then
    perform public.cs_log('videos_buscados', 'acervo', null, 'Vídeos', jsonb_build_object('verificadas', jsonb_array_length(p_itens), 'encontradas', n));
  end if;
  return n;
end $f$;
revoke all on function public.cs_gravar_videos(jsonb) from public, anon;
grant execute on function public.cs_gravar_videos(jsonb) to authenticated;

-- ===== fórum de sugestões para o app =====
create table if not exists public.cs_forum_topicos (
  id uuid primary key default gen_random_uuid(),
  autor uuid not null default auth.uid() references auth.users(id) on delete cascade,
  autor_nome text not null default '',
  tipo text not null default 'ideia' check (tipo in ('ideia','problema','pergunta')),
  titulo text not null check (char_length(titulo) between 3 and 140),
  texto text not null default '' check (char_length(texto) <= 4000),
  situacao text not null default 'nova' check (situacao in ('nova','analise','planejada','feita','recusada')),
  resposta text not null default '' check (char_length(resposta) <= 2000),
  oculto boolean not null default false,
  votos int not null default 0,
  comentarios int not null default 0,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists cs_forum_topicos_atual_idx on public.cs_forum_topicos(atualizado_em desc);
create index if not exists cs_forum_topicos_autor_idx on public.cs_forum_topicos(autor);
create table if not exists public.cs_forum_comentarios (
  id uuid primary key default gen_random_uuid(),
  topico_id uuid not null references public.cs_forum_topicos(id) on delete cascade,
  autor uuid not null default auth.uid() references auth.users(id) on delete cascade,
  autor_nome text not null default '',
  texto text not null check (char_length(texto) between 1 and 2000),
  oculto boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists cs_forum_coment_topico_idx on public.cs_forum_comentarios(topico_id, criado_em);
create index if not exists cs_forum_coment_autor_idx on public.cs_forum_comentarios(autor);
create table if not exists public.cs_forum_votos (
  topico_id uuid not null references public.cs_forum_topicos(id) on delete cascade,
  usuario_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (topico_id, usuario_id)
);
create index if not exists cs_forum_votos_usuario_idx on public.cs_forum_votos(usuario_id);
alter table public.cs_forum_topicos enable row level security;
alter table public.cs_forum_comentarios enable row level security;
alter table public.cs_forum_votos enable row level security;

-- autor e nome sempre do próprio usuário; quem não é admin não mexe em situação/resposta/oculto/contadores
create or replace function public.cs_forum_guarda() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare nm text;
begin
  if tg_op = 'INSERT' then
    new.autor := coalesce(auth.uid(), new.autor);
    select coalesce(nullif(nome,''), split_part(email,'@',1)) into nm from public.cs_perfis where id = new.autor;
    new.autor_nome := coalesce(nm, '');
    if tg_table_name = 'cs_forum_topicos' and not public.cs_admin() then new.situacao := 'nova'; new.resposta := ''; new.oculto := false; new.votos := 0; new.comentarios := 0; end if;
    if tg_table_name = 'cs_forum_comentarios' and not public.cs_admin() then new.oculto := false; end if;
  else
    new.autor := old.autor; new.autor_nome := old.autor_nome;
    if tg_table_name = 'cs_forum_topicos' then
      if current_setting('cs.contador', true) is distinct from '1' then new.votos := old.votos; new.comentarios := old.comentarios; end if;
      if not public.cs_admin() then new.situacao := old.situacao; new.resposta := old.resposta; new.oculto := old.oculto; end if;
      if new.titulo is distinct from old.titulo or new.texto is distinct from old.texto or new.situacao is distinct from old.situacao or new.resposta is distinct from old.resposta then new.atualizado_em := now(); end if;
    else
      if not public.cs_admin() then new.oculto := old.oculto; end if;
    end if;
  end if;
  return new;
end $f$;
drop trigger if exists cs_forum_topicos_guarda on public.cs_forum_topicos;
create trigger cs_forum_topicos_guarda before insert or update on public.cs_forum_topicos for each row execute function public.cs_forum_guarda();
drop trigger if exists cs_forum_coment_guarda on public.cs_forum_comentarios;
create trigger cs_forum_coment_guarda before insert or update on public.cs_forum_comentarios for each row execute function public.cs_forum_guarda();

-- contadores de votos e comentários + registro de eventos
create or replace function public.cs_forum_contar() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare tid uuid := coalesce(new.topico_id, old.topico_id); t text;
begin
  perform set_config('cs.contador', '1', true);
  if tg_table_name = 'cs_forum_votos' then
    update public.cs_forum_topicos set votos = (select count(*) from public.cs_forum_votos where topico_id = tid) where id = tid;
  else
    update public.cs_forum_topicos set comentarios = (select count(*) from public.cs_forum_comentarios where topico_id = tid and not oculto), atualizado_em = case when tg_op = 'INSERT' then now() else atualizado_em end where id = tid;
    if tg_op = 'INSERT' then select titulo into t from public.cs_forum_topicos where id = tid; perform public.cs_log('forum_comentou', 'forum', tid::text, t, '{}'::jsonb); end if;
  end if;
  perform set_config('cs.contador', '0', true);
  return null;
end $f$;
drop trigger if exists cs_forum_votos_contar on public.cs_forum_votos;
create trigger cs_forum_votos_contar after insert or delete on public.cs_forum_votos for each row execute function public.cs_forum_contar();
drop trigger if exists cs_forum_coment_contar on public.cs_forum_comentarios;
create trigger cs_forum_coment_contar after insert or update or delete on public.cs_forum_comentarios for each row execute function public.cs_forum_contar();

create or replace function public.cs_forum_ev_topico() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if tg_op = 'INSERT' then perform public.cs_log('forum_topico_criado', 'forum', new.id::text, new.titulo, jsonb_build_object('tipo', new.tipo));
  elsif tg_op = 'DELETE' then perform public.cs_log('forum_topico_apagado', 'forum', old.id::text, old.titulo, '{}'::jsonb);
  else
    if new.situacao is distinct from old.situacao then perform public.cs_log('forum_situacao', 'forum', new.id::text, new.titulo, jsonb_build_object('de', old.situacao, 'para', new.situacao)); end if;
    if new.oculto is distinct from old.oculto then perform public.cs_log(case when new.oculto then 'forum_ocultou' else 'forum_reexibiu' end, 'forum', new.id::text, new.titulo, '{}'::jsonb); end if;
  end if;
  return null;
end $f$;
drop trigger if exists cs_forum_ev_topico on public.cs_forum_topicos;
create trigger cs_forum_ev_topico after insert or update or delete on public.cs_forum_topicos for each row execute function public.cs_forum_ev_topico();

drop policy if exists cs_ft_ver on public.cs_forum_topicos;
drop policy if exists cs_ft_criar on public.cs_forum_topicos;
drop policy if exists cs_ft_editar on public.cs_forum_topicos;
drop policy if exists cs_ft_apagar on public.cs_forum_topicos;
create policy cs_ft_ver on public.cs_forum_topicos for select to anon, authenticated using (not oculto or autor = (select auth.uid()) or (select public.cs_admin()));
create policy cs_ft_criar on public.cs_forum_topicos for insert to authenticated with check ((select public.cs_aprovado()));
create policy cs_ft_editar on public.cs_forum_topicos for update to authenticated using (autor = (select auth.uid()) or (select public.cs_admin())) with check (autor = (select auth.uid()) or (select public.cs_admin()));
create policy cs_ft_apagar on public.cs_forum_topicos for delete to authenticated using (autor = (select auth.uid()) or (select public.cs_admin()));

drop policy if exists cs_fc_ver on public.cs_forum_comentarios;
drop policy if exists cs_fc_criar on public.cs_forum_comentarios;
drop policy if exists cs_fc_editar on public.cs_forum_comentarios;
drop policy if exists cs_fc_apagar on public.cs_forum_comentarios;
create policy cs_fc_ver on public.cs_forum_comentarios for select to anon, authenticated using (not oculto or autor = (select auth.uid()) or (select public.cs_admin()));
create policy cs_fc_criar on public.cs_forum_comentarios for insert to authenticated with check ((select public.cs_aprovado()));
create policy cs_fc_editar on public.cs_forum_comentarios for update to authenticated using (autor = (select auth.uid()) or (select public.cs_admin())) with check (autor = (select auth.uid()) or (select public.cs_admin()));
create policy cs_fc_apagar on public.cs_forum_comentarios for delete to authenticated using (autor = (select auth.uid()) or (select public.cs_admin()));

drop policy if exists cs_fv_ver on public.cs_forum_votos;
drop policy if exists cs_fv_criar on public.cs_forum_votos;
drop policy if exists cs_fv_apagar on public.cs_forum_votos;
create policy cs_fv_ver on public.cs_forum_votos for select to authenticated using (usuario_id = (select auth.uid()));
create policy cs_fv_criar on public.cs_forum_votos for insert to authenticated with check ((select public.cs_aprovado()) and usuario_id = (select auth.uid()));
create policy cs_fv_apagar on public.cs_forum_votos for delete to authenticated using (usuario_id = (select auth.uid()));
