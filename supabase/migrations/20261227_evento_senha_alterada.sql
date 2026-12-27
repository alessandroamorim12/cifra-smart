-- registro de eventos aceita 'senha_alterada' (troca de senha pelo próprio usuário logado)
CREATE OR REPLACE FUNCTION public.cs_registrar_acesso(p_acao text, p_dispositivo text DEFAULT ''::text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null or p_acao not in ('login','logout','senha_alterada') then return; end if;
  perform public.cs_log(p_acao, 'conta', auth.uid()::text, null, jsonb_build_object('dispositivo', left(coalesce(p_dispositivo,''), 120)));
end $function$;
