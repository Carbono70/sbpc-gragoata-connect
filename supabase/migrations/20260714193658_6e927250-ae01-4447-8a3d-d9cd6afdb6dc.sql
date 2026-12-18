CREATE TABLE public.whatsapp_emergencia_contatos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  numero text NOT NULL,
  papel text,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizada_em timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.whatsapp_emergencia_contatos TO authenticated;
GRANT ALL ON public.whatsapp_emergencia_contatos TO service_role;

ALTER TABLE public.whatsapp_emergencia_contatos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "central_emergencia_le_contatos"
  ON public.whatsapp_emergencia_contatos
  FOR SELECT TO authenticated
  USING (public.is_central_emergencia(auth.uid()));

CREATE POLICY "admin_gerencia_contatos"
  ON public.whatsapp_emergencia_contatos
  FOR ALL TO authenticated
  USING (public.is_admin_like(auth.uid()))
  WITH CHECK (public.is_admin_like(auth.uid()));

CREATE TRIGGER trg_wpp_emerg_atualizada
  BEFORE UPDATE ON public.whatsapp_emergencia_contatos
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizada_em();