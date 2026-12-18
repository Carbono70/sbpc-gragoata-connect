# 12. Camada de dados (`src/lib/`)

## 12.1 `solicitacoes.ts`

Coração do app. Mantém um cache em memória de todas as solicitações
visíveis pelo usuário e expõe `solicitacoesStore`, `useSolicitacoes`,
`useSolicitacao`, `monitorSessao`, além dos metadados `TIPO_META`,
`STATUS_META`, `PRIORIDADE_META` e `PERFIL_META`.

Principais responsabilidades:

- `loadAll()` — `SELECT * FROM solicitacoes` para usuários autenticados
  (a RLS bloqueia anônimos aqui).
- `loadByProtocolo(p)` — usa a RPC `get_solicitacao_publica` (SECURITY
  DEFINER) para visitantes anônimos que só têm o protocolo.
- `startRealtime()` — assina o canal `solicitacoes-rt` com
  `postgres_changes` em `public.solicitacoes`.
- `create(input)` — chama `next_protocolo`, insere a linha (sem
  `.select()`, porque anônimos não têm SELECT) e constrói localmente o
  objeto `Solicitacao` retornado.
- `updateStatus(...)`, `updateTransporte(...)` — `UPDATE` direto na
  tabela, exige role de equipe.
- `cancelarPublico(p)` — RPC `cancelar_solicitacao_publica` (também
  SECURITY DEFINER) para o solicitante anônimo cancelar pelo protocolo.
- `monitorSessao` — pequeno store em `localStorage` para o nome/perfil
  do monitor (usado pelo `/monitor`).

O snapshot é estável (`useSyncExternalStore`) para evitar re-renders
desnecessários.

## 12.2 `meus-protocolos.ts`

Wrapper de `localStorage` (chave `sbpc.meus-protocolos.v1`) com:

- `addProtocolo({ protocolo, tipo, criadaEm })` — chamado após cada
  envio de formulário; mantém no máximo 50 entradas, mais recentes
  primeiro.
- `removeProtocolo(p)`, `listProtocolos()`, `useMeusProtocolos()`.
- `normalizarProtocolo(input)` — aceita `7`, `0007`, `SBPC-7`,
  `sbpc-0007`, etc., e devolve `SBPC-XXXX` ou `null`.

## 12.3 `origem.ts`

Estado compartilhado entre rotas para a origem do pedido:

- `setLocalFromQR(localId)`, `setFromQrPonto({...})` — quando vem de QR.
- `setLocalManual(localId, descricao)` — escolha manual.
- `setCoords(lat, lng, precisao)` — geolocation do navegador.
- `clear()` — após enviar o pedido.

## 12.4 `locais.ts`

Lista oficial dos locais do mapa SBPC (`LOCAIS`) com categorias
(`CATEGORIAS`) — usada nos seletores de origem e destino, e nos painéis
administrativos.

## 12.5 `auth.ts`

- Tipo `AppRole` e mapa `ROLE_LABEL`.
- Constantes `ROLES_CENTRAL`, `ROLES_ATENDENTE`.
- Hook `useAuth()` — devolve `{ loading, session, username, roles }`,
  busca os papéis na tabela `user_roles`.
- Helpers `usernameToEmail`, `emailToUsername` (login aceita só o
  usuário; o app adiciona `@sbpc.local`).
- `hasAnyRole(have, need)`.

## 12.6 Server functions (`*.functions.ts`)

Todas usam `createServerFn` do `@tanstack/react-start`. Schemas de
entrada com Zod. Operações privilegiadas importam `supabaseAdmin`
dinamicamente:

```ts
const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
```

| Arquivo | Funções principais |
| --- | --- |
| `atendente.functions.ts` | `meuPerfilAtendente`, `minhaFila`, `setMeuStatus`, `atualizarAtendimento`, `listarBroadcasts` |
| `central.functions.ts` | `listEquipes`, `listAtendentes`, `designarSolicitacao`, `validarCriancaPerdida`, `descartarCriancaPerdida` |
| `crianca-foto.functions.ts` | `getCriancaFotoUrl` (URL assinada, 30 min) |
| `push.functions.ts` | `subscribePush`, `unsubscribePush`, `sendTestPush` |
| `qr-pontos.functions.ts` | CRUD de QR codes |
| `users.functions.ts` | Criação/atribuição de papéis (apenas `admin`/`super`) |

## 12.7 Outros utilitários

- `a11y.ts` — `initA11y()` (chamado em `__root.tsx`) e `announce()`.
- `admin-store.ts` — stores de locais e monitores para o painel admin.
- `seed.ts` — dados de exemplo (uso em dev/simulação).
- `lovable-error-reporting.ts` — reporta erros para a plataforma.
- `config.server.ts` — leitura tipada de env vars no servidor.
