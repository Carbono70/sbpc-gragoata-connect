DROP POLICY "QR pontos são públicos para leitura" ON public.qr_pontos;
CREATE POLICY "QR pontos ativos leitura publica" ON public.qr_pontos
  FOR SELECT TO anon
  USING (ativo = true);
CREATE POLICY "QR pontos leitura autenticados" ON public.qr_pontos
  FOR SELECT TO authenticated
  USING (
    ativo = true
    OR (select public.is_admin_like((select auth.uid())))
    OR (select public.has_role((select auth.uid()), 'qrcode_operador'::app_role))
  );

DROP POLICY disponibilidade_leitura_publica ON public.disponibilidade_regras;
CREATE POLICY disponibilidade_leitura_publica_ativas ON public.disponibilidade_regras
  FOR SELECT TO anon, authenticated
  USING (ativa = true);

DROP POLICY "locais_evento leitura autenticados" ON public.locais_evento;
CREATE POLICY "locais_evento leitura autenticados ativos" ON public.locais_evento
  FOR SELECT TO authenticated
  USING (ativo = true);

DROP POLICY configuracoes_publicas_read ON storage.objects;
CREATE POLICY configuracoes_publicas_admin_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'configuracoes-publicas'
    AND (select public.is_admin_like((select auth.uid())))
  );