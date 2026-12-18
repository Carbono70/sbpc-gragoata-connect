ALTER TABLE public.atendentes
  ADD COLUMN IF NOT EXISTS veiculo_tipo text
  CHECK (veiculo_tipo IS NULL OR veiculo_tipo IN ('cadeira_rodas','mobilidade_reduzida'));