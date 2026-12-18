
-- 1. Add new app_role values (use role::text comparisons later so we don't
-- need to reference these literals as enum labels inside this same transaction)
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'operador_acessibilidade';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'coordenador_acessibilidade';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'operador_emergencia';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'coordenador_emergencia';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'super_central';

-- 2. Helper functions per central (text comparison avoids the same-transaction enum issue)
CREATE OR REPLACE FUNCTION public.is_central_acessibilidade(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND role::text IN (
        'super','admin','super_central',
        'coordenador_acessibilidade','operador_acessibilidade',
        -- legados (continuam podendo atuar nas duas centrais)
        'coordenador_central','operador_central','coordenador'
      )
  )
$$;

CREATE OR REPLACE FUNCTION public.is_central_emergencia(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND role::text IN (
        'super','admin','super_central',
        'coordenador_emergencia','operador_emergencia',
        'coordenador_central','operador_central','coordenador'
      )
  )
$$;

-- is_central_staff agora é união das duas (preserva assinatura existente)
CREATE OR REPLACE FUNCTION public.is_central_staff(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_central_acessibilidade(_user_id)
      OR public.is_central_emergencia(_user_id)
$$;

GRANT EXECUTE ON FUNCTION public.is_central_acessibilidade(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_central_emergencia(uuid) TO authenticated;

-- 3. UPDATE em solicitacoes: precisa ser staff da central daquele tipo,
-- ou atendente designado (atendentes seguem permitidos para atender chamados)
DROP POLICY IF EXISTS "Equipe com função pode atualizar solicitações" ON public.solicitacoes;

CREATE POLICY "Staff da central daquele tipo pode atualizar"
ON public.solicitacoes
FOR UPDATE
TO authenticated
USING (
  public.is_atendente(auth.uid())
  OR (tipo IN ('acessibilidade','transporte') AND public.is_central_acessibilidade(auth.uid()))
  OR (tipo IN ('emergencia','crianca_perdida') AND public.is_central_emergencia(auth.uid()))
)
WITH CHECK (
  public.is_atendente(auth.uid())
  OR (tipo IN ('acessibilidade','transporte') AND public.is_central_acessibilidade(auth.uid()))
  OR (tipo IN ('emergencia','crianca_perdida') AND public.is_central_emergencia(auth.uid()))
);

-- 4. RPCs de criança perdida agora exigem central de emergência
CREATE OR REPLACE FUNCTION public.confirmar_crianca_encontrada(p_protocolo text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_hist jsonb; v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  IF NOT (public.is_central_emergencia(v_uid) OR public.is_atendente(v_uid)) THEN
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
END; $$;

CREATE OR REPLACE FUNCTION public.reabrir_crianca_perdida(p_protocolo text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_hist jsonb; v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  IF NOT (public.is_central_emergencia(v_uid) OR public.is_atendente(v_uid)) THEN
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

-- 5. Avisos: nova coluna 'central'
ALTER TABLE public.avisos
  ADD COLUMN IF NOT EXISTS central text;

-- Backfill: avisos antigos ficam visíveis para a central de acessibilidade
UPDATE public.avisos SET central = 'acessibilidade' WHERE central IS NULL;

ALTER TABLE public.avisos
  ALTER COLUMN central SET NOT NULL,
  ALTER COLUMN central SET DEFAULT 'acessibilidade';

ALTER TABLE public.avisos
  DROP CONSTRAINT IF EXISTS avisos_central_check;
ALTER TABLE public.avisos
  ADD CONSTRAINT avisos_central_check CHECK (central IN ('acessibilidade','emergencia'));

-- Substituir políticas de SELECT por versões com escopo de central
DROP POLICY IF EXISTS "central_staff_le_tudo" ON public.avisos;
DROP POLICY IF EXISTS "atendente_le_seus" ON public.avisos;

CREATE POLICY "central_staff_le_da_sua_central" ON public.avisos
FOR SELECT TO authenticated
USING (
  (central = 'acessibilidade' AND public.is_central_acessibilidade(auth.uid()))
  OR (central = 'emergencia'    AND public.is_central_emergencia(auth.uid()))
);

CREATE POLICY "atendente_le_seus_da_sua_central" ON public.avisos
FOR SELECT TO authenticated
USING (
  public.is_atendente(auth.uid())
  AND (
    (central = 'emergencia' AND EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role::text = 'equipe_medica'
    ))
    OR (central = 'acessibilidade' AND EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.role::text IN ('monitor_acessibilidade','motorista','monitor')
    ))
  )
  AND (
    alvo_tipo = 'todos'
    OR (alvo_tipo = 'individual' AND alvo_user_id = auth.uid())
    OR (alvo_tipo = 'papel' AND EXISTS (
      SELECT 1 FROM public.user_roles ur2
      WHERE ur2.user_id = auth.uid() AND ur2.role::text = avisos.alvo_papel
    ))
  )
);

-- INSERT/UPDATE/DELETE em avisos: autor precisa pertencer à central que está escrevendo
DROP POLICY IF EXISTS "central_staff_insere_avisos" ON public.avisos;
DROP POLICY IF EXISTS "central_staff_atualiza_avisos" ON public.avisos;
DROP POLICY IF EXISTS "central_staff_remove_avisos" ON public.avisos;

CREATE POLICY "central_da_central_insere_avisos"
  ON public.avisos FOR INSERT TO authenticated
  WITH CHECK (
    autor_user_id = auth.uid()
    AND (
      (central = 'acessibilidade' AND public.is_central_acessibilidade(auth.uid()))
      OR (central = 'emergencia'    AND public.is_central_emergencia(auth.uid()))
    )
  );

CREATE POLICY "central_da_central_atualiza_avisos"
  ON public.avisos FOR UPDATE TO authenticated
  USING (
    (central = 'acessibilidade' AND public.is_central_acessibilidade(auth.uid()))
    OR (central = 'emergencia'    AND public.is_central_emergencia(auth.uid()))
  )
  WITH CHECK (
    (central = 'acessibilidade' AND public.is_central_acessibilidade(auth.uid()))
    OR (central = 'emergencia'    AND public.is_central_emergencia(auth.uid()))
  );

CREATE POLICY "central_da_central_remove_avisos"
  ON public.avisos FOR DELETE TO authenticated
  USING (
    (central = 'acessibilidade' AND public.is_central_acessibilidade(auth.uid()))
    OR (central = 'emergencia'    AND public.is_central_emergencia(auth.uid()))
  );
