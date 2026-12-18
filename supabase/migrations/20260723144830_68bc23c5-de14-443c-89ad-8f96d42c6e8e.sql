
CREATE OR REPLACE FUNCTION public.next_protocolo()
RETURNS text LANGUAGE sql SET search_path='public' AS $$
  SELECT CASE
    WHEN public.current_ambiente() = 'homolog'
      THEN 'SBPC-H-' || lpad(nextval('public.solicitacoes_homolog_seq')::text, 4, '0')
    ELSE 'SBPC-' || lpad(nextval('public.solicitacoes_seq')::text, 4, '0')
  END;
$$;
