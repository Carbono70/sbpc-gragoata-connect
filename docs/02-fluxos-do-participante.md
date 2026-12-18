# 2. Fluxos do participante

A home (`/`) mostra quatro grandes botões coloridos, em ordem de urgência:

1. **Emergência médica** (vermelho)
2. **Criança perdida** (amarelo)
3. **Preciso de apoio de acessibilidade**
4. **Solicitar transporte acessível**

Logo abaixo aparecem dois links discretos: **Minhas solicitações** (à
esquerda) e **Área restrita** (à direita, para equipe). Há ainda um aviso
informando que o app também pode ser aberto via QR code no campus.

Todas as quatro telas seguem um padrão comum:

- Definição da origem (QR / GPS / lista de locais / texto livre).
- Campos específicos do tipo de pedido (sintomas, número de pessoas, descrição
  da criança, etc.).
- Nome e contato (opcionais, exceto onde indicado).
- Botão grande "Enviar pedido".

Ao enviar, o app:

1. Gera o protocolo no banco via RPC `next_protocolo` → formato `SBPC-XXXX`.
2. Insere a solicitação na tabela `solicitacoes` (status inicial conforme o
   tipo).
3. Grava o protocolo em **"Minhas solicitações"** no `localStorage` do
   dispositivo (até 50, mais recentes primeiro).
4. Redireciona para `/solicitacao/SBPC-XXXX`, a página de acompanhamento.

## 2.1 Emergência médica (`/emergencia`)

- Status inicial: `emergencia_registrada` (prioridade `critica`).
- Campos: sintomas pré-definidos (febre, sangramento, dor torácica, falta de
  ar, etc.) e/ou descrição livre, número aproximado de pessoas afetadas,
  necessidade de remoção.
- Dispara alerta sonoro na Central assim que aparece.

## 2.2 Criança perdida (`/crianca-perdida`)

- Status inicial: `aguardando_coordenacao`.
- Permite **enviar uma foto** que é gravada no bucket privado
  `crianca-perdida-fotos` (pasta `protocolo/`). A foto é acessível somente
  via URL assinada gerada pela server function `getCriancaFotoUrl`.
- A Central precisa **validar** o caso antes de mobilizar equipes (evita
  trotes); pode também **descartar** o registro com motivo.

## 2.3 Apoio de acessibilidade (`/acessibilidade`)

- Status inicial: `aguardando`.
- Tipos de apoio cobertos: surdez/deficiência auditiva, deficiência visual,
  neurodivergência, mobilidade reduzida, idosos, e "não sei qual escolher"
  (um monitor vai até a pessoa). Cada tipo oferece sub-opções (intérprete
  de Libras, guia humano, leitura assistida, etc.).
- Necessidades viram tags armazenadas em `solicitacoes.necessidades`.

## 2.4 Transporte acessível (`/transporte`)

- Status inicial: `aguardando`.
- Pede origem **e destino** (lista de locais oficiais do mapa do campus em
  `src/lib/locais.ts`), número de pessoas, e descrição livre opcional.
- Campos `veiculo`, `responsavel` e `observacao_interna` são preenchidos
  pela equipe ao designar o atendimento.

## 2.5 Origem do pedido

Três fontes possíveis, na ordem de prioridade:

1. **QR code do ponto** — `?qrcodeid=…` ou `?local=…` na URL, lidos pelo
   componente `LocationPanel` e persistidos no `origemStore`.
2. **GPS do navegador** — botão "Usar minha localização" pede permissão e
   grava `lat/lng/precisão`.
3. **Lista de locais oficiais ou descrição livre** — fallback manual.

## 2.6 Acompanhamento — `/solicitacao/$protocolo`

Página pública (sem login) acessada pelo link enviado ao solicitante.
Carrega os dados via RPC `get_solicitacao_publica` (SECURITY DEFINER, não
exige autenticação, exige apenas o número do protocolo), assina o canal
realtime e mostra:

- Tipo e prioridade.
- Status atual com etiqueta visual.
- Linha do tempo (histórico de transições).
- Dados de origem/destino, observações, monitor designado.
- Botão **"Cancelar solicitação"** (RPC `cancelar_solicitacao_publica`).
- Em criança perdida, a foto é carregada via URL assinada.

## 2.7 "Minhas solicitações" — `/minhas-solicitacoes`

Página pública que lista os protocolos criados naquele dispositivo. Permite:

- Buscar um protocolo digitando o número (aceita `7`, `0007`, `SBPC-7`,
  `sbpc-0007`, etc.). A função `normalizarProtocolo` ajusta tudo para o
  formato `SBPC-XXXX`.
- Ver, para cada protocolo local, o status em tempo real (via RPC
  pública).
- **Abrir** a página de acompanhamento ou **remover** da lista do
  dispositivo.
