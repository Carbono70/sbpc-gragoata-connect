# 18. Histórico de migrações

Lista cronológica dos arquivos em `supabase/migrations/`. Para o SQL
completo, consulte cada arquivo.

| Data | Resumo |
| --- | --- |
| 2026-06-09 03:07 | Cria a sequência `solicitacoes_seq` (começa em 1043), a tabela `solicitacoes` e RPC `next_protocolo`. |
| 2026-06-09 03:51 | Adiciona colunas de transporte (`numero_pessoas`, `veiculo`, `responsavel`, `observacao_interna`) em `solicitacoes`. |
| 2026-06-09 04:25 | (Protótipo) política temporária permitindo DELETE público em `solicitacoes`. |
| 2026-06-09 15:30 | Cria enum `app_role` (super, admin, coordenador, monitor, monitor_acessibilidade), tabela `user_roles` e função `has_role`. |
| 2026-06-09 17:01 | Adiciona valores `equipe_medica` e `motorista` ao enum `app_role`. |
| 2026-06-09 17:38 | Endurece RLS de `solicitacoes`: anônimo só cria/lê por protocolo; updates exigem autenticação; deletes só `admin`/`super`. |
| 2026-06-09 19:01 | Remove a política aberta de SELECT em `solicitacoes`; só staff autenticado lê a tabela direto. |
| 2026-06-10 17:55 | Ajusta a política de INSERT pública (`Qualquer um pode criar solicitações`). |
| 2026-06-15 19:03 | Refina a política de INSERT pública. |
| 2026-06-15 19:03 | Política de upload de foto da criança perdida em `storage.objects`. |
| 2026-06-15 19:16 | Restringe a política de envio de foto (tamanho/tipo). |
| 2026-06-15 19:33 | Substitui a política por uma versão mais restritiva. |
| 2026-06-15 20:08 | Remove o tipo `orientacao` (orientação geral) das solicitações; apaga registros históricos desse tipo. |
| 2026-06-15 21:57 | Adiciona `operador_central` e `coordenador_central` ao enum `app_role`. |
| 2026-06-15 21:58 | Cria função SECURITY DEFINER `is_central_staff(uuid)`. |
| 2026-06-16 03:50 | Políticas de `realtime.messages`: limita os tópicos `atendente-rt` e `solicitacoes-rt` à equipe. |
| 2026-06-16 15:00 | Cria sequência `qr_pontos_seq` (começa em 1001) e tabela `qr_pontos`. |
| 2026-06-16 15:58 | Ajusta política de INSERT pública em `solicitacoes`. |
| 2026-06-16 20:19 | Remove papéis `monitor` de `user_roles` (deprecado em favor de `monitor_acessibilidade`). |
| 2026-06-16 20:36 | Políticas `atendentes_self_insert` e `is_atendente` para a tabela `atendentes`. |
| 2026-06-16 21:11 | Restringe SELECT em `push_subscriptions_publicas` apenas a admins. |
| 2026-06-17 01:47 | **Concede GRANTs faltantes em `public.solicitacoes`** — sem essa migração, anônimos não conseguiam inserir (PostgREST negava mesmo com a RLS permitindo). |
