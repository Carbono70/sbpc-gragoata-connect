// Geração de dados simulados para demonstração da SBPC.
// Marca tudo com prefixo [SEED] em observacao_interna para permitir limpeza segura.
import { supabase } from "@/integrations/supabase/client";
import { LOCAIS } from "@/lib/locais";
import { monitoresStore, type MonitorCadastrado } from "@/lib/admin-store";
import {
  solicitacoesStore,
  type Prioridade,
  type StatusSolicitacao,
  type TipoAjuda,
} from "@/lib/solicitacoes";

export const SEED_TAG = "[SEED]";

const NOMES = [
  "Ana Souza", "Bruno Lima", "Carla Mendes", "Diego Alves", "Elisa Tavares",
  "Felipe Rocha", "Gabriela Dias", "Henrique Costa", "Isabela Nunes", "João Pedro",
  "Karen Vieira", "Lucas Martins", "Mariana Castro", "Nicolas Reis", "Olívia Pinto",
  "Paulo Henrique", "Queila Ramos", "Rafael Borges", "Sabrina Lopes", "Tiago Faria",
  "Úrsula Melo", "Vitor Hugo", "Wesley Cardoso", "Xavier Brito", "Yasmin Cunha",
  "Zeca Pagodinho", "Amanda Cruz", "Beatriz Faro", "Caio Teles", "Daniela Prado",
];

const MONITORES_ACESSIBILIDADE = [
  "Luana Beltrão", "Marcos Galvão", "Natália Quintão", "Otávio Sampaio", "Patrícia Vidal", "Renan Goulart",
];

const COORDENADORES = [
  "Aline Pacheco", "Bernardo Castro", "Camila Duarte",
];

const VEICULOS = ["Veículo 1", "Veículo 2"];

const OBS_ACESSIBILIDADE = [
  "Uso cadeira de rodas e preciso de apoio para chegar ao auditório.",
  "Tenho baixa visão, gostaria de acompanhamento.",
  "Estou com criança no colo, preciso de fila preferencial.",
  "Sou surdo, preciso de intérprete de Libras.",
];

const OBS_TRANSPORTE = [
  "Preciso de transporte até a entrada do Bloco E.",
  "Cadeirante a caminho do auditório principal.",
  "Idoso com dificuldade de locomoção.",
  "Acompanhante com muletas precisa de apoio.",
];

const OBS_EMERGENCIA = [
  "Desmaio próximo ao Bloco D.",
  "Pessoa com dor no peito na praça central.",
  "Queda em frente ao Bloco B, possível fratura.",
];

const OBS_CRIANCA = [
  "Criança de 5 anos, camiseta amarela, vista por último perto do credenciamento.",
  "Menino, ~7 anos, calça jeans e tênis branco, sumiu na fila do café.",
  "Menina de 4 anos, vestido vermelho, perto da praça central.",
];

const NECESSIDADES_ACESS = [
  ["cadeira de rodas"],
  ["baixa visão", "acompanhante"],
  ["mobilidade reduzida"],
  ["surdez", "libras"],
];

function pick<T>(arr: T[], i: number): T {
  return arr[i % arr.length];
}

function rand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

// ============= Monitores =============

export function popularMonitores() {
  const existentes = new Set(monitoresStore.list().map((m) => m.nome));
  let criados = 0;
  for (const nome of MONITORES_ACESSIBILIDADE) {
    if (existentes.has(nome)) continue;
    monitoresStore.criar({ nome, tipo: "acessibilidade", status: "disponivel" });
    criados++;
  }
  for (const nome of COORDENADORES) {
    if (existentes.has(nome)) continue;
    monitoresStore.criar({ nome, tipo: "coordenacao", status: "disponivel" });
    criados++;
  }
  return criados;
}

export function limparMonitoresSeed() {
  const all = monitoresStore.list();
  const seedNomes = new Set<string>([...MONITORES_ACESSIBILIDADE, ...COORDENADORES]);
  let removidos = 0;
  for (const m of all) {
    if (seedNomes.has(m.nome)) {
      monitoresStore.remover(m.id);
      removidos++;
    }
  }
  return removidos;
}

// ============= Solicitações =============

type SeedSpec = {
  tipo: TipoAjuda;
  quantidade: number;
};

const STATUSES_COMUNS: StatusSolicitacao[] = [
  "aguardando", "designado", "a_caminho", "iniciado", "concluido", "concluido",
];
const STATUSES_TRANSPORTE: StatusSolicitacao[] = [
  "aguardando_coordenacao", "designado", "a_caminho", "embarcado", "concluido",
];
const STATUSES_EMERG: StatusSolicitacao[] = [
  "emergencia_registrada", "ciencia_confirmada", "equipe_acionada",
];

