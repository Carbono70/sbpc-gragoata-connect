import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Accessibility,
  AlertTriangle,
  Baby,
  Bus,
  ExternalLink,
  HeartPulse,
  Info,
  Lock,
} from "lucide-react";


import { BigActionButton } from "@/components/BigActionButton";
import { InstitutionalFooter } from "@/components/PageLayout";
import { useReadLocalFromSearch } from "@/components/LocationPanel";
import { coerceQcodeSearch } from "@/lib/qr-parse";
import { CardLocalizacao } from "@/components/CardLocalizacao";
import { useOrigem } from "@/lib/origem";
import { useOperacaoAtiva } from "@/lib/inicio-operacao";
import { useDisponibilidade } from "@/lib/disponibilidade";
import { AvisoForaHorario } from "@/components/AvisoForaHorario";
import { MODO_DEMONSTRACAO } from "@/lib/demonstracao";


import bannerAsset from "@/assets/banner-sbpc.png.asset.json";

type SearchParams = { local?: string; qcode?: number };

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): SearchParams => ({
    local: typeof s.local === "string" ? s.local : undefined,
    qcode: coerceQcodeSearch(s),
  }),
  head: () => ({
    meta: [
      { title: "SBPC 2026 na UFF — Apoio a quem precisa de ajuda" },
      {
        name: "description",
        content:
          "Emergência médica, criança perdida, apoio de acessibilidade e transporte acessível no Campus do Gragoatá durante a 78ª Reunião Anual da SBPC.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://sbpc.lovable.app/" },
      { property: "og:title", content: "SBPC 2026 na UFF — Apoio a quem precisa de ajuda" },
      {
        property: "og:description",
        content:
          "Demonstração dos serviços de apoio oferecidos durante a SBPC, de 26/07 a 01/08/2026. Serviços encerrados.",
      },
      { property: "og:image", content: "https://sbpc.lovable.app/__l5e/assets-v1/0c38ee16-6ceb-406c-a918-6c8ff2540421/banner-sbpc.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://sbpc.lovable.app/__l5e/assets-v1/0c38ee16-6ceb-406c-a918-6c8ff2540421/banner-sbpc.png" },
    ],
    links: [{ rel: "canonical", href: "https://sbpc.lovable.app/" }],
  }),
  component: Home,
});

function ServicoIndisponivel({
  titulo,
  mensagem,
  icon,
}: {
  titulo: string;
  mensagem: string | null;
  icon: React.ReactNode;
}) {
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-2xl border-2 border-warning/60 bg-warning/10 px-4 py-4 shadow-lg"
    >
      {icon}
      <div>
        <div className="text-base font-semibold text-foreground">{titulo}</div>
        <p className="mt-1 text-sm font-medium text-foreground">{mensagem}</p>
      </div>
    </div>
  );
}

