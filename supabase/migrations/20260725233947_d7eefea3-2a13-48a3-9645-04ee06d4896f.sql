ALTER TABLE public.atendentes DROP COLUMN IF EXISTS equipe_id;
ALTER TABLE public.solicitacoes DROP COLUMN IF EXISTS equipe_id;
DROP TABLE IF EXISTS public.equipes;