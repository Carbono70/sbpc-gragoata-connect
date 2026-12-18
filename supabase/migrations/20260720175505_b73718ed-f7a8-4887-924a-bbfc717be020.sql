
-- Permite qrcode_operador (além dos admins) gerenciar pontos de QR code
DROP POLICY IF EXISTS "QR pontos inserir por operadores" ON public.qr_pontos;
DROP POLICY IF EXISTS "QR pontos atualizar por operadores" ON public.qr_pontos;
DROP POLICY IF EXISTS "QR pontos remover por operadores" ON public.qr_pontos;

CREATE POLICY "QR pontos inserir por operadores"
  ON public.qr_pontos
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin_like(auth.uid())
    OR public.has_role(auth.uid(), 'qrcode_operador'::public.app_role)
  );

CREATE POLICY "QR pontos atualizar por operadores"
  ON public.qr_pontos
  FOR UPDATE
  TO authenticated
  USING (
    public.is_admin_like(auth.uid())
    OR public.has_role(auth.uid(), 'qrcode_operador'::public.app_role)
  )
  WITH CHECK (
    public.is_admin_like(auth.uid())
    OR public.has_role(auth.uid(), 'qrcode_operador'::public.app_role)
  );

CREATE POLICY "QR pontos remover por operadores"
  ON public.qr_pontos
  FOR DELETE
  TO authenticated
  USING (
    public.is_admin_like(auth.uid())
    OR public.has_role(auth.uid(), 'qrcode_operador'::public.app_role)
  );
