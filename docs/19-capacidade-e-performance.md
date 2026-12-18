# 19. Capacidade e performance

Este capítulo responde à pergunta: **"quantos usuários concorrentes
esse app aguenta?"** Ele faz uma **estimativa teórica** a partir da
arquitetura real do projeto e dos limites conhecidos das camadas
envolvidas. Não substitui um teste de carga real — só dá ordem de
grandeza para planejamento do evento.

> Importante: os números abaixo são **estimativas de planejamento**,
> não SLAs. Em produção, sempre validar com `supabase--db_health`,
> `supabase--slow_queries` e, idealmente, um teste de carga externo
> (k6, Artillery) contra a URL publicada.

## 19.1 O que dá e o que não dá medir dentro do Lovable

| Recurso | Disponível? |
| --- | --- |
| Teste de carga automatizado embutido | Não |
| Métricas de saúde do Postgres da instância (conexões, WAL, OOM, deadlocks) | Sim — `supabase--db_health` |
| Top queries lentas | Sim — `supabase--slow_queries` |
| Analytics de produção (visitas, eventos) | Sim — `analytics--read_project_analytics` |
| Upgrade da instância (mais CPU/RAM/conexões no banco) | Sim — Cloud → Advanced settings |
| Web Vitals (LCP/CLS/INP) do preview | Sim — `browser--performance_profile` |

Para gerar carga sintética (centenas/milhares de usuários virtuais), é
preciso rodar uma ferramenta externa — Lovable não executa isso por você.

## 19.2 Arquitetura relevante para carga

- **Front-end / SSR**: TanStack Start em **Cloudflare Workers**
  (edge, escala horizontal automática). Cada request tem orçamento de
  CPU e memória limitado (ordem de dezenas de ms de CPU e ~128 MB RAM),
  e um teto de subrequests por invocação.
- **Server functions (`createServerFn`)**: rodam no mesmo Worker, então
  herdam os mesmos limites por request. Para rajadas longas (ex.: enviar
  push para milhares de inscritos), é preciso **dividir em lotes**.
- **Banco de dados**: Postgres gerenciado pelo Lovable Cloud. O tamanho
  da instância define `max_connections`, RAM disponível para cache e
  CPU. É o **gargalo dominante** para escrita e para qualquer query não
  indexada.
- **Realtime**: canal `solicitacoes-rt`. Cada cliente (atendente,
  monitor, solicitante com a página aberta) mantém uma conexão
  WebSocket; eventos sofrem fan-out.
- **Web Push (VAPID)**: cada envio é uma chamada HTTPS para o endpoint
  do navegador do destinatário (FCM/Mozilla/Apple). Esses requests
  contam contra o orçamento de subrequests do Worker que dispara.
- **Storage**: bucket privado com fotos de criança perdida — leitura
  raramente concorrente em volume relevante.

## 19.3 Perfis de uso do app SBPC

| Cenário | Quem | Carga característica |
| --- | --- | --- |
| **Pico de chegada** | Participantes abrindo `/`, escaneando QR | Muitas leituras públicas + RPC `next_protocolo` + 1 `INSERT` em `solicitacoes` |
| **Operação contínua** | Central, atendente, monitor logados | WebSocket aberto + `UPDATE` em `solicitacoes` a cada ação |
| **Notificações em rajada** | Avisos gerais, alertas | Loops de Web Push dentro de server function |
| **Consulta de protocolo** | Solicitante voltando para acompanhar | `SELECT` por protocolo + assinatura realtime |

## 19.4 Como traduzir "usuários concorrentes" em métricas técnicas

Para cada cenário, faça as contas:

```text
req/s no Worker          = usuários × ações/min ÷ 60
conexões Postgres        ≈ req/s × tempo médio da query (s)
WebSockets simultâneos   = pessoas com a página aberta
push/segundo             = avisos × destinatários ÷ janela (s)
```

Compare:
- `conexões Postgres` com `max_connections` (visível em
  `supabase--db_health`). Acima de ~70% sustentado = saturação.
- `push/segundo` × tempo por chamada com o orçamento de CPU/subrequests
  da server function. Se passar, quebrar em batches.

## 19.5 Faixas esperadas (instância padrão Lovable Cloud)

