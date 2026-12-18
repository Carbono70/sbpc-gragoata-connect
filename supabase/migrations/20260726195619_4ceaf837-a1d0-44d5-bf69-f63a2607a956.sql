CREATE TABLE public.chamado_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE,
  protocolo text NOT NULL REFERENCES public.solicitacoes(protocolo) ON DELETE CASCADE,
  expira_em timestamptz NOT NULL,
  criado_por uuid,
  revogado_em timestamptz,
  criada_em timestamptz NOT NULL DEFAULT now(),
  atualizada_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX chamado_links_protocolo_idx ON public.chamado_links (protocolo);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.chamado_links TO authenticated;
GRANT ALL ON public.chamado_links TO service_role;

ALTER TABLE public.chamado_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "chamado_links_select_central_emergencia"
  ON public.chamado_links FOR SELECT TO authenticated
  USING (public.is_central_emergencia(auth.uid()));

CREATE POLICY "chamado_links_insert_central_emergencia"
  ON public.chamado_links FOR INSERT TO authenticated
  WITH CHECK (public.is_central_emergencia(auth.uid()));

CREATE POLICY "chamado_links_update_central_emergencia"
  ON public.chamado_links FOR UPDATE TO authenticated
  USING (public.is_central_emergencia(auth.uid()))
  WITH CHECK (public.is_central_emergencia(auth.uid()));

CREATE POLICY "chamado_links_delete_admin"
  ON public.chamado_links FOR DELETE TO authenticated
  USING (public.is_admin_like(auth.uid()));

CREATE TRIGGER chamado_links_set_atualizada_em
  BEFORE UPDATE ON public.chamado_links
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizada_em();

ALTER TABLE public.configuracoes_central
  ADD COLUMN IF NOT EXISTS link_publico_min integer NOT NULL DEFAULT 60;