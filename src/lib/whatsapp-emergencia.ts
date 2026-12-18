// Helpers puros (usáveis no browser) para envio de mensagens via WhatsApp
// pela Central de Emergências. Como wa.me não permite anexar mídia, quando há
// foto ela entra como link no corpo da mensagem.
import { LOCAIS } from "@/lib/locais";
import type { Solicitacao } from "@/lib/solicitacoes";

export type ContatoWhatsapp = {
  id: string;
  nome: string;
  numero: string; // apenas dígitos, com código do país (ex.: "5521999990000")
  papel: string | null;
  ativo: boolean;
};

// Normaliza número para o formato aceito pelo WhatsApp (apenas dígitos).
export function normalizarNumeroWhatsapp(numero: string): string {
  return (numero ?? "").replace(/\D+/g, "");
}

// Formatação leve para exibição: "+55 21 99999-0000"
export function formatarNumeroWhatsapp(numero: string): string {
  const d = normalizarNumeroWhatsapp(numero);
  if (d.length === 13) {
    return `+${d.slice(0, 2)} ${d.slice(2, 4)} ${d.slice(4, 9)}-${d.slice(9)}`;
  }
  if (d.length === 12) {
    return `+${d.slice(0, 2)} ${d.slice(2, 4)} ${d.slice(4, 8)}-${d.slice(8)}`;
  }
  if (d.length === 11) {
    return `${d.slice(0, 2)} ${d.slice(2, 7)}-${d.slice(7)}`;
  }
  return numero;
}

export function montarMensagemCriancaPerdida(
  s: Solicitacao,
  opts?: { fotoUrl?: string | null },
): string {
  const linhas: string[] = [];
  linhas.push(`*Criança perdida — SBPC/UFF*`);
  linhas.push(`Protocolo: ${s.protocolo}`);
  if (s.nomeUsuario) linhas.push(`Responsável: ${s.nomeUsuario}`);
  if (s.contato) linhas.push(`Contato: ${s.contato}`);
  const origem =
    (s.origemLocalId && LOCAIS.find((l) => l.id === s.origemLocalId)?.nome) ||
    s.origemDescricao ||
    "—";
  linhas.push(`Local visto por último: ${origem}`);
  if (s.necessidades && s.necessidades.length > 0) {
    linhas.push(`Detalhes:`);
    for (const n of s.necessidades) linhas.push(`• ${n}`);
  }
  if (s.observacoes) linhas.push(`Observações: ${s.observacoes}`);
  if (opts?.fotoUrl) {
    linhas.push(`Foto da criança (link temporário): ${opts.fotoUrl}`);
  }
  return linhas.join("\n");
}

export function linkWhatsapp(numero: string, texto: string): string {
  const num = normalizarNumeroWhatsapp(numero);
  return `https://api.whatsapp.com/send?phone=${num}&text=${encodeURIComponent(texto)}`;
}

// Mensagem para emergência médica. O link temporário (quando existir) permite
// que quem não é cadastrado veja o chamado até a expiração.
export function montarMensagemEmergencia(
  s: Solicitacao,
  opts?: { linkUrl?: string | null },
): string {
  const linhas: string[] = [];
  linhas.push(`*Emergência médica — SBPC/UFF*`);
  linhas.push(`Protocolo: ${s.protocolo}`);
  if (s.nomeUsuario) linhas.push(`Solicitante: ${s.nomeUsuario}`);
  if (s.contato) linhas.push(`Contato: ${s.contato}`);
  const origem =
    (s.origemLocalId && LOCAIS.find((l) => l.id === s.origemLocalId)?.nome) ||
    s.origemDescricao ||
    "—";
  linhas.push(`Local: ${origem}`);
  if (s.origemLat != null && s.origemLng != null) {
    linhas.push(`Coordenadas: ${s.origemLat.toFixed(5)}, ${s.origemLng.toFixed(5)}`);
  }
  if (s.necessidades && s.necessidades.length > 0) {
    linhas.push(`Dados do chamado:`);
    for (const n of s.necessidades) linhas.push(`• ${n}`);
  }
  if (s.observacoes) linhas.push(`Observações: ${s.observacoes}`);
  if (opts?.linkUrl) {
    linhas.push(`Ver chamado (link temporário): ${opts.linkUrl}`);
  }
  return linhas.join("\n");
}
