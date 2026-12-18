
-- 1) Novo papel homologador (ADD VALUE precisa rodar isolado; fica idempotente)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel='homologador'
                 AND enumtypid = (SELECT oid FROM pg_type WHERE typname='app_role')) THEN
    EXECUTE 'ALTER TYPE public.app_role ADD VALUE ''homologador''';
  END IF;
END $$;

-- 2) Sessão de modo homologação por usuário
CREATE TABLE IF NOT EXISTS public.homolog_sessions (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  ativo boolean NOT NULL DEFAULT false,
  papel_ativo text,
  atualizada_em timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.homolog_sessions TO authenticated;
GRANT ALL ON public.homolog_sessions TO service_role;
ALTER TABLE public.homolog_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "homolog_sessions_owner_all" ON public.homolog_sessions;
CREATE POLICY "homolog_sessions_owner_all" ON public.homolog_sessions
  FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- 3) Sequência e RPC de protocolo de homologação
CREATE SEQUENCE IF NOT EXISTS public.solicitacoes_homolog_seq START 1;
CREATE OR REPLACE FUNCTION public.next_protocolo_homolog()
RETURNS text LANGUAGE sql SET search_path='public' AS $$
  SELECT 'SBPC-H-' || lpad(nextval('public.solicitacoes_homolog_seq')::text, 4, '0');
$$;

-- 4) Helper: homologador com modo ativo
CREATE OR REPLACE FUNCTION public.is_homologador_ativo(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='public' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.homolog_sessions hs
    JOIN public.user_roles ur ON ur.user_id = hs.user_id
    WHERE hs.user_id = _user_id AND hs.ativo = true AND ur.role::text = 'homologador'
  );
$$;

-- 5) current_ambiente(): 'homolog' se homologador com modo ativo; senão 'prod'
CREATE OR REPLACE FUNCTION public.current_ambiente()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='public' AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN 'prod'
    WHEN public.is_homologador_ativo(auth.uid()) THEN 'homolog'
    ELSE 'prod'
  END;
$$;

-- 6) Estender helpers para tratar homologador ativo como qualquer papel operacional
CREATE OR REPLACE FUNCTION public.is_atendente(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='public' AS $$
  SELECT public.is_homologador_ativo(_user_id) OR EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND role::text IN (
        'monitor_acessibilidade','motorista','equipe_medica','monitor',
        'monitor_libras','monitor_cuidador'
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_central_emergencia(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='public' AS $$
  SELECT public.is_homologador_ativo(_user_id) OR EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND role::text IN (
        'super','admin','super_central',
        'coordenador_emergencia','operador_emergencia',
        'coordenador_central','operador_central','coordenador'
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_central_acessibilidade(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='public' AS $$
  SELECT public.is_homologador_ativo(_user_id) OR EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND role::text IN (
        'super','admin','super_central',
        'coordenador_acessibilidade','operador_acessibilidade',
        'coordenador_central','operador_central','coordenador'
      )
  );
$$;

-- 7) Coluna ambiente nas tabelas de dados operacionais
ALTER TABLE public.solicitacoes ADD COLUMN IF NOT EXISTS ambiente text NOT NULL DEFAULT 'prod'
  CHECK (ambiente IN ('prod','homolog'));
ALTER TABLE public.broadcasts ADD COLUMN IF NOT EXISTS ambiente text NOT NULL DEFAULT 'prod'
  CHECK (ambiente IN ('prod','homolog'));
ALTER TABLE public.avisos ADD COLUMN IF NOT EXISTS ambiente text NOT NULL DEFAULT 'prod'
  CHECK (ambiente IN ('prod','homolog'));

-- default = current_ambiente() para novas inserções autenticadas
ALTER TABLE public.solicitacoes ALTER COLUMN ambiente SET DEFAULT public.current_ambiente();
ALTER TABLE public.broadcasts ALTER COLUMN ambiente SET DEFAULT public.current_ambiente();
ALTER TABLE public.avisos ALTER COLUMN ambiente SET DEFAULT public.current_ambiente();

CREATE INDEX IF NOT EXISTS solicitacoes_ambiente_status_idx ON public.solicitacoes (ambiente, status);

-- 8) Atualizar policies de solicitacoes para filtrar por ambiente
DROP POLICY IF EXISTS "Equipe com função pode ler solicitações" ON public.solicitacoes;
CREATE POLICY "Equipe com função pode ler solicitações" ON public.solicitacoes
  FOR SELECT TO authenticated
  USING ((is_central_staff(auth.uid()) OR is_atendente(auth.uid()))
         AND ambiente = public.current_ambiente());

DROP POLICY IF EXISTS "Qualquer um pode criar solicitações" ON public.solicitacoes;
CREATE POLICY "Qualquer um pode criar solicitações" ON public.solicitacoes
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    ambiente = public.current_ambiente()
    AND status = ANY (ARRAY['aguardando','aguardando_coordenacao','emergencia_registrada'])
    AND tipo = ANY (ARRAY['acessibilidade','transporte','emergencia','crianca_perdida'])
    AND prioridade = ANY (ARRAY['baixa','normal','alta','urgente','critica'])
    AND monitor_nome IS NULL AND monitor_perfil IS NULL AND observacao_interna IS NULL
    AND jsonb_typeof(historico) = 'array' AND jsonb_array_length(historico) <= 1
    AND (jsonb_array_length(historico) = 0 OR ((historico->0)->>'status') = status)
    AND char_length(COALESCE(nome_usuario,'')) <= 200
    AND char_length(COALESCE(contato,'')) <= 200
    AND char_length(COALESCE(observacoes,'')) <= 2000
    AND char_length(COALESCE(origem_descricao,'')) <= 500
    AND char_length(COALESCE(destino_descricao,'')) <= 500
    AND COALESCE(array_length(necessidades,1),0) <= 30
  );

DROP POLICY IF EXISTS "Staff da central daquele tipo pode atualizar" ON public.solicitacoes;
CREATE POLICY "Staff da central daquele tipo pode atualizar" ON public.solicitacoes
  FOR UPDATE TO authenticated
  USING (
    ambiente = public.current_ambiente()
    AND (is_atendente(auth.uid())
         OR ((tipo = ANY (ARRAY['acessibilidade','transporte'])) AND is_central_acessibilidade(auth.uid()))
         OR ((tipo = ANY (ARRAY['emergencia','crianca_perdida'])) AND is_central_emergencia(auth.uid())))
  )
  WITH CHECK (
    ambiente = public.current_ambiente()
    AND (is_atendente(auth.uid())
         OR ((tipo = ANY (ARRAY['acessibilidade','transporte'])) AND is_central_acessibilidade(auth.uid()))
         OR ((tipo = ANY (ARRAY['emergencia','crianca_perdida'])) AND is_central_emergencia(auth.uid())))
  );

-- Delete: admin nunca é homologador (is_admin_like não foi alterado) → prod-only, o que é desejável
DROP POLICY IF EXISTS "Apenas administradores podem deletar solicitações" ON public.solicitacoes;
CREATE POLICY "Apenas administradores podem deletar solicitações" ON public.solicitacoes
  FOR DELETE TO authenticated
  USING (is_admin_like(auth.uid()) AND ambiente = 'prod');

-- 9) Policies de broadcasts com ambiente
DROP POLICY IF EXISTS "broadcasts_select" ON public.broadcasts;
CREATE POLICY "broadcasts_select" ON public.broadcasts
  FOR SELECT TO authenticated
  USING ((is_central_staff(auth.uid()) OR is_atendente(auth.uid()))
         AND ambiente = public.current_ambiente());

