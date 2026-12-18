
ALTER TABLE public.solicitacoes
  ADD COLUMN IF NOT EXISTS aguardando_confirmacao boolean NOT NULL DEFAULT false;

DROP FUNCTION IF EXISTS public.get_solicitacao_publica(text);

CREATE OR REPLACE FUNCTION public.get_solicitacao_publica(p_protocolo text)
RETURNS TABLE(
  protocolo text, tipo text, status text, prioridade text,
  nome_usuario text, contato text,
  origem_local_id text, origem_descricao text, origem_lat double precision, origem_lng double precision,
  destino_local_id text, destino_descricao text,
  necessidades text[], observacoes text,
  monitor_nome text, monitor_perfil text,
  historico jsonb, criada_em timestamptz, atualizada_em timestamptz,
  numero_pessoas integer, veiculo text, responsavel text,
  aguardando_confirmacao boolean
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    s.protocolo, s.tipo, s.status, s.prioridade,
    s.nome_usuario, s.contato,
    s.origem_local_id, s.origem_descricao, s.origem_lat, s.origem_lng,
    s.destino_local_id, s.destino_descricao,
    s.necessidades, s.observacoes,
    s.monitor_nome, s.monitor_perfil,
    s.historico, s.criada_em, s.atualizada_em,
    s.numero_pessoas, s.veiculo, s.responsavel,
    s.aguardando_confirmacao
  FROM public.solicitacoes s
  WHERE s.protocolo = p_protocolo
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.marcar_crianca_encontrada(p_protocolo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_hist jsonb; v_status text; v_tipo text;
BEGIN
  SELECT status, historico, tipo INTO v_status, v_hist, v_tipo
  FROM public.solicitacoes WHERE protocolo = p_protocolo FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Solicitação não encontrada'; END IF;
  IF v_tipo <> 'crianca_perdida' THEN
    RAISE EXCEPTION 'Apenas solicitações de criança perdida podem ser encerradas como encontrada';
  END IF;
  IF v_status IN ('concluido','cancelada','encaminhada') THEN RETURN; END IF;
  UPDATE public.solicitacoes
  SET status = 'concluido', aguardando_confirmacao = true,
      historico = COALESCE(v_hist,'[]'::jsonb) || jsonb_build_array(
        jsonb_build_object('em',(extract(epoch from now())*1000)::bigint,
          'status','concluido','por','solicitante',
          'motivo','Criança encontrada (informado pelo solicitante — aguardando confirmação)'))
  WHERE protocolo = p_protocolo;
END; $$;

GRANT EXECUTE ON FUNCTION public.marcar_crianca_encontrada(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.confirmar_crianca_encontrada(p_protocolo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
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
END; $$;

GRANT EXECUTE ON FUNCTION public.confirmar_crianca_encontrada(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.reabrir_crianca_perdida(p_protocolo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_hist jsonb; v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  IF NOT (public.is_central_staff(v_uid) OR public.is_atendente(v_uid)) THEN
    RAISE EXCEPTION 'Sem permissão'; END IF;
  SELECT historico INTO v_hist FROM public.solicitacoes
    WHERE protocolo = p_protocolo FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Solicitação não encontrada'; END IF;
  UPDATE public.solicitacoes
  SET status = 'equipe_acionada', aguardando_confirmacao = false,
      historico = COALESCE(v_hist,'[]'::jsonb) || jsonb_build_array(
        jsonb_build_object('em',(extract(epoch from now())*1000)::bigint,
          'status','equipe_acionada','por',v_uid::text,
          'motivo','Reaberta — criança ainda não foi encontrada (confirmado por telefone)'))
  WHERE protocolo = p_protocolo;
END; $$;

GRANT EXECUTE ON FUNCTION public.reabrir_crianca_perdida(text) TO authenticated;
