-- Cifra Smart: tons travados por repertório
-- 1) Quem não criou o repertório (e não é administrador) pode adicionar músicas, mas não muda tom/capo das que já estão.
create or replace function public.cs_rep_trava_tons() returns trigger
language plpgsql security definer set search_path = public as $$
declare novos jsonb := '[]'::jsonb; e jsonb; o jsonb; usados int[] := '{}'; i int; achou int; mantidos int := 0;
begin
  if new.itens is not distinct from old.itens then return new; end if;
  if auth.uid() is null or old.criado_por = auth.uid() or public.cs_admin() then return new; end if;
  for e in select value from jsonb_array_elements(coalesce(new.itens, '[]'::jsonb)) loop
    achou := null;
    for i in 0 .. coalesce(jsonb_array_length(old.itens), 0) - 1 loop
      if (old.itens->i->>'sid') = (e->>'sid') and not (i = any(usados)) then achou := i; exit; end if;
    end loop;
    if achou is not null then
      usados := usados || achou; o := old.itens->achou;
      if (e->>'tom') is distinct from (o->>'tom') or coalesce(e->>'capo','') is distinct from coalesce(o->>'capo','')
         or coalesce(e->>'semi','0') is distinct from coalesce(o->>'semi','0') then mantidos := mantidos + 1; end if;
      e := (e - 'tom' - 'capo' - 'semi') || jsonb_strip_nulls(jsonb_build_object('tom', o->'tom', 'capo', o->'capo', 'semi', o->'semi'));
    end if;
    novos := novos || jsonb_build_array(e);
  end loop;
  new.itens := novos;
  if mantidos > 0 then
    perform public.cs_log('tons_repertorio_bloqueados', 'repertorio', new.id, new.nome, jsonb_build_object('musicas_mantidas', mantidos));
  end if;
  return new;
end $$;

drop trigger if exists cs_repertorios_trava_tons on public.cs_repertorios;
create trigger cs_repertorios_trava_tons before update on public.cs_repertorios
  for each row execute function public.cs_rep_trava_tons();

-- 2) Registro: tom/capo mudado por quem pode (só quando o item já tinha tom travado)
create or replace function public.cs_ev_rep_tons() returns trigger
language plpgsql security definer set search_path = public as $$
declare e jsonb; o jsonb; usados int[] := '{}'; i int; achou int; muds jsonb := '[]'::jsonb; tit text;
begin
  if new.itens is not distinct from old.itens or new.excluido then return null; end if;
  for e in select value from jsonb_array_elements(coalesce(new.itens, '[]'::jsonb)) loop
    achou := null;
    for i in 0 .. coalesce(jsonb_array_length(old.itens), 0) - 1 loop
      if (old.itens->i->>'sid') = (e->>'sid') and not (i = any(usados)) then achou := i; exit; end if;
    end loop;
    if achou is null then continue; end if;
    usados := usados || achou; o := old.itens->achou;
    if (o->>'tom') is not null and ((e->>'tom') is distinct from (o->>'tom') or coalesce(e->>'capo','0') is distinct from coalesce(o->>'capo','0')) then
      select titulo into tit from public.cs_musicas where id = e->>'sid';
      muds := muds || jsonb_build_array(jsonb_build_object('musica', coalesce(tit, e->>'sid'), 'tom_antes', o->>'tom', 'tom_depois', e->>'tom',
        'capo_antes', nullif(coalesce(o->>'capo','0'),'0'), 'capo_depois', nullif(coalesce(e->>'capo','0'),'0')));
    end if;
  end loop;
  if jsonb_array_length(muds) > 0 then
    perform public.cs_log('tom_repertorio_alterado', 'repertorio', new.id, new.nome, jsonb_build_object('mudancas', muds));
  end if;
  return null;
end $$;

drop trigger if exists cs_ev_rep_tons on public.cs_repertorios;
create trigger cs_ev_rep_tons after update on public.cs_repertorios
  for each row execute function public.cs_ev_rep_tons();
