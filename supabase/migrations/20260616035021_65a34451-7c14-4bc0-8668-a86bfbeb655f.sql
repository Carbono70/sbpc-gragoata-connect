
-- 1) Realtime: restrict 'atendente-rt' topic (broadcasts + solicitacoes changes) to staff/atendentes
DROP POLICY IF EXISTS "Atendentes podem ler canal atendente-rt" ON realtime.messages;
CREATE POLICY "Atendentes podem ler canal atendente-rt"
ON realtime.messages
FOR SELECT
TO authenticated
USING (
  realtime.topic() = 'atendente-rt'
  AND (
    public.is_atendente(auth.uid())
    OR public.is_central_staff(auth.uid())
  )
);

-- 2) push_subscriptions_publicas: allow anonymous/authenticated INSERT only when the protocolo exists.
--    NO SELECT/UPDATE/DELETE policies are added — credentials (endpoint/p256dh/auth) remain
--    unreadable via the Data API; only service_role (server functions) can read/delete them.
DROP POLICY IF EXISTS "Qualquer um pode registrar push para um protocolo válido" ON public.push_subscriptions_publicas;
CREATE POLICY "Qualquer um pode registrar push para um protocolo válido"
ON public.push_subscriptions_publicas
FOR INSERT
TO anon, authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.solicitacoes s WHERE s.protocolo = push_subscriptions_publicas.protocolo
  )
);

-- Ensure required grants exist for the INSERT path (no SELECT to anon/authenticated by design)
GRANT INSERT ON public.push_subscriptions_publicas TO anon, authenticated;
GRANT ALL ON public.push_subscriptions_publicas TO service_role;
