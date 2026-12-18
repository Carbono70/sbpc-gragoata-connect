CREATE TABLE public.configuracoes_central (
  central text PRIMARY KEY CHECK (central IN ('acessibilidade','emergencia')),
  alerta_designado_min integer NOT NULL DEFAULT 5 CHECK (alerta_designado_min > 0),
  alerta_atendimento_min integer NOT NULL DEFAULT 30 CHECK (alerta_atendimento_min > 0),
  atualizada_em timestamptz NOT NULL DEFAULT now(),
  atualizada_por uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

GRANT SELECT, INSERT, UPDATE ON public.configuracoes_central TO authenticated;
GRANT ALL ON public.configuracoes_central TO service_role;

ALTER TABLE public.configuracoes_central ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff da central lê configurações"
  ON public.configuracoes_central FOR SELECT TO authenticated
  USING (public.is_central_staff(auth.uid()));

CREATE POLICY "Staff da acessibilidade edita config acessibilidade"
  ON public.configuracoes_central FOR ALL TO authenticated
  USING (
    central = 'acessibilidade' AND public.is_central_acessibilidade(auth.uid())
    OR central = 'emergencia' AND public.is_central_emergencia(auth.uid())
  )
  WITH CHECK (
    central = 'acessibilidade' AND public.is_central_acessibilidade(auth.uid())
    OR central = 'emergencia' AND public.is_central_emergencia(auth.uid())
  );

INSERT INTO public.configuracoes_central (central, alerta_designado_min, alerta_atendimento_min)
VALUES ('acessibilidade', 5, 30), ('emergencia', 5, 30)
ON CONFLICT (central) DO NOTHING;

ALTER PUBLICATION supabase_realtime ADD TABLE public.configuracoes_central;