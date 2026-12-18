CREATE POLICY atendentes_self_insert ON public.atendentes
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_atendente(auth.uid()));