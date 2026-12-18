ALTER TABLE public.qr_pontos ALTER COLUMN nome DROP NOT NULL;
ALTER TABLE public.qr_pontos ADD COLUMN IF NOT EXISTS impresso_em timestamptz NULL;