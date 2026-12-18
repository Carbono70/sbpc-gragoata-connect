# 13. Banco de dados (Supabase)

Schema `public`. Todas as tabelas têm RLS ativada e GRANTs explícitos
para `anon`/`authenticated`/`service_role` conforme a política.

## 13.1 `solicitacoes`

Tabela central. Chave: `protocolo` (texto, ex.: `SBPC-1043`), gerado pela
sequência `solicitacoes_seq` via RPC `next_protocolo`.

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `protocolo` | text PK | `SBPC-XXXX` |
| `tipo` | text | `acessibilidade` \| `transporte` \| `emergencia` \| `crianca_perdida` |
| `status` | text | ver `StatusSolicitacao` em [04](04-status-e-prioridades.md) |
| `prioridade` | text | `baixa` \| `normal` \| `alta` \| `critica` |
| `nome_usuario`, `contato` | text | opcionais, fornecidos pelo solicitante |
| `origem_local_id`, `origem_descricao`, `origem_lat`, `origem_lng` | text/float8 | de QR, GPS ou manual |
| `destino_local_id`, `destino_descricao` | text | transporte |
| `necessidades` | text[] | tags ex.: `surdez`, `visual`, `mobilidade` |
| `observacoes` | text | livre, fornecido pelo solicitante |
| `monitor_nome`, `monitor_perfil` | text | quem assumiu o caso |
| `historico` | jsonb | linha do tempo `[{em, status, por?}]` |
| `numero_pessoas`, `veiculo`, `responsavel`, `observacao_interna` | int/text | específicos de transporte |
| `criada_em`, `atualizada_em` | timestamptz | metadados |

## 13.2 `profiles`

`id` referencia `auth.users`. Guarda `username`, `nome` (e timestamps).
Mantida por trigger ao criar usuário em `auth`.

## 13.3 `user_roles`

`(user_id, role)` único. `role` é do enum `app_role` (`super`, `admin`,
`coordenador`, `monitor_acessibilidade`, `equipe_medica`, `motorista`,
`operador_central`, `coordenador_central`; `monitor` foi descontinuado).

## 13.4 `equipes`

Equipes de atendimento. Colunas: `id`, `nome`, `tipo`,
`coordenador_user_id`, `criada_em`, `atualizada_em`.

## 13.5 `atendentes`

Liga `user_id` → `equipe_id`, com `papel`, `status` (`disponivel`,
`em_atendimento`, `fora_de_servico`), `nome` e `atualizada_em`.

## 13.6 `mensagens`

Mensageria por protocolo (chat interno equipe/coordenação).
Colunas: `id`, `protocolo`, `autor_user_id`, `autor_papel`, `texto`,
`criada_em`.

## 13.7 `broadcasts`

Avisos publicados pela Central para os atendentes. Colunas: `id`, `tipo`,
`payload` (jsonb), `criado_por`, `criado_em`, `expira_em`.

## 13.8 `qr_pontos`

QR codes físicos. `qrcodeid` numérico (sequência `qr_pontos_seq`,
começa em 1001), `nome`, `local_id`, `descricao`, `lat`, `lng`,
`precisao_metros`, `ativo`.

## 13.9 `push_subscriptions`

Assinaturas Web Push para usuários autenticados (equipe).
Colunas: `id`, `user_id`, `endpoint`, `p256dh`, `auth`, `user_agent`,
`criada_em`.

## 13.10 `push_subscriptions_publicas`

Assinaturas Web Push **por protocolo** — permite que o solicitante
anônimo receba notificações da própria solicitação. Mesmo formato, mas
no lugar de `user_id` há `protocolo`.

## 13.11 Sequências e funções

- `solicitacoes_seq` — começa em 1043.
- `qr_pontos_seq` — começa em 1001.
- `next_protocolo()` — `LANGUAGE SQL` (`SECURITY INVOKER`), devolve
  `SBPC-XXXX`.
- `get_solicitacao_publica(p_protocolo text)` — SECURITY DEFINER, devolve
  a linha completa para uso público pelo solicitante.
- `cancelar_solicitacao_publica(p_protocolo text)` — SECURITY DEFINER,
  marca `status = 'cancelada'` se ainda for cancelável.
- `is_central_staff(_user_id uuid)` — SECURITY DEFINER, true se tem papel
  da central.
- `is_atendente(_user_id uuid)` — SECURITY DEFINER, true se tem papel de
  equipe (`monitor_acessibilidade`, `motorista`, `equipe_medica`,
  `coordenador`, `admin`, `super`).
- `has_role(_user_id uuid, _role app_role)` — helper padrão.

## 13.12 Storage

- Bucket privado `crianca-perdida-fotos` — arquivos organizados em
  pastas pelo número do protocolo (`SBPC-XXXX/<arquivo>`). Acesso
  somente via URLs assinadas geradas pelo servidor (`getCriancaFotoUrl`,
  TTL de 30 min).
