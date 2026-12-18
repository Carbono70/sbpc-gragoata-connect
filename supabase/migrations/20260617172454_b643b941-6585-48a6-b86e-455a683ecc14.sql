-- Expira broadcasts vinculados ao protocolo quando a solicitação é concluída/cancelada/confirmada.

CREATE OR REPLACE FUNCTION public.expirar_broadcasts_protocolo(p_protocolo text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.broadcasts
     SET expira_em = now()
   WHERE (payload->>'protocolo') = p_protocolo
     AND (expira_em IS NULL OR expira_em > now());
$$;

GRANT EXECUTE ON FUNCTION public.expirar_broadcasts_protocolo(text) TO authenticated, anon, service_role;

-- Atualiza confirmar_crianca_encontrada para expirar broadcasts
CREATE OR REPLACE FUNCTION public.confirmar_crianca_encontrada(p_protocolo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_hist jsonb; v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  IF NOT (public.is_central_staff(v_uid) OR public.is_atendente(v_uid)) THEN
    RAISE EXCEPTION 'Sem permissão'; END IF;
  SELECT historico INTO v_hist FROM public.solicitacoes
    WHERE protocolo = p_protocolo FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Solicitação não encontrada'; END IF;
  UPDATE public.solicitacoes
  SET status = 'concluido', aguardando_confirmacao = false,
      historico = COALESCE(v_hist,'[]'::jsonb) || jsonb_build_array(
        jsonb_build_object('em',(extract(epoch from now())*1000)::bigint,
          'status','concluido','por',v_uid::text,
          'motivo','Confirmada por telefone pela central'))
  WHERE protocolo = p_protocolo;

  PERFORM public.expirar_broadcasts_protocolo(p_protocolo);
END; $function$;

-- Atualiza cancelar_solicitacao_publica para expirar broadcasts
CREATE OR REPLACE FUNCTION public.cancelar_solicitacao_publica(p_protocolo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_hist jsonb;
  v_status text;
BEGIN
  SELECT status, historico INTO v_status, v_hist
  FROM public.solicitacoes
  WHERE protocolo = p_protocolo
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Solicitação não encontrada';
  END IF;

  IF v_status IN ('concluido','cancelada','encaminhada') THEN
    RETURN;
  END IF;

  UPDATE public.solicitacoes
  SET status = 'cancelada',
      historico = COALESCE(v_hist, '[]'::jsonb) || jsonb_build_array(
        jsonb_build_object('em', (extract(epoch from now())*1000)::bigint, 'status', 'cancelada')
      )
  WHERE protocolo = p_protocolo;

  PERFORM public.expirar_broadcasts_protocolo(p_protocolo);
END;
$function$;

-- Expira broadcasts ativos das duas solicitações de teste já resolvidas / encerradas
UPDATE public.broadcasts
   SET expira_em = now()
 WHERE tipo = 'crianca_perdida_validada'
   AND (payload->>'protocolo') IN (
     SELECT protocolo FROM public.solicitacoes
     WHERE protocolo = ANY(ARRAY['SBPC-1060','SBPC-1048'])
       AND status IN ('concluido','cancelada','encaminhada')
   )
   AND (expira_em IS NULL OR expira_em > now());
