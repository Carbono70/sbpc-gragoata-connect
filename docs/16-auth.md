# 16. Autenticação

## 16.1 Estratégia

- **Sem cadastro público.** A rota `/auth` é só **login**. Novos
  usuários são criados por um administrador em `/admin` (aba Usuários,
  componente `UsuariosAdmin` + `users.functions.ts`).
- **Login por usuário/senha.** O usuário digita só o nome (ex.: `maria`)
  e o app converte para `contact-8fe39369@example.invalid` antes de chamar
  `supabase.auth.signInWithPassword`. Quem prefere pode digitar o email
  completo direto.
- **Papéis** ficam em `public.user_roles` (tabela separada, RLS),
  carregados em `useAuth()` após o login.

## 16.2 Hooks e helpers

```ts
import { useAuth, ROLE_LABEL, ROLES_CENTRAL, ROLES_ATENDENTE, hasAnyRole } from "@/lib/auth";

const { loading, session, username, roles } = useAuth();
if (hasAnyRole(roles, ROLES_CENTRAL)) { /* ... */ }
```

## 16.3 Proteção de rotas (UX)

```tsx
component: () => (
  <RequireAuth roles={["admin", "super", "coordenador"]}>
    <AdminPage />
  </RequireAuth>
);
```

`RequireAuth` redireciona para `/auth?redirect=/admin` se o usuário não
estiver logado, e bloqueia visualmente se faltar papel. A autorização
**real** é da RLS no banco — `RequireAuth` é só usabilidade.

## 16.4 Redirect pós-login

Em `/auth`:

```ts
const dest = safeRedirect(redirect) ?? defaultRouteForRoles(auth.roles);
```

- `safeRedirect` aceita apenas caminhos same-origin para evitar
  open-redirect.
- `defaultRouteForRoles` decide entre `/admin`, `/central`, `/atendente`
  ou `/`.

## 16.5 Server functions autenticadas

Server functions com `requireSupabaseAuth` recebem `{ supabase, userId,
claims }` no `context`. O cliente passa o JWT automaticamente porque
`attachSupabaseAuth` está registrado como `functionMiddleware` global
em `src/start.ts`.

Server functions **não devem** ser chamadas em loaders de rotas
públicas (build:dev faz prerender sem token e retorna 401). Use
`useServerFn` + `useQuery` no componente ou aninhe a rota sob
`_authenticated/` quando aplicável.
