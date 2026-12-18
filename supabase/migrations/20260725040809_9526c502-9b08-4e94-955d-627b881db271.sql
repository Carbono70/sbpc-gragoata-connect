DROP POLICY IF EXISTS duvidas_insert_public ON public.duvidas;

CREATE POLICY duvidas_insert_public ON public.duvidas
FOR INSERT
TO anon, authenticated
WITH CHECK (
  length(btrim(coalesce(nome, ''))) > 0
  AND length(btrim(coalesce(email, ''))) > 0
  AND length(btrim(coalesce(telefone, ''))) > 0
  AND length(btrim(coalesce(descricao, ''))) > 0
  AND respondida_em IS NULL
  AND respondida_por IS NULL
  AND resposta IS NULL
);