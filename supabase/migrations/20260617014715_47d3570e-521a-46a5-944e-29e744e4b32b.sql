-- Conceder permissões de tabela faltantes em public.solicitacoes
-- Sem GRANT, o PostgREST nega acesso mesmo com RLS permitindo.
GRANT INSERT ON public.solicitacoes TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.solicitacoes TO authenticated;
GRANT ALL ON public.solicitacoes TO service_role;

-- A sequence usada pelo next_protocolo precisa de USAGE para anon poder gerar protocolo
GRANT USAGE, SELECT ON SEQUENCE public.solicitacoes_seq TO anon, authenticated;