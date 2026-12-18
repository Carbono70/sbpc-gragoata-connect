
-- Restrict realtime channel subscriptions to roles that need them.

DROP POLICY IF EXISTS "Equipe pode ler canal avisos-inbox" ON realtime.messages;
CREATE POLICY "Equipe pode ler canal avisos-inbox"
  ON realtime.messages FOR SELECT TO authenticated
  USING (
    realtime.topic() = 'avisos-inbox'
    AND (public.is_central_staff(auth.uid()) OR public.is_atendente(auth.uid()))
  );

DROP POLICY IF EXISTS "Central pode ler canal central-avisos" ON realtime.messages;
CREATE POLICY "Central pode ler canal central-avisos"
  ON realtime.messages FOR SELECT TO authenticated
  USING (
    realtime.topic() LIKE 'central-avisos-%'
    AND public.is_central_staff(auth.uid())
  );
