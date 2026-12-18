# 6. Operação no evento

## 6.1 Antes do evento

1. **Cadastrar locais e QR codes** em `/admin` (aba Locais e QR Codes).
   Cada `qr_pontos` recebe um `qrcodeid` numérico curto (começa em 1001).
   Imprima e fixe os QR codes nos pontos estratégicos do Gragoatá.
2. **Cadastrar usuários** em `/admin` (aba Usuários): operadores da
   central, coordenadores, monitores, motoristas e equipe médica. Cada um
   recebe um ou mais papéis (`app_role`).
3. **Validar push** em `/admin-teste-push`: inscrever um navegador da
   equipe e disparar um push de teste.
4. **Validar fluxos** em `/admin-simulacao`: cria solicitações fictícias e
   simula transições.

## 6.2 Durante o evento

- A **Central** (`/central`) deve ficar visível em uma TV ou monitor
  grande, com som ligado.
- **Atendentes** abrem o app no celular em `/atendente`, marcam-se como
  `disponivel` e ficam aguardando designações.
- **Monitores de acessibilidade** podem usar `/monitor`, que é mais
  enxuto e permite filtrar por proximidade.
- **Participantes** chegam pelos QR codes ou pelo link
  `https://sbpc.lovable.app`.

## 6.3 Recuperação de problemas comuns

- **Não recebo som de alerta na Central**: clique no banner amarelo
  "Habilitar alertas sonoros" e confirme que o botão "Som" está ativo.
- **Push não chega**: verifique se o navegador autorizou notificações e
  se há uma linha em `push_subscriptions` para o usuário; tente disparar
  pelo `/admin-teste-push`.
- **Solicitação não aparece para outro usuário**: confirme que a tabela
  `solicitacoes` recebeu o `INSERT` (RLS permite anônimos, mas exige
  GRANT — vide migração de 17/06/2026); verifique se a Central tem
  conexão com a internet (canal realtime `solicitacoes-rt` precisa estar
  ativo).
- **Foto da criança perdida não abre**: o link assinado expira em 30
  minutos; recarregue a página de acompanhamento.

## 6.4 Após o evento

- Exporte os dados de `solicitacoes` (via console do banco) para
  relatório final.
- Desabilite manualmente os QR codes em `qr_pontos.ativo = false` se
  quiser preservar histórico sem deixar o app responder.
