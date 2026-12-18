import type { AppRole } from "@/lib/auth";

export type ManualMeta = {
  slug: string;
  rota: string;
  titulo: string;
  resumo: string;
  papeis: AppRole[];
  painel?: string;
};

// Papéis com acesso amplo aos manuais (podem consultar qualquer manual)
export const ROLES_MANUAL_AMPLO: AppRole[] = ["admin", "super", "homologador", "coordenador"];

export const MANUAIS: ManualMeta[] = [
  {
    slug: "monitor",
    rota: "/manuais/monitor",
    titulo: "Manual do Monitor",
    resumo:
      "Fluxo de atendimento em campo: entrar em serviço, aceitar/rejeitar chamado, concluir. Vale para monitores de acessibilidade, Libras e cuidador.",
    papeis: ["monitor_acessibilidade", "monitor_libras", "monitor_cuidador"],
    painel: "/monitor",
  },
  {
    slug: "motorista",
    rota: "/manuais/motorista",
    titulo: "Manual do Motorista (Transporte Adaptado)",
    resumo:
      "Fluxo do transporte adaptado: aceitar/rejeitar chamado, embarcar, desembarcar e concluir a viagem.",
    papeis: ["motorista"],
    painel: "/atendente",
  },
  {
    slug: "central-acessibilidade-operador",
    rota: "/manuais/central-acessibilidade-operador",
    titulo: "Manual do Operador — Central de Acessibilidade",
    resumo:
      "Triagem, designação para monitor/motorista, rejeição com justificativa, reatribuição e leitura dos destaques de tempo (vermelho após 5 min, laranja para retorno).",
    papeis: ["operador_acessibilidade", "operador_central"],
    painel: "/central-acessibilidade",
  },
  {
    slug: "central-acessibilidade-coordenador",
    rota: "/manuais/central-acessibilidade-coordenador",
    titulo: "Manual do Coordenador — Central de Acessibilidade",
    resumo:
      "Visão de coordenação: acompanhar a fila, decidir reatribuições e rejeições, apoiar a equipe da central e do campo.",
    papeis: ["coordenador_acessibilidade", "coordenador_central", "super_central"],
    painel: "/central-acessibilidade",
  },
  {
    slug: "central-emergencia-operador",
    rota: "/manuais/central-emergencia-operador",
    titulo: "Manual do Operador — Central de Emergências",
    resumo:
      "Validar/descartar criança perdida (com envio pelo WhatsApp e mensagem do Ponto de Encontro), aceitar/rejeitar emergência médica.",
    papeis: ["operador_emergencia", "operador_central"],
    painel: "/central-emergencia",
  },
  {
    slug: "central-emergencia-coordenador",
    rota: "/manuais/central-emergencia-coordenador",
    titulo: "Manual do Coordenador — Central de Emergências",
    resumo:
      "Visão de coordenação da central de emergências: acompanhar chamados críticos, apoiar validação de criança perdida e decisão sobre emergências médicas.",
    papeis: ["coordenador_emergencia", "coordenador_central", "super_central"],
    painel: "/central-emergencia",
  },
  {
    slug: "homologador",
    rota: "/homologacao/manual",
    titulo: "Manual do Homologador",
    resumo:
      "Como ativar o modo homologação, simular papéis e conduzir testes de ponta a ponta sem contaminar dados operacionais.",
    papeis: ["homologador"],
  },
];

export function manuaisDoUsuario(roles: AppRole[]): ManualMeta[] {
  const amplo = roles.some((r) => ROLES_MANUAL_AMPLO.includes(r));
  if (amplo) return MANUAIS;
  return MANUAIS.filter((m) => m.papeis.some((p) => roles.includes(p)));
}

export function papeisComAcessoAoManual(m: ManualMeta): AppRole[] {
  return Array.from(new Set<AppRole>([...ROLES_MANUAL_AMPLO, ...m.papeis]));
}

/** Retorna a rota do manual mais apropriado para o painel e o conjunto de papéis atual. */
export function manualDoPainel(painel: string, roles: AppRole[]): string | null {
  const candidatos = MANUAIS.filter((m) => m.painel === painel);
  if (candidatos.length === 0) return null;
  // Preferir um manual cujo papel o usuário tenha
  const match = candidatos.find((m) => m.papeis.some((p) => roles.includes(p)));
  return (match ?? candidatos[0]).rota;
}
