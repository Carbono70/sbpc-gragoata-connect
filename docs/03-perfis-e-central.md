# 3. Perfis de atendimento e a Central

## 3.1 Papéis (`app_role`)

| Papel (`app_role`) | Nome legível | Onde entra |
| --- | --- | --- |
| `super` | Superusuário | `/admin`, `/central`, `/atendente` (tudo) |
| `admin` | Administrador | `/admin`, `/central`, `/atendente` |
| `coordenador` | Coordenador de equipe | `/central`, `/atendente`, `/monitor` |
| `coordenador_central` | Coordenador da central | `/central` |
| `operador_central` | Operador da central | `/central` |
| `monitor_acessibilidade` | Monitor de acessibilidade | `/atendente`, `/monitor` |
| `equipe_medica` | Equipe médica | `/atendente` |
| `motorista` | Motorista (transporte) | `/atendente` |

Cada usuário pode acumular um ou mais papéis (tabela `user_roles`).
A rota `/auth` redireciona, após login, para:

- `/admin` (se `admin`/`super`),
- `/central` (se papel de central),
- `/atendente` (se papel de atendente),
- `/` caso contrário.

## 3.2 Monitor de acessibilidade — `/monitor`

Painel simples, em duas colunas, dedicado a quem atende **no campo**
solicitações de acessibilidade:

- Salva o nome e perfil do monitor em `localStorage` (sessão local).
- Lista solicitações filtráveis por tipo, status e proximidade.
- Permite assumir um atendimento e mover entre estados (`equipe_acionada`,
  `a_caminho`, `iniciado`, `concluido`, `encaminhada`).

## 3.3 Atendente / equipe — `/atendente`

App pensado para celular, voltado às equipes que executam o atendimento
(monitores, motoristas, equipe médica):

- "Minha fila": solicitações designadas para o atendente ou sua equipe.
- Mudança rápida de status (em andamento, chegou, concluído).
- Status pessoal binário: **"Entrar em serviço"** (`disponivel`) ou
  **"Sair de serviço"** (`fora_de_servico`). O status `em_atendimento` é
  definido automaticamente ao mover uma solicitação para `a_caminho`,
  `iniciado` ou `embarcado`, e volta para `disponivel` ao concluir.
- Lista os últimos **broadcasts** publicados pela Central.

Funções por trás: `meuPerfilAtendente`, `minhaFila`, `setMeuStatus`,
`atualizarAtendimento`, `listarBroadcasts` (em `src/lib/atendente.functions.ts`).

## 3.4 Central — `/central`

Painel "tipo Kanban", reservado a `super`, `admin`, `coordenador`,
`operador_central` e `coordenador_central`:

- **Destaques críticos**: emergências em aberto e crianças perdidas
  aguardando validação.
- **Kanban** em quatro colunas:
  - Novas / Triagem (`aguardando`, `aguardando_coordenacao`,
    `emergencia_registrada`)
  - Designadas (`designado`, `ciencia_confirmada`, `equipe_acionada`)
  - Em andamento (`a_caminho`, `iniciado`, `embarcado`)
  - Concluídas recentes (`concluido`, `cancelada`, `encaminhada`)
- **Painel de equipes** com a presença das equipes e atendentes
  disponíveis.
- **Drawer de designação** para escolher equipe e atendente; chama a
  server function `designarSolicitacao`.
- **Validar** ou **Descartar** (com motivo) criança perdida —
  `validarCriancaPerdida` / `descartarCriancaPerdida`.
- **Alertas sonoros** automáticos a cada nova emergência ou criança
  perdida; botão para silenciar.
- **Relógio** na topbar.


## 3.5 Admin — `/admin`, `/admin-simulacao`, `/admin-teste-push`

- `/admin` — gestão de **locais** (cadastro, categoria, status),
  **monitores cadastrados**, **QR codes** (com `qrcodeid` numérico curto
  começando em 1001) e **usuários** (criação/atribuição de papéis).
- `/admin-simulacao` — gera solicitações fictícias para testar o painel
  Central e o atendente sem precisar de pessoas no campus.
- `/admin-teste-push` — dispara push de teste para validar a
  configuração VAPID e a assinatura dos navegadores.
