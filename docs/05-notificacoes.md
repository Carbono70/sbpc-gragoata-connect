# 5. Notificações e alertas

## 5.1 Alertas sonoros na Central

- A Central (`/central`) toca um bip sintetizado via Web Audio API a cada
  **nova emergência** ou **nova criança perdida** ainda não validada.
- Existe botão de mudo (estado guardado em
  `localStorage` na chave `sbpc.central.mute.v1`).
- Por restrição dos navegadores, o áudio só funciona após uma interação
  do usuário (clique). Um banner avisa para "Habilitar alertas sonoros".

## 5.2 Push (Web Push / VAPID)

O projeto traz duas tabelas de assinaturas:

- `push_subscriptions` — vinculada a um usuário autenticado (equipe).
- `push_subscriptions_publicas` — vinculada a um **protocolo** (qualquer
  visitante pode se inscrever para receber atualizações do seu próprio
  pedido).

Servidor (em `src/lib/push.functions.ts`):

- `subscribePush` / `unsubscribePush` — gerenciam assinaturas da equipe.
- `sendTestPush` — envia push para a equipe (apenas `admin`, `super` ou
  `coordenador`), usado em `/admin-teste-push`.

Os pushes da equipe são disparados internamente pelo backend usando o
cliente `supabaseAdmin` (service role) somente dentro do `.handler()` da
server function.

Variáveis de ambiente necessárias (lado servidor):

- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT` (ex.: `mailto:contact-7ecccd60@example.invalid`)

A chave pública precisa também ser exposta para o navegador (variável
`VITE_VAPID_PUBLIC_KEY`) para que o `pushManager.subscribe` funcione.

## 5.3 Avisos aria-live (acessibilidade)

O `__root.tsx` injeta duas regiões `aria-live` invisíveis (`polite` e
`assertive`) usadas pela função `announce()` em `src/lib/a11y.ts` para
notificar leitores de tela sobre eventos importantes (novo status,
mensagem enviada, etc.).
