-- Dados do Pix configuráveis pelo Administrador Master + registro do clique em "Copiar código Pix".
-- Aplicada no Supabase em 28/12/2026 com o nome cifra_smart_pix_config.

create table if not exists public.cs_config(
  chave text primary key,
  valor jsonb not null,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid
);
alter table public.cs_config enable row level security;
revoke all on public.cs_config from anon, authenticated;

insert into public.cs_config(chave, valor) values ('pix', jsonb_build_object(
  'chave','apoio@cifrasmart.com.br','nome','ALESSANDRO M AMORIM','cidade','CAMPO GRANDE','valores',jsonb_build_array(10,20,50)))
on conflict (chave) do nothing;

-- leitura pública (são os dados que aparecem na tela de doação)
create or replace function public.cs_pix_config() returns jsonb
language sql stable security definer set search_path = public as $$
  select valor from public.cs_config where chave = 'pix'
$$;
revoke all on function public.cs_pix_config() from public;
grant execute on function public.cs_pix_config() to anon, authenticated;

-- gravação: só o Administrador Master, com validação e registro do antes/depois
create or replace function public.cs_pix_config_salvar(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_chave text; v_nome text; v_cidade text; v_vals jsonb; v_antes jsonb; v_novo jsonb; x jsonb;
begin
  if not public.cs_master() then raise exception 'Só o Administrador Master altera os dados do Pix.'; end if;
  v_chave := trim(coalesce(p->>'chave',''));
  if v_chave ~ '@' then
    v_chave := lower(v_chave);
    if v_chave !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' or char_length(v_chave) > 77 then raise exception 'Chave Pix (e-mail) inválida.'; end if;
  elsif v_chave ~ '^\+55[0-9]{10,11}$' then null;
  elsif v_chave ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then v_chave := lower(v_chave);
  elsif v_chave ~ '^[0-9]{11}$' or v_chave ~ '^[0-9]{14}$' then null;
  else raise exception 'Chave Pix inválida. Use e-mail, CPF, CNPJ, celular (+55…) ou chave aleatória.';
  end if;
  v_nome := upper(trim(coalesce(p->>'nome','')));
  if v_nome !~ '^[A-Z0-9 .-]{3,25}$' then raise exception 'Nome do recebedor: de 3 a 25 letras, sem acentos.'; end if;
  v_cidade := upper(trim(coalesce(p->>'cidade','')));
  if v_cidade !~ '^[A-Z0-9 .-]{2,15}$' then raise exception 'Cidade: de 2 a 15 letras, sem acentos.'; end if;
  v_vals := coalesce(p->'valores','[]'::jsonb);
  if jsonb_typeof(v_vals) <> 'array' or jsonb_array_length(v_vals) > 6 then raise exception 'Valores sugeridos: até 6 valores.'; end if;
  for x in select * from jsonb_array_elements(v_vals) loop
    if jsonb_typeof(x) <> 'number' or (x)::text::numeric < 1 or (x)::text::numeric > 100000 then raise exception 'Cada valor sugerido deve ficar entre R$ 1 e R$ 100.000.'; end if;
  end loop;
  select coalesce(jsonb_agg(v order by v), '[]'::jsonb) into v_vals from (select distinct round((e)::text::numeric, 2) v from jsonb_array_elements(v_vals) e) s;
  v_novo := jsonb_build_object('chave',v_chave,'nome',v_nome,'cidade',v_cidade,'valores',v_vals);
  select valor into v_antes from public.cs_config where chave = 'pix';
  insert into public.cs_config(chave, valor, atualizado_em, atualizado_por) values ('pix', v_novo, now(), auth.uid())
  on conflict (chave) do update set valor = excluded.valor, atualizado_em = now(), atualizado_por = auth.uid();
  perform public.cs_log('pix_config_alterada','config','pix', v_chave, jsonb_build_object('antes', v_antes, 'depois', v_novo), auth.uid());
  return v_novo;
end $$;
revoke all on function public.cs_pix_config_salvar(jsonb) from public;
grant execute on function public.cs_pix_config_salvar(jsonb) to authenticated;

-- nova situação "copiou" (só tocou em Copiar código Pix)
alter table public.cs_doacoes drop constraint if exists cs_doacoes_status_check;
alter table public.cs_doacoes add constraint cs_doacoes_status_check check (status in ('copiou','informada','confirmada'));
alter table public.cs_doacoes add column if not exists copiado_em timestamptz;
alter table public.cs_doacoes add column if not exists informado_em timestamptz;
update public.cs_doacoes set informado_em = criado_em where informado_em is null and status <> 'copiou';

create or replace function public.cs_doacao_copiou(p_valor numeric, p_codigo text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_st text; v_uid uuid := auth.uid(); v_nome text; v_email text;
begin
  p_codigo := upper(trim(coalesce(p_codigo,'')));
  if p_codigo !~ '^CS[A-Z0-9]{4,12}$' then raise exception 'Código de doação inválido.'; end if;
  if p_valor is not null and (p_valor < 1 or p_valor > 100000) then raise exception 'Valor de doação inválido.'; end if;
  select id, status into v_id, v_st from public.cs_doacoes where codigo = p_codigo;
  if v_id is not null then
    update public.cs_doacoes set copiado_em = now(), valor = case when status = 'copiou' then round(p_valor,2) else valor end where id = v_id;
    return v_id;
  end if;
  if (select count(*) from public.cs_doacoes where criado_em > now() - interval '1 hour') >= 60 then
    raise exception 'Muitos registros de doação nesta hora. Tente de novo mais tarde.';
  end if;
  if v_uid is not null then select nome, email into v_nome, v_email from public.cs_perfis where id = v_uid; end if;
  insert into public.cs_doacoes(usuario_id, usuario_nome, usuario_email, valor, codigo, status, copiado_em)
  values (v_uid, v_nome, v_email, round(p_valor,2), p_codigo, 'copiou', now()) returning id into v_id;
  perform public.cs_log('doacao_copiou','doacao',v_id::text, coalesce(v_nome,'Anônimo'), jsonb_build_object('valor', p_valor, 'codigo', p_codigo), v_uid);
  return v_id;
end $$;
revoke all on function public.cs_doacao_copiou(numeric, text) from public;
grant execute on function public.cs_doacao_copiou(numeric, text) to anon, authenticated;

-- "Já fiz a doação": se o código já foi copiado, atualiza o mesmo registro
create or replace function public.cs_registrar_doacao(p_valor numeric, p_codigo text, p_nome text default null, p_mensagem text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_st text; v_uid uuid := auth.uid(); v_nome text; v_email text;
begin
  p_codigo := upper(trim(coalesce(p_codigo,'')));
  if p_codigo !~ '^CS[A-Z0-9]{4,12}$' then raise exception 'Código de doação inválido.'; end if;
  if p_valor is not null and (p_valor < 1 or p_valor > 100000) then raise exception 'Valor de doação inválido.'; end if;
  if v_uid is not null then select nome, email into v_nome, v_email from public.cs_perfis where id = v_uid; end if;
  select id, status into v_id, v_st from public.cs_doacoes where codigo = p_codigo;
  if v_id is not null and v_st <> 'copiou' then return v_id; end if;
  if v_id is not null then
    update public.cs_doacoes set status = 'informada', informado_em = now(), valor = round(p_valor,2),
      usuario_id = coalesce(usuario_id, v_uid), usuario_nome = coalesce(usuario_nome, v_nome), usuario_email = coalesce(usuario_email, v_email),
      nome_informado = nullif(left(trim(coalesce(p_nome,'')),80),''), mensagem = nullif(left(trim(coalesce(p_mensagem,'')),300),'')
    where id = v_id;
  else
    if (select count(*) from public.cs_doacoes where criado_em > now() - interval '1 hour') >= 60 then
      raise exception 'Muitos registros de doação nesta hora. Tente de novo mais tarde.';
    end if;
    insert into public.cs_doacoes(usuario_id, usuario_nome, usuario_email, nome_informado, valor, codigo, mensagem, informado_em)
    values (v_uid, v_nome, v_email, nullif(left(trim(coalesce(p_nome,'')),80),''), round(p_valor,2), p_codigo, nullif(left(trim(coalesce(p_mensagem,'')),300),''), now())
    returning id into v_id;
  end if;
  perform public.cs_log('doacao_informada','doacao',v_id::text, coalesce(v_nome, nullif(trim(coalesce(p_nome,'')),''), 'Anônimo'),
    jsonb_build_object('valor', p_valor, 'codigo', p_codigo), v_uid);
  return v_id;
end $$;

-- desfazer a confirmação volta para "copiou" quando a pessoa nunca tocou em "Já fiz a doação"
create or replace function public.cs_confirmar_doacao(p_id uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
declare d public.cs_doacoes;
begin
  if not public.cs_master() then raise exception 'Só o Administrador Master confirma doações.'; end if;
  update public.cs_doacoes set status = case when p_ok then 'confirmada' when informado_em is null then 'copiou' else 'informada' end,
    confirmado_por = case when p_ok then auth.uid() end, confirmado_em = case when p_ok then now() end
  where id = p_id returning * into d;
  if d.id is null then raise exception 'Doação não encontrada.'; end if;
  perform public.cs_log(case when p_ok then 'doacao_confirmada' else 'doacao_desmarcada' end,'doacao',d.id::text,
    coalesce(d.usuario_nome, d.nome_informado, 'Anônimo'), jsonb_build_object('valor', d.valor, 'codigo', d.codigo), auth.uid());
end $$;
