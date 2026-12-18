ALTER TABLE public.solicitacoes
  ALTER COLUMN contato SET NOT NULL,
  ADD CONSTRAINT solicitacoes_contato_min_len
    CHECK (length(regexp_replace(contato, '\D', '', 'g')) >= 8);