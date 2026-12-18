
CREATE TABLE public.avisos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  autor_user_id uuid NOT NULL,
  autor_nome text NOT NULL,
  texto text NOT NULL,
  prioridade text NOT NULL DEFAULT 'normal' CHECK (prioridade IN ('normal','urgente')),
  alvo_tipo text NOT NULL CHECK (alvo_tipo IN ('todos','papel','individual')),
  alvo_papel text,
  alvo_user_id uuid,
  criado_em timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.avisos TO authenticated;
GRANT ALL ON public.avisos TO service_role;

ALTER TABLE public.avisos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "central_staff_le_tudo" ON public.avisos
FOR SELECT TO authenticated
USING (public.is_central_staff(auth.uid()));

CREATE POLICY "atendente_le_seus" ON public.avisos
FOR SELECT TO authenticated
USING (
  public.is_atendente(auth.uid()) AND (
    alvo_tipo = 'todos'
    OR (alvo_tipo = 'individual' AND alvo_user_id = auth.uid())
    OR (alvo_tipo = 'papel' AND EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role::text = avisos.alvo_papel
    ))
  )
);

CREATE INDEX avisos_criado_em_idx ON public.avisos (criado_em DESC);

CREATE TABLE public.avisos_leituras (
  aviso_id uuid NOT NULL REFERENCES public.avisos(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  lido_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (aviso_id, user_id)
);

GRANT SELECT, INSERT ON public.avisos_leituras TO authenticated;
GRANT ALL ON public.avisos_leituras TO service_role;

ALTER TABLE public.avisos_leituras ENABLE ROW LEVEL SECURITY;

CREATE POLICY "leitura_propria_select" ON public.avisos_leituras
FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.is_central_staff(auth.uid()));

CREATE POLICY "leitura_propria_insert" ON public.avisos_leituras
FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

ALTER PUBLICATION supabase_realtime ADD TABLE public.avisos;
ALTER PUBLICATION supabase_realtime ADD TABLE public.avisos_leituras;
