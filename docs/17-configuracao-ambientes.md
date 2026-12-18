# 17. Configuração e ambientes

## 17.1 Variáveis de ambiente

### Cliente (prefixo `VITE_`, expostas ao navegador)

| Variável | Função |
| --- | --- |
| `VITE_SUPABASE_URL` | URL do projeto Supabase |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Chave publicável (anon key equivalente) |
| `VITE_SUPABASE_PROJECT_ID` | ID interno do projeto |
| `VITE_VAPID_PUBLIC_KEY` | Chave pública VAPID para `pushManager.subscribe` |

### Servidor (sem prefixo `VITE_`)

| Variável | Função |
| --- | --- |
| `SUPABASE_URL` | Mesma URL do projeto |
| `SUPABASE_PUBLISHABLE_KEY` | Acesso público a Data API (anon) |
| `SUPABASE_SERVICE_ROLE_KEY` | Bypass RLS — só `supabaseAdmin`, server-only |
| `VAPID_PUBLIC_KEY` | Web Push |
| `VAPID_PRIVATE_KEY` | Web Push |
| `VAPID_SUBJECT` | ex.: `mailto:contact-48ae088a@example.invalid` |
| `LOVABLE_API_KEY` | Gateway interno da plataforma |

`src/integrations/supabase/client.ts` e `client.server.ts` são
auto-gerados pelo template; **não editar manualmente**.

## 17.2 Build, dev e deploy

- `bun add`, `bun remove` — gestão de dependências.
- O servidor de dev é gerenciado pela plataforma Lovable (não rodar
  `bun dev` manualmente em produção).
- Build typecheck/SSR estritos. Toda dependência tem que ser
  Worker-compatível (Cloudflare). Pacotes Node-only não rodam em
  produção.
- Migrations vivem em `supabase/migrations/`. Cada `CREATE TABLE` em
  `public` precisa de `GRANT` na mesma migração (visto na migração
  2026-06-17).

## 17.3 URLs do projeto

- Preview: `https://id-preview--c997be5e-7369-4fba-81e3-5a759177a0a2.lovable.app`
- Publicado: `https://sbpc.lovable.app`
- Sitemap: `https://sbpc.lovable.app/sitemap.xml`

## 17.4 Stack runtime resumida

| Camada | Tecnologia |
| --- | --- |
| Front-end | React 19, TanStack Router/Start, Tailwind v4 |
| Build | Vite 7, Bun |
| Backend interno | Server functions (createServerFn) em Cloudflare Workers |
| Banco | Postgres (Supabase) |
| Realtime | Supabase Realtime |
| Storage | Supabase Storage (bucket privado) |
| Auth | Supabase Auth (email/senha) |
| Push | Web Push / VAPID |
| Hosting | Lovable |