function Home() {
  const { local, qcode } = Route.useSearch();
  useReadLocalFromSearch(local, qcode);
  const origem = useOrigem();
  const operacaoAtiva = useOperacaoAtiva();
  const dispEmergencia = useDisponibilidade("emergencia_medica");
  const dispCrianca = useDisponibilidade("crianca_perdida");
  const dispTransporte = useDisponibilidade("transporte");
  const dispAcessibilidade = useDisponibilidade("acessibilidade");
  const foraHorario =
    !MODO_DEMONSTRACAO &&
    dispEmergencia.bloqueado &&
    dispCrianca.bloqueado &&
    dispTransporte.bloqueado &&
    dispAcessibilidade.bloqueado;
  // Aviso do último dia: some automaticamente às 16h BRT de 01/08/2026.
  const ultimoDiaAviso = !MODO_DEMONSTRACAO && !foraHorario && Date.now() < Date.parse("2026-08-01T19:00:00Z");



  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <a href="#acoes" className="skip-link">Pular para as ações</a>

      <header className="bg-institutional">
        <img
          src={bannerAsset.url}
          alt="Banner oficial da 78ª Reunião Anual da SBPC — Ciência para todos: soberania, desenvolvimento e inclusão. De 26/07 a 01/08 de 2026 na UFF, Niterói/RJ."
          className="w-full h-auto block"
        />
        <div className="mx-auto w-full max-w-3xl px-5 pt-6 pb-10 sm:pt-8 sm:pb-14">
          <h1 className="font-display text-3xl sm:text-4xl leading-tight">
            SBPC 2026
          </h1>
          <p className="mt-3 text-base sm:text-lg text-foreground/85 max-w-prose">
            Apoio a quem precisa de ajuda no{" "}
            <strong className="font-bold">Campus do Gragoatá</strong>: emergência, criança perdida,
            acessibilidade e transporte acessível.
          </p>
          {!MODO_DEMONSTRACAO && !operacaoAtiva && (
            <div
              role="status"
              className="no-print mt-5 flex items-start gap-3 rounded-2xl border-4 border-amber-500 bg-amber-100 px-4 py-4 text-amber-950 shadow-lg"
            >
              <AlertTriangle size={28} strokeWidth={2.5} aria-hidden="true" className="mt-0.5 shrink-0" />
              <p className="text-base font-semibold leading-snug">
                <span className="font-extrabold uppercase">Atenção:</span> os serviços da Central de
                Apoio estarão disponíveis a partir do dia 27/7 às 8 horas. Em caso de emergências,
                procure a equipe de apoio do evento.
              </p>
            </div>
          )}

          {ultimoDiaAviso && (
            <div
              role="status"
              className="no-print mt-5 flex items-start gap-3 rounded-2xl border-4 border-destructive bg-destructive/10 px-4 py-4 shadow-lg"
            >
              <AlertTriangle size={28} strokeWidth={2.5} aria-hidden="true" className="mt-0.5 shrink-0 text-destructive" />
              <p className="text-base font-semibold leading-snug text-foreground">
                Hoje é o última dia do evento e este serviço, será encerrado às 16 hs.
              </p>
            </div>
          )}


          <a
            href="http://sbpc.uff.br"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2.5 text-sm font-semibold text-primary hover:bg-primary/15 focus-visible:bg-primary/15 transition-colors"
          >
            <ExternalLink size={20} strokeWidth={2.25} aria-hidden="true" />
            Sítio da SBPC
          </a>
        </div>
      </header>

      <main className="flex-1">
        <section
          id="acoes"
          aria-labelledby="acoes-titulo"
          className="mx-auto w-full max-w-3xl px-4 -mt-6 sm:-mt-8"
        >
          <h2 id="acoes-titulo" className="sr-only">
            Como podemos ajudar você
          </h2>

          {origem.qrDesconhecido == null ? (
            <div className="mb-3">
              <CardLocalizacao qrcodeUrl={qcode} />
            </div>
          ) : null}

          {operacaoAtiva && foraHorario ? (
            <AvisoForaHorario />
          ) : (
          <div className="grid grid-cols-1 gap-3">

            {operacaoAtiva && (
              dispEmergencia.bloqueado && !MODO_DEMONSTRACAO ? (
                <ServicoIndisponivel
                  titulo="Emergência médica"
                  mensagem={dispEmergencia.mensagem}
                  icon={<HeartPulse size={24} strokeWidth={2.25} aria-hidden="true" className="mt-0.5 shrink-0 text-warning-foreground" />}
                />
              ) : (
                <div className="rounded-2xl border-2 border-destructive/30 bg-card p-1.5 shadow-lg">
                  <BigActionButton
                    to="/emergencia"
                    tone="medical"
                    label="Emergência médica"
                    description={MODO_DEMONSTRACAO ? "Conhecer o formulário — sem atendimento" : "Acionar apoio imediato no campus"}
                    ariaLabel="Emergência médica — acionar apoio imediato"
                    icon={<HeartPulse size={24} strokeWidth={2.25} aria-hidden="true" />}
                  />
                </div>
              )
            )}

            {dispCrianca.bloqueado && !MODO_DEMONSTRACAO ? (
              <ServicoIndisponivel
                titulo="Criança perdida"
                mensagem={dispCrianca.mensagem}
                icon={<Baby size={24} strokeWidth={2.25} aria-hidden="true" className="mt-0.5 shrink-0 text-warning-foreground" />}
              />
            ) : (
              <div className="rounded-2xl border-2 bg-card p-1.5 shadow-lg" style={{ borderColor: 'rgba(143, 184, 193, 0.55)' }}>
                <BigActionButton
                  to="/crianca-perdida"
                  tone="child"
                  label="Criança perdida"
                  description={MODO_DEMONSTRACAO ? "Conhecer o formulário — sem atendimento" : "Acionar a equipe para localizar uma criança"}
                  ariaLabel="Reportar criança perdida no campus"
                  icon={<Baby size={24} strokeWidth={2.25} aria-hidden="true" />}
                />
              </div>
            )}

            {operacaoAtiva && (
              dispTransporte.bloqueado && !MODO_DEMONSTRACAO ? (
                <ServicoIndisponivel
                  titulo="Transporte acessível"
                  mensagem={dispTransporte.mensagem}
                  icon={<Bus size={24} strokeWidth={2.25} aria-hidden="true" className="mt-0.5 shrink-0 text-warning-foreground" />}
                />
              ) : (
                <div className="rounded-2xl border-2 border-border bg-card p-1.5 shadow-lg">
                  <BigActionButton
                    to="/transporte"
                    tone="transport"
                    label="Solicitar transporte acessível"
                    description="Veículo adaptado dentro do campus"
                    icon={<Bus size={24} strokeWidth={2.25} aria-hidden="true" />}
                  />
                </div>
              )
            )}

            {dispAcessibilidade.bloqueado && !MODO_DEMONSTRACAO ? (
              <ServicoIndisponivel
                titulo="Apoio de acessibilidade"
                mensagem={dispAcessibilidade.mensagem}
                icon={<Accessibility size={24} strokeWidth={2.25} aria-hidden="true" className="mt-0.5 shrink-0 text-warning-foreground" />}
              />
            ) : (
              <div className="rounded-2xl border-2 border-border bg-card p-1.5 shadow-lg">
                <BigActionButton
                  to="/acessibilidade"
                  tone="access"
                  label="Preciso de apoio de acessibilidade"
                  description="PcD, idosos e neurodivergentes"
                  ariaLabel="Solicitar apoio de acessibilidade"
                  icon={<Accessibility size={24} strokeWidth={2.25} aria-hidden="true" />}
                />
              </div>
            )}



          </div>
          )}


          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/minhas-solicitacoes"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline focus-visible:underline"
            >
              Minhas solicitações
            </Link>
            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground focus-visible:text-foreground"
            >
              <Lock size={14} aria-hidden="true" />
              Área restrita
            </Link>
          </div>


          <p className="mt-6 rounded-xl bg-secondary/70 px-4 py-3 text-sm text-muted-foreground">
            <Info size={20} strokeWidth={2.25} aria-hidden="true" className="mr-1.5 inline align-text-bottom" />
            Você também pode acessar este app escaneando os{" "}
            <strong className="text-foreground">QR codes</strong> espalhados pelo campus.
          </p>
        </section>
      </main>

      <InstitutionalFooter />
    </div>
  );
}