DROP POLICY IF EXISTS "broadcasts_insert_staff" ON public.broadcasts;
CREATE POLICY "broadcasts_insert_staff" ON public.broadcasts
  FOR INSERT TO authenticated
  WITH CHECK (is_central_staff(auth.uid()) AND ambiente = public.current_ambiente());

DROP POLICY IF EXISTS "broadcasts_delete_staff" ON public.broadcasts;
CREATE POLICY "broadcasts_delete_staff" ON public.broadcasts
  FOR DELETE TO authenticated
  USING ((is_admin_like(auth.uid()) OR is_central_staff(auth.uid()))
         AND ambiente = public.current_ambiente());

-- 10) Policies de avisos com ambiente
DROP POLICY IF EXISTS "central_staff_le_da_sua_central" ON public.avisos;
CREATE POLICY "central_staff_le_da_sua_central" ON public.avisos
  FOR SELECT TO authenticated
  USING (
    ambiente = public.current_ambiente()
    AND (((central = 'acessibilidade') AND is_central_acessibilidade(auth.uid()))
         OR ((central = 'emergencia') AND is_central_emergencia(auth.uid())))
  );

DROP POLICY IF EXISTS "atendente_le_seus_da_sua_central" ON public.avisos;
CREATE POLICY "atendente_le_seus_da_sua_central" ON public.avisos
  FOR SELECT TO authenticated
  USING (
    ambiente = public.current_ambiente()
    AND is_atendente(auth.uid())
    AND (
      ((central = 'emergencia') AND EXISTS (SELECT 1 FROM user_roles ur
        WHERE ur.user_id = auth.uid() AND ur.role::text = 'equipe_medica'))
      OR ((central = 'acessibilidade') AND EXISTS (SELECT 1 FROM user_roles ur
        WHERE ur.user_id = auth.uid() AND ur.role::text IN ('monitor_acessibilidade','motorista','monitor')))
    )
    AND (alvo_tipo = 'todos'
         OR (alvo_tipo = 'individual' AND alvo_user_id = auth.uid())
         OR (alvo_tipo = 'papel' AND EXISTS (SELECT 1 FROM user_roles ur2
             WHERE ur2.user_id = auth.uid() AND ur2.role::text = avisos.alvo_papel)))
  );

