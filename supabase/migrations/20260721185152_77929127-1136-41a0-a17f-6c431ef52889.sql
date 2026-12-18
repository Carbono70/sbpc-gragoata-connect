ALTER TABLE public.configuracoes_central
  ADD COLUMN IF NOT EXISTS alerta_triagem_min integer NOT NULL DEFAULT 3 CHECK (alerta_triagem_min > 0);