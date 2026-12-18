# 11. Mapa de rotas

Todas as rotas vivem em `src/routes/` (TanStack Router file-based).
Rotas administrativas/equipe usam `<RequireAuth roles={...}>` para
proteção no cliente — a barreira **real** continua sendo a RLS no banco.

## 11.1 Públicas

| Rota | Arquivo | Função |
| --- | --- | --- |
| `/` | `index.tsx` | Home com os 4 botões; lê `?local` e `?qcode` do QR (aceita `?qrcodeid` legado) |
| `/emergencia` | `emergencia.tsx` | Formulário de emergência médica |
| `/crianca-perdida` | `crianca-perdida.tsx` | Formulário + envio de foto |
| `/acessibilidade` | `acessibilidade.tsx` | Formulário de acessibilidade |
| `/transporte` | `transporte.tsx` | Formulário de transporte acessível |
| `/solicitacao/$protocolo` | `solicitacao.$protocolo.tsx` | Acompanhamento de um pedido (RPC pública) |
| `/minhas-solicitacoes` | `minhas-solicitacoes.tsx` | Lista do dispositivo + busca por protocolo |
| `/auth` | `auth.tsx` | Login da equipe (email/senha; aceita usuário sem `@`) |
| `/sitemap.xml` | `sitemap[.]xml.ts` | Sitemap servido pelo servidor |

## 11.2 Restritas

| Rota | Papéis permitidos (`ROLES_*`) |
| --- | --- |
| `/monitor` | `monitor_acessibilidade`, `coordenador`, `admin`, `super` |
| `/atendente` | `monitor_acessibilidade`, `motorista`, `equipe_medica` |
| `/central` | `super`, `admin`, `coordenador`, `operador_central`, `coordenador_central` |
| `/admin` | `admin`, `super`, `coordenador` |
| `/admin-simulacao` | `admin`, `super` |
| `/admin-teste-push` | `admin`, `super`, `coordenador` |

Após login, `/auth` redireciona:

- `admin`/`super` → `/admin`
- papel da central → `/central`
- papel de atendente → `/atendente`
- senão → `/`
