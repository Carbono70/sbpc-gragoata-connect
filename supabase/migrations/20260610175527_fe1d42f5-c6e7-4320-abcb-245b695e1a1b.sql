DROP POLICY IF EXISTS "Qualquer um pode criar solicitações" ON public.solicitacoes;

CREATE POLICY "Qualquer um pode criar solicitações"
ON public.solicitacoes
FOR INSERT
TO anon, authenticated
WITH CHECK (
  status = 'aguardando'
  AND tipo IN ('orientacao','acessibilidade','transporte','emergencia')
  AND prioridade IN ('baixa','normal','alta','urgente')
  AND monitor_nome IS NULL
  AND monitor_perfil IS NULL
  AND observacao_interna IS NULL
  AND historico = '[]'::jsonb
  AND char_length(coalesce(nome_usuario, '')) <= 200
  AND char_length(coalesce(contato, '')) <= 200
  AND char_length(coalesce(observacoes, '')) <= 2000
  AND char_length(coalesce(origem_descricao, '')) <= 500
  AND char_length(coalesce(destino_descricao, '')) <= 500
  AND coalesce(array_length(necessidades, 1), 0) <= 30
);