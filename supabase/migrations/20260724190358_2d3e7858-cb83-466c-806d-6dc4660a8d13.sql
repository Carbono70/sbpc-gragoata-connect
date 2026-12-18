
CREATE TABLE public.duvidas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  criado_em timestamptz NOT NULL DEFAULT now(),
  nome text NOT NULL,
  telefone text NOT NULL,
  email text NOT NULL,
  secao text NOT NULL,
  tipo text NOT NULL,
  descricao text NOT NULL,
  respondida boolean NOT NULL DEFAULT false,
  respondida_em timestamptz,
  respondida_por uuid,
  ambiente text NOT NULL DEFAULT 'prod'
);

GRANT INSERT ON public.duvidas TO anon, authenticated;
GRANT SELECT, UPDATE ON public.duvidas TO authenticated;
GRANT ALL ON public.duvidas TO service_role;

ALTER TABLE public.duvidas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "duvidas_insert_public"
  ON public.duvidas FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "duvidas_select_admin"
  ON public.duvidas FOR SELECT
  TO authenticated
  USING (public.is_admin_like(auth.uid()));

CREATE POLICY "duvidas_update_admin"
  ON public.duvidas FOR UPDATE
  TO authenticated
  USING (public.is_admin_like(auth.uid()))
  WITH CHECK (public.is_admin_like(auth.uid()));
