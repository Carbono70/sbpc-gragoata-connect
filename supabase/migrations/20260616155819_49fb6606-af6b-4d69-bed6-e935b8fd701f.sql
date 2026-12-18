DROP POLICY IF EXISTS "Qualquer um pode criar solicitações" ON public.solicitacoes;

CREATE POLICY "Qualquer um pode criar solicitações"
ON public.solicitacoes
FOR INSERT
TO anon, authenticated
WITH CHECK (
  status = ANY (ARRAY['aguardando','aguardando_coordenacao','emergencia_registrada'])
  AND tipo = ANY (ARRAY['acessibilidade','transporte','emergencia','crianca_perdida'])
  AND prioridade = ANY (ARRAY['baixa','normal','alta','urgente','critica'])
  AND monitor_nome IS NULL
  AND monitor_perfil IS NULL
  AND observacao_interna IS NULL
  AND jsonb_typeof(historico) = 'array'
  AND jsonb_array_length(historico) <= 1
  AND (
    jsonb_array_length(historico) = 0
    OR (historico->0->>'status') = status
  )
  AND char_length(coalesce(nome_usuario, '')) <= 200
  AND char_length(coalesce(contato, '')) <= 200
  AND char_length(coalesce(observacoes, '')) <= 2000
  AND char_length(coalesce(origem_descricao, '')) <= 500
  AND char_length(coalesce(destino_descricao, '')) <= 500
  AND coalesce(array_length(necessidades, 1), 0) <= 30
);