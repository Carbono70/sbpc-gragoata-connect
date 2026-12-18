# 14. Segurança: RLS, papéis e funções públicas

## 14.1 Princípios

1. **RLS ativada em todas as tabelas** do schema `public`.
2. **GRANT explícito** acompanha cada `CREATE TABLE`. Sem GRANT,
   PostgREST devolve 401/403 mesmo com a RLS permitindo (foi exatamente
   o bug corrigido na última migração 2026-06-17).
3. **Operações privilegiadas** rodam em SECURITY DEFINER ou em server
   functions usando `supabaseAdmin` (service role) — nunca no cliente.
4. **Solicitante anônimo** não pode `SELECT` direto em `solicitacoes`;
   só lê o **próprio** protocolo via RPC `get_solicitacao_publica`.

## 14.2 Políticas RLS por tabela

### `solicitacoes`

| Política | Comando | Roles | Resumo |
| --- | --- | --- | --- |
| Qualquer um pode criar solicitações | INSERT | `anon`, `authenticated` | Garante que participantes sem login podem abrir chamado |
| Equipe com função pode ler solicitações | SELECT | `authenticated` | Restringe leitura direta a `is_atendente()` ou `is_central_staff()` |
| Equipe com função pode atualizar solicitações | UPDATE | `authenticated` | Mesmo escopo |
| Apenas administradores podem deletar solicitações | DELETE | `authenticated` | Só `admin`/`super` |

### `user_roles`

- `Authenticated can read roles` (SELECT) — usuário logado lê papéis (do
  próprio ou de outros, para UI da Central).
- `Admins manage roles` (ALL) — só `admin`/`super`.

### `profiles`

- `Authenticated can read profiles` (SELECT)
- `Users can update own profile` (UPDATE) — `auth.uid() = id`
- `Admins manage profiles` (ALL)

### `equipes`, `atendentes`

- `equipes_select`, `atendentes_select` — leitura para autenticados.
- `equipes_write` (ALL) — restrito à coordenação.
- `atendentes_self_insert`, `atendentes_self_update` — atendente pode
  registrar/atualizar a si mesmo (`user_id = auth.uid()` e
  `is_atendente(auth.uid())`).
- `atendentes_write` (ALL) — coordenação.

### `mensagens`

- `mensagens_select_envolvidos` — só quem tem papel na coordenação ou
  está designado naquele protocolo.
- `mensagens_insert_self` — o autor escreve no próprio papel.

### `broadcasts`

- `broadcasts_select` — toda a equipe autenticada.
- `broadcasts_insert_staff` / `broadcasts_delete_staff` — só central.

### `qr_pontos`

- `QR pontos são públicos para leitura` — `anon`/`authenticated`.
- `Admins podem inserir/atualizar/deletar QR pontos`.

### `push_subscriptions`

- `push_subs_self` (ALL) — usuário gerencia apenas as próprias
  assinaturas.

### `push_subscriptions_publicas`

- `Qualquer um pode registrar push para um protocolo válido` (INSERT) —
  `anon`/`authenticated`, condicionado a o protocolo existir.
- `push_pub_select_admins` (SELECT) — leitura restrita a `admin`/`super`
  (lista de inscritos não é pública).

## 14.3 Realtime

A tabela `realtime.messages` recebe políticas para limitar canais:

- Topic `solicitacoes-rt` — leitura para `is_atendente` ou `is_central_staff`.
- Topic `atendente-rt` — broadcasts e mudanças para atendentes.

Solicitantes públicos não assinam canais — usam apenas a RPC
`get_solicitacao_publica` em polling/realtime simples.

## 14.4 Server-side enforcement

Sempre que uma operação exige permissão administrativa, o padrão é:

```ts
export const minhaServerFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Schema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userId, _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // operação privilegiada com supabaseAdmin
  });
```

`requireSupabaseAuth` depende do middleware global
`attachSupabaseAuth` registrado em `src/start.ts`.

## 14.5 Boas práticas

- **Nunca expor** `supabaseAdmin` no bundle do cliente. Importação
  dinâmica dentro do `.handler()`.
- **Validar input com Zod** em toda server function pública.
- **Não confiar** em `RequireAuth` para autorização real — é só UX.
- Cliente público usa **apenas** as RPCs definidas para esse fim.
