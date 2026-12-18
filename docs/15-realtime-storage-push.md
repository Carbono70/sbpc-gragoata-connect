# 15. Realtime, Storage e Push

## 15.1 Realtime

O store `solicitacoesStore` (em `src/lib/solicitacoes.ts`) assina o canal
`solicitacoes-rt` com `postgres_changes` em `public.solicitacoes`:

```ts
supabase
  .channel("solicitacoes-rt")
  .on("postgres_changes",
    { event: "*", schema: "public", table: "solicitacoes" },
    (payload) => { /* atualiza cache */ })
  .subscribe();
```

A tabela `realtime.messages` tem políticas dedicadas que liberam o canal
para `is_atendente()` ou `is_central_staff()`. Outras telas (Atendente)
podem assinar o canal `atendente-rt` para receber broadcasts e mudanças.

## 15.2 Storage

Bucket único: **`crianca-perdida-fotos`** (privado).

- Upload feito pelo formulário `/crianca-perdida` (anônimos permitidos
  via política dedicada em `storage.objects`).
- Caminho: `<protocolo>/<arquivo>` (uma pasta por solicitação).
- Leitura **somente** via server function `getCriancaFotoUrl`, que
  valida o tipo da solicitação e devolve uma URL assinada com TTL de
  30 minutos.

## 15.3 Push (Web Push / VAPID)

Duas tabelas (`push_subscriptions` para equipe, `push_subscriptions_publicas`
para o solicitante por protocolo).

Server functions (`src/lib/push.functions.ts`):

- `subscribePush` / `unsubscribePush` — equipe (precisa estar logada).
- `sendTestPush` — apenas `admin`, `super` ou `coordenador`.

Envio efetivo usa `supabaseAdmin` para listar inscritos e a biblioteca
de Web Push (lado servidor) com as chaves VAPID.

### Variáveis necessárias

- Servidor: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
- Cliente: `VITE_VAPID_PUBLIC_KEY` (chave pública para `pushManager.subscribe`).

### Tela de teste

- `/admin-teste-push` — inscreve o navegador atual, lista assinaturas
  conhecidas e dispara um push de teste para validar a entrega antes do
  evento.