Considerando a instância padrão (~1 GB de Postgres, ~60 conexões,
Workers no plano padrão). **Ordem de grandeza, não garantia**:

| Métrica | Confortável | Atenção | Saturação provável |
| --- | --- | --- | --- |
| Acessos à home `/` por minuto | até ~6.000 | 6.000–20.000 | >20.000 |
| Submissões de solicitação (`INSERT`) por minuto | até ~600 | 600–1.500 | >1.500 |
| Atendentes + monitores logados simultâneos | até ~50 | 50–150 | >150 |
| Solicitantes com página aberta (WebSocket) | até ~1.000 | 1.000–3.000 | >3.000 |
| Pushes enviados em rajada única | até ~500 | 500–2.000 | >2.000 (precisa fila/batch) |

Traduzindo para o SBPC: um evento com ~5–10 mil participantes ao longo
do dia, dos quais talvez 5–10% interajam com o app em uma janela de
pico de 1 hora, fica **confortavelmente** dentro dessas faixas com a
instância padrão. Picos curtos de abertura (ex.: aviso geral enviado
para todo mundo às 9h da manhã) são o cenário mais arriscado e devem
ser ensaiados.

## 19.6 Onde olhar quando algo apertar

1. `supabase--db_health` — % de conexões usadas, OOM kills, deadlocks,
   tamanho do WAL.
2. `supabase--slow_queries` — top queries por tempo total. Frequente:
   falta de índice em coluna usada em `WHERE` ou `ORDER BY`.
3. `analytics--read_project_analytics` — quantos usuários reais
   chegaram, em que horário.
4. Console do navegador + `browser--performance_profile` — se a queixa
   for "tela lenta", muitas vezes é frontend (bundle, imagem grande),
   não banco.

## 19.7 O que aumenta a capacidade

- **Subir a instância** em Cloud → Advanced settings: mais CPU, RAM e
  `max_connections` no Postgres. Cuidado com custo.
- **Índices** nas colunas mais filtradas (status, atendente_id, etc.).
  Validar com `EXPLAIN ANALYZE` via `supabase--read_query`.
- **Batches de push**: em vez de enviar 5.000 pushes em um único loop
  dentro de uma server function, disparar em lotes de 100–200 com `Promise.all`,
  ou agendar via `pg_cron` chamando um endpoint público
  (`/api/public/*`) com verificação por segredo.
- **Cache de leituras públicas**: páginas como `/`, lista oficial de
  locais (`src/lib/locais.ts`) já são estáticas — manter assim
  (sem queries dinâmicas) é o maior ganho gratuito.

## 19.8 Como rodar um teste de carga real (fora do Lovable)

Exemplo mínimo com **k6** simulando usuários abrindo a home e criando
uma solicitação:

```js
// k6 run --vus 200 --duration 2m smoke.js
import http from "k6/http";
import { sleep, check } from "k6";

export const options = {
  stages: [
    { duration: "30s", target: 100 },
    { duration: "1m",  target: 500 },
    { duration: "30s", target: 0 },
  ],
};

const BASE = "https://sbpc.lovable.app";

export default function () {
  const home = http.get(`${BASE}/`);
  check(home, { "home 200": (r) => r.status === 200 });
  sleep(2);

  // Exemplo: GET de um local com QR pré-preenchido
  const qr = http.get(`${BASE}/?qrcodeid=1001`);
  check(qr, { "qr 200": (r) => r.status === 200 });
  sleep(3);
}
```

Durante o teste, em paralelo, chamar `supabase--db_health` algumas
vezes e observar a evolução de conexões e CPU.

## 19.9 Checklist pré-evento (SBPC)

48 horas antes do início:

- [ ] Rodar smoke test k6: 100 → 500 → 1.000 VUs por 2 min cada.
- [ ] Conferir `supabase--db_health` antes, durante e depois.
- [ ] Conferir `supabase--slow_queries` — se top 5 mudou, criar índice.
- [ ] Se o pico esperado for >1.000 solicitantes ativos
      simultaneamente, considerar subir 1 nível de instância
      preventivamente.
- [ ] Ensaiar 1 disparo de aviso geral em ambiente de simulação
      (`/admin-simulacao`) para medir o tempo do loop de push.
- [ ] Garantir que ninguém vai fazer deploy no dia do evento.
