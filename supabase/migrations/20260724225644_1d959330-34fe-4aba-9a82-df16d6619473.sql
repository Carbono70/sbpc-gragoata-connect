DROP POLICY IF EXISTS admin_gerencia_contatos ON public.whatsapp_emergencia_contatos;
CREATE POLICY central_emergencia_gerencia_contatos
  ON public.whatsapp_emergencia_contatos
  FOR ALL
  TO authenticated
  USING (public.is_central_emergencia(auth.uid()) OR public.is_admin_like(auth.uid()))
  WITH CHECK (public.is_central_emergencia(auth.uid()) OR public.is_admin_like(auth.uid()));