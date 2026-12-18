# 1. Visão geral do app

## O que é

Um aplicativo web acessível para **pedir e coordenar apoio** durante a 78ª
Reunião Anual da SBPC, realizada no Campus do Gragoatá da UFF entre 26 de
julho e 1 de agosto de 2026.

O app abre direto no navegador (não precisa instalar) e funciona em celular,
tablet ou computador. Pode ser acessado pelo endereço
`https://sbpc.lovable.app` ou escaneando os **QR codes** espalhados pelos
pontos do campus — o QR já preenche o local de origem do pedido.

## Para quem

- **Participantes do evento** que precisem de ajuda imediata: emergência
  médica, criança perdida, apoio de acessibilidade ou transporte acessível.
- **Voluntários e monitores** que atendem chamados no campo.
- **Atendentes e equipe médica/motoristas** que executam atendimentos.
- **Operadores e coordenadores da Central** que despacham, acompanham e
  encaminham casos.
- **Administradores** que configuram locais, usuários, QR codes e testam o
  sistema antes e durante o evento.

## Problemas que resolve

1. **Pedido rápido e sem cadastro.** Qualquer pessoa, sem login, consegue
   abrir o app, escolher um dos quatro grandes botões na home e gerar um
   protocolo (formato `SBPC-XXXX`) em poucos toques.
2. **Origem precisa.** O QR code do ponto, a geolocalização do navegador
   ou uma seleção manual de local definem onde está quem pediu ajuda.
3. **Acompanhamento pelo solicitante.** Após enviar o pedido, a pessoa é
   levada para uma página de acompanhamento com o número do protocolo, e
   também encontra o protocolo em "Minhas solicitações" no mesmo
   dispositivo.
4. **Central em tempo real.** A equipe vê os chamados aparecerem
   automaticamente (sem precisar atualizar a página), com alertas sonoros
   para emergências e crianças perdidas.
5. **Trilha de auditoria.** Cada mudança de status fica registrada no
   histórico da solicitação, com horário e quem fez.
6. **Acessibilidade real.** Tipografia grande, contraste reforçado,
   componentes com `aria-live`, suporte a leitores de tela
   (NVDA/JAWS/VoiceOver/TalkBack) e botão flutuante de acessibilidade.

## O que NÃO é

- Não é um app de cadastro público — apenas pedido de ajuda.
- Não armazena dados sensíveis além do nome opcional e contato fornecidos
  no formulário.
- Não substitui o atendimento 192/193/199, apenas organiza o apoio interno
  do evento e aciona a equipe especializada presente no campus.
