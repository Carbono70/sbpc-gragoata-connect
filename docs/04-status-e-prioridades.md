# 4. Status e prioridades

## 4.1 Status (`StatusSolicitacao`)

| Status | Quando é usado | Quem move |
| --- | --- | --- |
| `aguardando` | Estado inicial padrão (acessibilidade) | — |
| `aguardando_coordenacao` | Estado inicial de criança perdida (precisa validação) | Coordenação valida |
| `emergencia_registrada` | Estado inicial de emergência (gera som na Central) | Central designa |
| `ciencia_confirmada` | Equipe/coordenação registrou ciência do caso | Central / atendente |
| `equipe_acionada` | Equipe foi acionada para o caso | Central / atendente |
| `designado` | Veículo ou monitor designado | Central |
| `a_caminho` | Atendente saiu para o ponto | Atendente / monitor |
| `iniciado` | Atendimento iniciado no local | Atendente / monitor |
| `embarcado` | Passageiro embarcado (transporte) | Motorista |
| `concluido` | Caso resolvido | Atendente / monitor |
| `cancelada` | Cancelado pelo próprio solicitante ou pela Central | Solicitante (`cancelar_solicitacao_publica`) / Central |
| `encaminhada` | Encaminhada a um terceiro (ex.: serviço externo de saúde) | Central |

A ordem de exibição (`STATUS_META[*].ordem`) é usada para ordenar visualmente
no painel.

### Fluxo específico de criança perdida

Solicitações do tipo `crianca_perdida` **não passam** por `designado`,
`a_caminho`, `iniciado` ou `embarcado`. Como a busca é uma operação coletiva
(broadcast aos monitores) e não um deslocamento individual, o fluxo é:

```
aguardando_coordenacao
   ├── Central valida ──► equipe_acionada (broadcast geral)
   │                          ├── solicitante: "Informar que foi encontrada"
   │                          │     └► aguardando_confirmacao
   │                          │          ├► central confirma por telefone ──► concluido
   │                          │          └► central reabre ──► volta a equipe_acionada
   │                          └── central: "Criança localizada" ──► concluido
   └── Central descarta ──► cancelada
```

No kanban da Central, cards de criança perdida não mostram o botão
"Designar"; mostram **Validar/Descartar** (em Destaques) e
**Criança localizada** (no card do kanban, enquanto não estiver encerrada).


## 4.2 Prioridade (`Prioridade`)

| Prioridade | Quando aplicar |
| --- | --- |
| `critica` | Emergências médicas, criança perdida em risco |
| `alta` | Atendimentos que escalam rápido |
| `normal` | Maioria dos pedidos de acessibilidade e transporte |
| `baixa` | Casos de baixa urgência ou triagem |


## 4.3 Tipo (`TipoAjuda`)

| Tipo | Rota de origem |
| --- | --- |
| `emergencia` | `/emergencia` |
| `crianca_perdida` | `/crianca-perdida` |
| `acessibilidade` | `/acessibilidade` |
| `transporte` | `/transporte` |
