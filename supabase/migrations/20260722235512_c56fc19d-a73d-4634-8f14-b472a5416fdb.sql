
ALTER TABLE public.solicitacoes
  ADD COLUMN IF NOT EXISTS origem_tipo text,
  ADD COLUMN IF NOT EXISTS origem_marcada_lat double precision,
  ADD COLUMN IF NOT EXISTS origem_marcada_lng double precision;

ALTER TABLE public.solicitacoes
  DROP CONSTRAINT IF EXISTS solicitacoes_origem_tipo_check;

ALTER TABLE public.solicitacoes
  ADD CONSTRAINT solicitacoes_origem_tipo_check
  CHECK (origem_tipo IS NULL OR origem_tipo IN ('gps','local','qr','descricao'));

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
  numero_pessoas int, veiculo text, responsavel text,
  aguardando_confirmacao boolean,
  origem_tipo text, origem_marcada_lat double precision, origem_marcada_lng double precision
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    s.protocolo, s.tipo, s.status, s.prioridade,
    s.nome_usuario, s.contato,
    s.origem_local_id, s.origem_descricao, s.origem_lat, s.origem_lng,
    s.destino_local_id, s.destino_descricao,
    s.necessidades, s.observacoes,
    s.monitor_nome, s.monitor_perfil,
    s.historico, s.criada_em, s.atualizada_em,
    s.numero_pessoas, s.veiculo, s.responsavel,
    s.aguardando_confirmacao,
    s.origem_tipo, s.origem_marcada_lat, s.origem_marcada_lng
  FROM public.solicitacoes s
  WHERE s.protocolo = p_protocolo
  LIMIT 1;
$$;
