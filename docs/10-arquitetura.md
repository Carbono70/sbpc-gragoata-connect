# 10. Arquitetura e stack

## 10.1 Stack

- **TanStack Start v1** (React 19) — framework full-stack com SSR/SSG e
  server functions (`createServerFn`). Roda em ambiente edge
  (Cloudflare Workers via Lovable).
- **Vite 7** — build/dev.
- **TypeScript estrito** (`strict: true`).
- **Tailwind CSS v4** — via `@import` em `src/styles.css` e tokens
  semânticos no tema. Fontes carregadas em `__root.tsx` (Archivo Black +
  Inter).
- **TanStack Router** — roteamento baseado em arquivo em `src/routes/`,
  com `routeTree.gen.ts` gerado automaticamente.
- **TanStack Query** — gerenciamento de cache no cliente (usado em
  algumas telas administrativas).
- **Lucide React** — ícones.
- **Lovable Cloud (Supabase)** — banco Postgres, auth, storage, realtime.
- **Web Push (VAPID)** — notificações.

## 10.2 Layout de pastas

```
src/
  routes/                rotas TanStack (file-based)
    __root.tsx           shell HTML, providers, fontes, regiões aria-live
    index.tsx            home pública com os 4 botões
    acessibilidade.tsx, transporte.tsx, emergencia.tsx, crianca-perdida.tsx
    solicitacao.$protocolo.tsx  página pública de acompanhamento
    minhas-solicitacoes.tsx     lista do dispositivo (localStorage)
    auth.tsx             login
    central.tsx, atendente.tsx, monitor.tsx
    admin.tsx, admin-simulacao.tsx, admin-teste-push.tsx
    sitemap[.]xml.ts     rota servidor para o sitemap

  components/
    BigActionButton, LocationPanel, QrScannerDialog, PageLayout,
    RequireAuth, AccessibilityFab, PrioridadeIcon, QRCodesAdmin,
    UsuariosAdmin, ui/ (shadcn), ui-bits.tsx (FieldText, FieldTextarea)

  lib/
    solicitacoes.ts          store + realtime + RPCs públicas
    meus-protocolos.ts       localStorage do dispositivo
    origem.ts                store de origem (QR/GPS/manual)
    locais.ts                lista oficial dos locais do campus
    auth.ts                  hook useAuth e helpers de role
    a11y.ts                  announce() para regiões aria-live
    error-capture.ts, error-page.ts, lovable-error-reporting.ts
    admin-store.ts           stores admin (locais, monitores)
    seed.ts                  dados de exemplo para dev
    *.functions.ts           server functions (createServerFn)
    config.server.ts         leitura de env vars do servidor
    api/                     utilitários compartilhados de API

  integrations/supabase/
    client.ts                cliente browser (auto-gerado, NÃO EDITAR)
    client.server.ts         supabaseAdmin (service role, server-only)
    auth-middleware.ts       requireSupabaseAuth
    auth-attacher.ts         attachSupabaseAuth (functionMiddleware global)
    types.ts                 tipos auto-gerados do schema

  assets/                  imagens (banner, mapa oficial, etc.)
  styles.css               Tailwind v4 + tokens de tema
```

## 10.3 Princípios

- **Sem cadastro para pedir ajuda** — toda a home e os formulários são
  públicos. A RLS exige apenas o protocolo para consultas posteriores.
- **Acessibilidade default** — botões grandes (mín. 44 px), contraste,
  `aria-live`, suporte a teclado, FAB de acessibilidade global.
- **Tempo real obrigatório** — todas as telas de equipe usam o canal
  `solicitacoes-rt` para refletir mudanças sem refresh.
- **Server functions para lógica privilegiada** — qualquer operação que
  exige RLS bypass passa por `*.functions.ts` com `requireSupabaseAuth` e
  importação dinâmica de `supabaseAdmin`.
- **Banco como fonte da verdade** — protocolos saem da sequência
  `solicitacoes_seq` via RPC `next_protocolo`, eliminando colisões.
