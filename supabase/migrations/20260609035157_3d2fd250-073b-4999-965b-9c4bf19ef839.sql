ALTER TABLE public.solicitacoes
  ADD COLUMN IF NOT EXISTS numero_pessoas integer,
  ADD COLUMN IF NOT EXISTS veiculo text,
  ADD COLUMN IF NOT EXISTS responsavel text,
  ADD COLUMN IF NOT EXISTS observacao_interna text;