export async function popularSolicitacoes(specs: SeedSpec[] = [
  { tipo: "acessibilidade", quantidade: 20 },
  { tipo: "transporte", quantidade: 10 },
  { tipo: "emergencia", quantidade: 3 },
  { tipo: "crianca_perdida", quantidade: 3 },
]) {
  const random = rand(42);
  const locais = LOCAIS;
  let criadas = 0;
  for (const spec of specs) {
    for (let i = 0; i < spec.quantidade; i++) {
      const origem = pick(locais, Math.floor(random() * locais.length));
      const destino = pick(locais, Math.floor(random() * locais.length));
      const nome = pick(NOMES, criadas);
      let status: StatusSolicitacao;
      let obs: string;
      let necessidades: string[] = [];
      let prioridade: Prioridade = "normal";
      let numeroPessoas: number | null = null;

      if (spec.tipo === "acessibilidade") {
        status = pick(STATUSES_COMUNS, i);
        obs = pick(OBS_ACESSIBILIDADE, i);
        necessidades = pick(NECESSIDADES_ACESS, i);
        prioridade = "alta";
      } else if (spec.tipo === "transporte") {
        status = pick(STATUSES_TRANSPORTE, i);
        obs = pick(OBS_TRANSPORTE, i);
        prioridade = "alta";
        numeroPessoas = 1 + (i % 3);
      } else if (spec.tipo === "emergencia") {
        status = pick(STATUSES_EMERG, i);
        obs = pick(OBS_EMERGENCIA, i);
        prioridade = "critica";
      } else {
        status = pick(STATUSES_COMUNS, i);
        obs = pick(OBS_CRIANCA, i);
        prioridade = "critica";
      }

      try {
        const sol = await solicitacoesStore.create({
          tipo: spec.tipo,
          prioridade,
          nomeUsuario: nome,
          contato: `(21) 9${String(80000000 + criadas).slice(0, 8)}`,
          origemLocalId: origem.id,
          origemDescricao: origem.nome,
          destinoLocalId: spec.tipo === "transporte" ? destino.id : undefined,
          destinoDescricao: spec.tipo === "transporte" ? destino.nome : undefined,
          necessidades,
          observacoes: obs,
          numeroPessoas,
          observacaoInterna: `${SEED_TAG} dado de demonstração`,
          veiculo: spec.tipo === "transporte" ? pick(VEICULOS, i) : null,
          responsavel: null,
        });
        if (status !== sol.status) {
          await solicitacoesStore.updateStatus(sol.protocolo, status, {
            nome: pick(MONITORES_ACESSIBILIDADE, i),
            perfil: spec.tipo === "acessibilidade" ? "acessibilidade" : "coordenacao",
          });
        }
        criadas++;
      } catch (e) {
        console.error("[seed] falha ao criar solicitação", e);
      }
    }
  }
  return criadas;
}

export async function limparSolicitacoesSeed() {
  const { data, error } = await supabase
    .from("solicitacoes")
    .delete()
    .like("observacao_interna", `${SEED_TAG}%`)
    .select("protocolo");
  if (error) throw error;
  await solicitacoesStore.refresh();
  return data?.length ?? 0;
}

// ============= Avulsos (botões individuais) =============

export async function criarSolicitacaoAvulsa(tipo: TipoAjuda) {
  const random = rand(Date.now());
  const origem = pick(LOCAIS, Math.floor(random() * LOCAIS.length));
  const destino = pick(LOCAIS, Math.floor(random() * LOCAIS.length));
  const nome = pick(NOMES, Math.floor(random() * NOMES.length));

  if (tipo === "acessibilidade") {
    return solicitacoesStore.create({
      tipo,
      prioridade: "alta",
      nomeUsuario: nome,
      origemLocalId: origem.id,
      origemDescricao: origem.nome,
      necessidades: pick(NECESSIDADES_ACESS, Math.floor(random() * NECESSIDADES_ACESS.length)),
      observacoes: pick(OBS_ACESSIBILIDADE, Math.floor(random() * OBS_ACESSIBILIDADE.length)),
      observacaoInterna: `${SEED_TAG} avulso`,
    });
  }
  if (tipo === "transporte") {
    return solicitacoesStore.create({
      tipo,
      prioridade: "alta",
      statusInicial: "aguardando_coordenacao",
      nomeUsuario: nome,
      origemLocalId: origem.id,
      origemDescricao: origem.nome,
      destinoLocalId: destino.id,
      destinoDescricao: destino.nome,
      numeroPessoas: 1,
      observacoes: pick(OBS_TRANSPORTE, Math.floor(random() * OBS_TRANSPORTE.length)),
      observacaoInterna: `${SEED_TAG} avulso`,
    });
  }
  if (tipo === "crianca_perdida") {
    return solicitacoesStore.create({
      tipo,
      prioridade: "critica",
      nomeUsuario: nome,
      origemLocalId: origem.id,
      origemDescricao: origem.nome,
      observacoes: pick(OBS_CRIANCA, Math.floor(random() * OBS_CRIANCA.length)),
      observacaoInterna: `${SEED_TAG} avulso`,
    });
  }
  // emergencia
  return solicitacoesStore.create({
    tipo,
    prioridade: "critica",
    statusInicial: "emergencia_registrada",
    nomeUsuario: nome,
    origemLocalId: origem.id,
    origemDescricao: origem.nome,
    observacoes: pick(OBS_EMERGENCIA, Math.floor(random() * OBS_EMERGENCIA.length)),
    observacaoInterna: `${SEED_TAG} avulso`,
  });
}

export function listarMonitoresSeed(): MonitorCadastrado[] {
  const seedNomes = new Set<string>([...MONITORES_ACESSIBILIDADE, ...COORDENADORES]);
  return monitoresStore.list().filter((m) => seedNomes.has(m.nome));
}
