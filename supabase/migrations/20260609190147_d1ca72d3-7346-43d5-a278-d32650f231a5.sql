
-- 1. Replace open SELECT policy: only authenticated staff can read the table directly
DROP POLICY IF EXISTS "Qualquer um pode ler solicitações" ON public.solicitacoes;

CREATE POLICY "Equipe autenticada pode ler solicitações"
ON public.solicitacoes
FOR SELECT
TO authenticated
USING (auth.uid() IS NOT NULL);

REVOKE SELECT ON public.solicitacoes FROM anon;

-- 2. Tighten UPDATE policy to require a staff role (any role in user_roles)
DROP POLICY IF EXISTS "Equipe autenticada pode atualizar solicitações" ON public.solicitacoes;

CREATE POLICY "Equipe com função pode atualizar solicitações"
ON public.solicitacoes
FOR UPDATE
TO authenticated
USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid()));

-- 3. Safe public lookup by protocolo — excludes observacao_interna
CREATE OR REPLACE FUNCTION public.get_solicitacao_publica(p_protocolo text)
RETURNS TABLE (
  protocolo text,
  tipo text,
  status text,
  prioridade text,
  nome_usuario text,
  contato text,
  origem_local_id text,
  origem_descricao text,
  origem_lat double precision,
  origem_lng double precision,
  destino_local_id text,
  destino_descricao text,
  necessidades text[],
  observacoes text,
  monitor_nome text,
  monitor_perfil text,
  historico jsonb,
  criada_em timestamptz,
  atualizada_em timestamptz,
  numero_pessoas integer,
  veiculo text,
  responsavel text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    s.protocolo, s.tipo, s.status, s.prioridade,
    s.nome_usuario, s.contato,
    s.origem_local_id, s.origem_descricao, s.origem_lat, s.origem_lng,
    s.destino_local_id, s.destino_descricao,
    s.necessidades, s.observacoes,
    s.monitor_nome, s.monitor_perfil,
    s.historico, s.criada_em, s.atualizada_em,
    s.numero_pessoas, s.veiculo, s.responsavel
  FROM public.solicitacoes s
  WHERE s.protocolo = p_protocolo
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_solicitacao_publica(text) TO anon, authenticated;

-- 4. Allow the original requester to cancel by protocolo (no staff role needed)
CREATE OR REPLACE FUNCTION public.cancelar_solicitacao_publica(p_protocolo text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
END;
$$;

GRANT EXECUTE ON FUNCTION public.cancelar_solicitacao_publica(text) TO anon, authenticated;
