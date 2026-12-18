
-- 1. Restrict storage SELECT on crianca-perdida-fotos to staff
DROP POLICY IF EXISTS "Equipe le foto crianca perdida" ON storage.objects;
CREATE POLICY "Equipe le foto crianca perdida"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'crianca-perdida-fotos'
    AND (public.is_central_staff(auth.uid()) OR public.is_atendente(auth.uid()))
  );

-- 2. Restrict Realtime channel access on solicitacoes-rt to staff
DROP POLICY IF EXISTS "Equipe autenticada pode ler realtime de solicitacoes" ON realtime.messages;
CREATE POLICY "Equipe autenticada pode ler realtime de solicitacoes"
  ON realtime.messages FOR SELECT TO authenticated
  USING (
    realtime.topic() = 'solicitacoes-rt'
    AND (public.is_central_staff(auth.uid()) OR public.is_atendente(auth.uid()))
  );

-- 3. Explicit write policies on avisos restricted to central staff
CREATE POLICY "central_staff_insere_avisos"
  ON public.avisos FOR INSERT TO authenticated
  WITH CHECK (public.is_central_staff(auth.uid()) AND autor_user_id = auth.uid());

CREATE POLICY "central_staff_atualiza_avisos"
  ON public.avisos FOR UPDATE TO authenticated
  USING (public.is_central_staff(auth.uid()))
  WITH CHECK (public.is_central_staff(auth.uid()));

CREATE POLICY "central_staff_remove_avisos"
  ON public.avisos FOR DELETE TO authenticated
  USING (public.is_central_staff(auth.uid()));
