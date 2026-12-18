CREATE POLICY "Protótipo: qualquer um pode deletar solicitações" ON public.solicitacoes FOR DELETE TO public USING (true);
GRANT DELETE ON public.solicitacoes TO anon, authenticated;