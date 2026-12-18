DROP POLICY IF EXISTS "Qualquer um pode criar solicitações" ON public.solicitacoes;

CREATE POLICY "Qualquer um pode criar solicitações"
ON public.solicitacoes
FOR INSERT
TO anon, authenticated
WITH CHECK (
  status = 'aguardando'
  AND tipo = ANY (ARRAY['orientacao','acessibilidade','transporte','emergencia','crianca_perdida'])
  AND prioridade = ANY (ARRAY['baixa','normal','alta','urgente','critica'])
  AND monitor_nome IS NULL
  AND monitor_perfil IS NULL
  AND observacao_interna IS NULL
  AND historico = '[]'::jsonb
  AND char_length(COALESCE(nome_usuario, '')) <= 200
  AND char_length(COALESCE(contato, '')) <= 200
  AND char_length(COALESCE(observacoes, '')) <= 2000
  AND char_length(COALESCE(origem_descricao, '')) <= 500
  AND char_length(COALESCE(destino_descricao, '')) <= 500
  AND COALESCE(array_length(necessidades, 1), 0) <= 30
);