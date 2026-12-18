ALTER TABLE public.locais_evento
  ADD COLUMN IF NOT EXISTS listar_em_transporte boolean NOT NULL DEFAULT false;