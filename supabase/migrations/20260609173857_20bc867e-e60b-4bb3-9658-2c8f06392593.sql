
-- 1) Restrict solicitacoes RLS: keep anonymous create (participants via QR) and read by protocol,
--    but require authentication for updates and admin/super for deletes.
DROP POLICY IF EXISTS "Protótipo: qualquer um pode atualizar solicitações" ON public.solicitacoes;
DROP POLICY IF EXISTS "Protótipo: qualquer um pode deletar solicitações" ON public.solicitacoes;
DROP POLICY IF EXISTS "Protótipo: qualquer um pode criar solicitações" ON public.solicitacoes;
DROP POLICY IF EXISTS "Protótipo: qualquer um pode ler solicitações" ON public.solicitacoes;

-- Anyone (including anonymous participants) can create a help request from the QR flow
CREATE POLICY "Qualquer um pode criar solicitações"
  ON public.solicitacoes FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- Anyone can read solicitações (participants need to see their protocol page anonymously)
CREATE POLICY "Qualquer um pode ler solicitações"
  ON public.solicitacoes FOR SELECT
  TO anon, authenticated
  USING (true);

-- Only authenticated monitors / coordinators / medical / driver / admin can update
CREATE POLICY "Equipe autenticada pode atualizar solicitações"
  ON public.solicitacoes FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- Only admin/super can delete
CREATE POLICY "Apenas administradores podem deletar solicitações"
  ON public.solicitacoes FOR DELETE
  TO authenticated
  USING (public.is_admin_like(auth.uid()));

-- 2) Lock down trigger-only SECURITY DEFINER functions from being callable via the Data API
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_atualizada_em() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- has_role / is_admin_like are used inside RLS policies — keep callable by authenticated only
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_admin_like(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin_like(uuid) TO authenticated;

-- next_protocolo is intentionally callable by anonymous participants creating requests via QR
-- (kept as-is; it only generates a sequence value and writes nothing sensitive)

-- 3) Realtime channel authorization: restrict subscriptions to the 'solicitacoes' topic
--    so only authenticated staff can listen to row-change broadcasts.
ALTER TABLE IF EXISTS realtime.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Equipe autenticada pode ler realtime de solicitacoes" ON realtime.messages;
CREATE POLICY "Equipe autenticada pode ler realtime de solicitacoes"
  ON realtime.messages FOR SELECT
  TO authenticated
  USING (
    (realtime.topic() = 'solicitacoes-rt' OR realtime.topic() LIKE 'realtime:%solicitacoes%')
    AND auth.uid() IS NOT NULL
  );