DROP POLICY IF EXISTS "central_da_central_insere_avisos" ON public.avisos;
CREATE POLICY "central_da_central_insere_avisos" ON public.avisos
  FOR INSERT TO authenticated
  WITH CHECK (
    ambiente = public.current_ambiente()
    AND autor_user_id = auth.uid()
    AND (((central = 'acessibilidade') AND is_central_acessibilidade(auth.uid()))
         OR ((central = 'emergencia') AND is_central_emergencia(auth.uid())))
  );

DROP POLICY IF EXISTS "central_da_central_atualiza_avisos" ON public.avisos;
CREATE POLICY "central_da_central_atualiza_avisos" ON public.avisos
  FOR UPDATE TO authenticated
  USING (ambiente = public.current_ambiente()
         AND (((central = 'acessibilidade') AND is_central_acessibilidade(auth.uid()))
              OR ((central = 'emergencia') AND is_central_emergencia(auth.uid()))))
  WITH CHECK (ambiente = public.current_ambiente()
         AND (((central = 'acessibilidade') AND is_central_acessibilidade(auth.uid()))
              OR ((central = 'emergencia') AND is_central_emergencia(auth.uid()))));

DROP POLICY IF EXISTS "central_da_central_remove_avisos" ON public.avisos;
CREATE POLICY "central_da_central_remove_avisos" ON public.avisos
  FOR DELETE TO authenticated
  USING (ambiente = public.current_ambiente()
         AND (((central = 'acessibilidade') AND is_central_acessibilidade(auth.uid()))
              OR ((central = 'emergencia') AND is_central_emergencia(auth.uid()))));

-- 11) mensagens: herda ambiente da solicitação (via join)
DROP POLICY IF EXISTS "mensagens_select_envolvidos" ON public.mensagens;
CREATE POLICY "mensagens_select_envolvidos" ON public.mensagens
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.solicitacoes s
            WHERE s.protocolo = mensagens.protocolo
              AND s.ambiente = public.current_ambiente())
    AND (is_central_staff(auth.uid())
         OR EXISTS (SELECT 1 FROM public.solicitacoes s2
                    WHERE s2.protocolo = mensagens.protocolo AND s2.atendente_user_id = auth.uid()))
  );

DROP POLICY IF EXISTS "mensagens_insert_self" ON public.mensagens;
CREATE POLICY "mensagens_insert_self" ON public.mensagens
  FOR INSERT TO authenticated
  WITH CHECK (
    autor_user_id = auth.uid()
    AND EXISTS (SELECT 1 FROM public.solicitacoes s
                WHERE s.protocolo = mensagens.protocolo
                  AND s.ambiente = public.current_ambiente())
    AND (is_central_staff(auth.uid())
         OR EXISTS (SELECT 1 FROM public.solicitacoes s2
                    WHERE s2.protocolo = mensagens.protocolo AND s2.atendente_user_id = auth.uid()))
  );

-- 12) push_subscriptions_publicas: herda ambiente da solicitação
DROP POLICY IF EXISTS "Qualquer um pode registrar push para um protocolo válido" ON public.push_subscriptions_publicas;
CREATE POLICY "Qualquer um pode registrar push para um protocolo válido"
  ON public.push_subscriptions_publicas
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.solicitacoes s
            WHERE s.protocolo = push_subscriptions_publicas.protocolo
              AND s.ambiente = public.current_ambiente())
  );

-- 13) Ajustar funções que operam por protocolo para respeitar ambiente
CREATE OR REPLACE FUNCTION public.get_solicitacao_publica(p_protocolo text)
RETURNS TABLE(protocolo text, tipo text, status text, prioridade text,
  nome_usuario text, contato text, origem_local_id text, origem_descricao text,
  origem_lat double precision, origem_lng double precision, destino_local_id text,
  destino_descricao text, necessidades text[], observacoes text, monitor_nome text,
  monitor_perfil text, historico jsonb, criada_em timestamptz, atualizada_em timestamptz,
  numero_pessoas integer, veiculo text, responsavel text, aguardando_confirmacao boolean,
  origem_tipo text, origem_marcada_lat double precision, origem_marcada_lng double precision)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='public' AS $$
  SELECT s.protocolo, s.tipo, s.status, s.prioridade, s.nome_usuario, s.contato,
    s.origem_local_id, s.origem_descricao, s.origem_lat, s.origem_lng,
    s.destino_local_id, s.destino_descricao, s.necessidades, s.observacoes,
    s.monitor_nome, s.monitor_perfil, s.historico, s.criada_em, s.atualizada_em,
    s.numero_pessoas, s.veiculo, s.responsavel, s.aguardando_confirmacao,
    s.origem_tipo, s.origem_marcada_lat, s.origem_marcada_lng
  FROM public.solicitacoes s
  WHERE s.protocolo = p_protocolo
  LIMIT 1;
$$;
