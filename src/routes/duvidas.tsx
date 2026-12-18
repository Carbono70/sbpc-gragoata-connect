import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { PageLayout } from "@/components/PageLayout";
import { FieldText, FieldTextarea } from "@/components/ui-bits";
import { enviarDuvida } from "@/lib/duvidas.functions";

export const Route = createFileRoute("/duvidas")({
  head: () => ({
    meta: [
      { title: "Dúvidas — SBPC 2026 na UFF" },
      { name: "description", content: "Canal para envio de dúvidas sobre o aplicativo da SBPC 2026." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Dúvidas — SBPC 2026 na UFF" },
      { property: "og:description", content: "Canal para envio de dúvidas sobre o aplicativo da SBPC 2026." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DuvidasPage,
});

const SECOES = [
  "Página inicial",
  "Emergência médica",
  "Criança perdida",
  "Acessibilidade",
  "Transporte adaptado",
  "Acompanhar solicitação",
  "Login / cadastro",
  "Notificações",
  "Outro",
] as const;

const TIPOS = [
  "Como usar",
  "Erro ou falha (bug)",
  "Sugestão",
  "Cadastro / acesso",
  "Outro",
] as const;

function DuvidasPage() {
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [secao, setSecao] = useState<string>(SECOES[0]);
  const [secaoOutra, setSecaoOutra] = useState("");
  const [tipo, setTipo] = useState<string>(TIPOS[0]);
  const [descricao, setDescricao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviado, setEnviado] = useState<{ id: string } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    if (!nome.trim()) return setErro("Informe seu nome.");
    if (!telefone.trim()) return setErro("Informe um telefone para contato.");
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim()))
      return setErro("Informe um email válido.");
    const secaoFinal = secao === "Outro" ? secaoOutra.trim() : secao;
    if (!secaoFinal) return setErro("Informe em que parte do site é a dúvida.");
    if (descricao.trim().length < 10)
      return setErro("Descreva a sua dúvida com pelo menos 10 caracteres.");

    setEnviando(true);
    try {
      const res = await enviarDuvida({
        data: {
          nome: nome.trim(),
          telefone: telefone.trim(),
          email: email.trim(),
          secao: secaoFinal,
          tipo,
          descricao: descricao.trim(),
        },
      });
      if (!res.ok) {
        setErro(res.error ?? "Não foi possível enviar. Tente novamente.");
        return;
      }
      setEnviado({ id: res.id });
    } catch (err: any) {
      setErro(err?.message ?? "Erro inesperado ao enviar a dúvida.");
    } finally {
      setEnviando(false);
    }
  }

  if (enviado) {
    return (
      <PageLayout title="Dúvida enviada" intro="Recebemos a sua mensagem.">
        <div className="rounded-2xl border-2 border-primary/40 bg-primary/5 p-5">
          <p className="text-base text-foreground">
            Obrigado! Sua dúvida foi registrada com o código{" "}
            <span className="font-mono font-semibold">{enviado.id.slice(0, 8)}</span>.
          </p>
          <p className="mt-2 text-sm text-foreground">
            A equipe da SBPC responderá por email no endereço informado. O prazo
            pode variar conforme o volume de mensagens.
          </p>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title="Dúvidas sobre o aplicativo"
      intro="Envie a sua dúvida sobre o aplicativo da SBPC 2026. Não é preciso fazer login."
    >
      <div className="rounded-xl border-2 border-amber-400 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500 dark:bg-amber-950/40 dark:text-amber-100">
        A resposta será enviada por email pela equipe da SBPC, a partir de um
        endereço pessoal do responsável.
        <strong> Confira se o email informado abaixo está correto.</strong>
      </div>

      <form onSubmit={onSubmit} className="mt-4 grid gap-4" noValidate>
        <FieldText
          id="nome"
          label="Nome"
          value={nome}
          onChange={setNome}
          placeholder="Como podemos te chamar"
          required
        />
        <FieldText
          id="telefone"
          label="Telefone"
          value={telefone}
          onChange={setTelefone}
          placeholder="(21) 9 9999-0000"
          type="tel"
          required
        />
        <FieldText
          id="email"
          label="Email"
          value={email}
          onChange={setEmail}
          placeholder="contact-8d339797@example.invalid"
          type="email"
          required
          hint="Informe um email que você acesse — a resposta será enviada para este endereço pela equipe da SBPC."
        />

        <div className="grid min-w-0 gap-1.5">
          <label htmlFor="secao" className="text-sm font-medium text-foreground">
            Em que parte do site é a dúvida? <span className="text-destructive">*</span>
          </label>
          <select
            id="secao"
            value={secao}
            onChange={(e) => setSecao(e.target.value)}
            required
            className="min-h-12 w-full min-w-0 rounded-xl border border-input bg-card px-4 py-3 text-base text-foreground"
          >
            {SECOES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        {secao === "Outro" ? (
          <FieldText
            id="secao-outra"
            label="Descreva a parte do site"
            value={secaoOutra}
            onChange={setSecaoOutra}
            placeholder="Ex.: cadastro de QR code"
            required
          />
        ) : null}

        <div className="grid min-w-0 gap-1.5">
          <label htmlFor="tipo" className="text-sm font-medium text-foreground">
            Tipo da dúvida <span className="text-destructive">*</span>
          </label>
          <select
            id="tipo"
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            required
            className="min-h-12 w-full min-w-0 rounded-xl border border-input bg-card px-4 py-3 text-base text-foreground"
          >
            {TIPOS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        <FieldTextarea
          id="descricao"
          label="Descreva a sua dúvida"
          value={descricao}
          onChange={setDescricao}
          placeholder="Conte com detalhes o que aconteceu ou o que você quer saber. Quanto mais detalhes, melhor será a resposta."
          required
          hint={`${descricao.trim().length}/4000 caracteres`}
        />

        {erro ? (
          <p role="alert" className="rounded-xl border-2 border-destructive bg-destructive/10 p-3 text-sm font-medium text-destructive">
            {erro}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={enviando}
          className="min-h-12 rounded-xl bg-primary px-5 py-3 text-base font-semibold text-primary-foreground shadow-sm hover:brightness-110 disabled:opacity-60"
        >
          {enviando ? "Enviando..." : "Enviar dúvida"}
        </button>
      </form>
    </PageLayout>
  );
}
