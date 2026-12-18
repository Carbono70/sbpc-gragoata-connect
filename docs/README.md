# Documentação — SBPC 2026 / Apoio no Campus do Gragoatá

Esta pasta documenta o estado atual do aplicativo de apoio aos participantes da
**78ª Reunião Anual da SBPC** (26/07 a 01/08 de 2026, Campus do Gragoatá / UFF,
Niterói/RJ). A documentação cobre tanto o uso pela equipe do evento quanto a
arquitetura técnica para desenvolvedores.

Uma versão consolidada em `.docx` está disponível em
`/mnt/documents/SBPC-2026-Documentacao.docx`.

## Sumário

### Parte 1 — Para a equipe do evento

1. [Visão geral do app](01-visao-geral.md)
2. [Fluxos do participante (quem pede ajuda)](02-fluxos-do-participante.md)
3. [Perfis de atendimento e a Central](03-perfis-e-central.md)
4. [Status e prioridades de uma solicitação](04-status-e-prioridades.md)
5. [Notificações (push) e alertas](05-notificacoes.md)
6. [Operação no evento](06-operacao-no-evento.md)

### Parte 2 — Para desenvolvedores

10. [Arquitetura e stack](10-arquitetura.md)
11. [Mapa de rotas](11-rotas.md)
12. [Camada de dados (`src/lib/`)](12-camada-de-dados.md)
13. [Banco de dados (Supabase)](13-banco-de-dados.md)
14. [Segurança: RLS, papéis e funções públicas](14-seguranca-rls.md)
15. [Realtime, Storage e Push](15-realtime-storage-push.md)
16. [Autenticação](16-auth.md)
17. [Configuração e ambientes](17-configuracao-ambientes.md)
18. [Histórico de migrações](18-historico-migracoes.md)
19. [Capacidade e performance](19-capacidade-e-performance.md)

## URLs

- Preview: `https://id-preview--c997be5e-7369-4fba-81e3-5a759177a0a2.lovable.app`
- Publicado: `https://sbpc.lovable.app`
