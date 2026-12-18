
-- Sequence para qrcodeid (numérico curto começando em 1001)
CREATE SEQUENCE IF NOT EXISTS public.qr_pontos_seq START WITH 1001 INCREMENT BY 1;

-- Tabela de pontos de instalação de QR codes
CREATE TABLE public.qr_pontos (
  qrcodeid bigint PRIMARY KEY DEFAULT nextval('public.qr_pontos_seq'),
  nome text NOT NULL,
  local_id text,
  descricao text,
  lat double precision,
  lng double precision,
  precisao_metros double precision,
  ativo boolean NOT NULL DEFAULT true,
  criada_em timestamptz NOT NULL DEFAULT now(),
  atualizada_em timestamptz NOT NULL DEFAULT now()
);

ALTER SEQUENCE public.qr_pontos_seq OWNED BY public.qr_pontos.qrcodeid;

GRANT SELECT ON public.qr_pontos TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.qr_pontos TO authenticated;
GRANT ALL ON public.qr_pontos TO service_role;
GRANT USAGE ON SEQUENCE public.qr_pontos_seq TO authenticated, service_role;

ALTER TABLE public.qr_pontos ENABLE ROW LEVEL SECURITY;

-- Leitura pública (o app resolve o QR ao abrir a URL)
CREATE POLICY "QR pontos são públicos para leitura"
  ON public.qr_pontos
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Apenas admin pode inserir/editar/remover
CREATE POLICY "Admins podem inserir QR pontos"
  ON public.qr_pontos
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin_like(auth.uid()));

CREATE POLICY "Admins podem atualizar QR pontos"
  ON public.qr_pontos
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_like(auth.uid()))
  WITH CHECK (public.is_admin_like(auth.uid()));

CREATE POLICY "Admins podem deletar QR pontos"
  ON public.qr_pontos
  FOR DELETE
  TO authenticated
  USING (public.is_admin_like(auth.uid()));

-- Trigger updated_at (reusa função existente set_atualizada_em)
CREATE TRIGGER qr_pontos_atualizada_em
  BEFORE UPDATE ON public.qr_pontos
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizada_em();
