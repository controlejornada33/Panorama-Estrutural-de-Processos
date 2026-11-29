import type {
  ActionInput,
  Area,
  PanoramaData,
  Process,
  ProcessStatus,
} from "./types";

export const SEED_UPDATED_AT = "2026-11-26T10:24:00-03:00";

export const AREA_COLOR_PALETTE = [
  "#15803D",
  "#0F766E",
  "#0369A1",
  "#1D4ED8",
  "#6D28D9",
  "#7E22CE",
  "#A21CAF",
  "#BE185D",
  "#B91C1C",
  "#C2410C",
  "#B45309",
  "#A16207",
  "#FBBF24",
  "#475569",
  "#0F172A",
];

const SEED_AREAS: Area[] = [
  { id: "comercial", name: "Comercial", color: "#15803D" },
  { id: "operacao", name: "Operação", color: "#C2410C" },
  { id: "trafego", name: "Tráfego", color: "#FBBF24" },
  { id: "administracao", name: "Administração", color: "#0369A1" },
];

type SeedProcess = {
  id: string;
  name: string;
  areaId: string;
  status: ProcessStatus;
  dimensions: Process["dimensions"];
  icon: string;
};

const SEED_PROCESSES: SeedProcess[] = [
  {
    id: "p01",
    name: "Comercial",
    areaId: "comercial",
    status: "estruturando",
    dimensions: ["pr"],
    icon: "store",
  },
  {
    id: "p02",
    name: "Carga / Cliente",
    areaId: "comercial",
    status: "alerta",
    dimensions: ["pr"],
    icon: "package",
  },
  {
    id: "p03",
    name: "Tabela",
    areaId: "comercial",
    status: "alerta",
    dimensions: ["pr"],
    icon: "table",
  },
  {
    id: "p04",
    name: "Programador Veículo",
    areaId: "operacao",
    status: "estruturando",
    dimensions: ["pe", "pr"],
    icon: "truck",
  },
  {
    id: "p05",
    name: "Programador Carga",
    areaId: "operacao",
    status: "estruturando",
    dimensions: ["pe", "pr"],
    icon: "monitor",
  },
  {
    id: "p06",
    name: "Expedição",
    areaId: "operacao",
    status: "estruturando",
    dimensions: ["pe", "pr"],
    icon: "package-check",
  },
  {
    id: "p07",
    name: "Ocorrências",
    areaId: "operacao",
    status: "alerta",
    dimensions: ["pr"],
    icon: "triangle-alert",
  },
  {
    id: "p08",
    name: "Motoristas",
    areaId: "trafego",
    status: "funcionando",
    dimensions: [],
    icon: "users",
  },
  {
    id: "p09",
    name: "Frota",
    areaId: "trafego",
    status: "funcionando",
    dimensions: [],
    icon: "car-front",
  },
  {
    id: "p10",
    name: "Jornada",
    areaId: "trafego",
    status: "alerta",
    dimensions: ["pr"],
    icon: "clock",
  },
  {
    id: "p11",
    name: "Validação",
    areaId: "trafego",
    status: "estruturando",
    dimensions: ["pr"],
    icon: "clipboard-check",
  },
  {
    id: "p12",
    name: "Utilização / Ociosidade",
    areaId: "trafego",
    status: "alerta",
    dimensions: ["pe", "pr"],
    icon: "gauge",
  },
  {
    id: "p13",
    name: "Desl. Vazio",
    areaId: "trafego",
    status: "critico",
    dimensions: ["pe", "pr"],
    icon: "truck",
  },
  {
    id: "p14",
    name: "Abastecimento",
    areaId: "administracao",
    status: "funcionando",
    dimensions: [],
    icon: "fuel",
  },
  {
    id: "p15",
    name: "Sinistro",
    areaId: "administracao",
    status: "funcionando",
    dimensions: [],
    icon: "file-warning",
  },
  {
    id: "p16",
    name: "Despachante",
    areaId: "administracao",
    status: "funcionando",
    dimensions: [],
    icon: "file-text",
  },
  {
    id: "p17",
    name: "GoBrax",
    areaId: "administracao",
    status: "funcionando",
    dimensions: [],
    icon: "monitor",
  },
  {
    id: "p18",
    name: "Financeiro",
    areaId: "administracao",
    status: "critico",
    dimensions: ["pe", "pr", "t"],
    icon: "wallet",
  },
  {
    id: "p19",
    name: "GR",
    areaId: "administracao",
    status: "critico",
    dimensions: ["pe", "pr", "t"],
    icon: "shield-check",
  },
];

const SEED_MANAGERS: Record<string, string> = {
  comercial: "Juliana Prado",
  operacao: "Rafael Lima",
  trafego: "Marcos Oliveira",
  administracao: "Ana Beatriz",
};

const SEED_SCOPES: Record<string, string> = {
  p13: "Deslocamentos vazios entre filiais, acionamento de veículos e negociação de cargas de retorno.",
  p18: "Contas a pagar e receber, conciliação bancária, fechamento mensal e repasses.",
  p19: "Matriz de riscos operacionais, apólices, sinistros e planos de mitigação.",
};

export function createSeedData(): PanoramaData {
  const processes: Process[] = SEED_PROCESSES.map((process) => ({
    ...process,
    manager: SEED_MANAGERS[process.areaId] ?? "",
    scope: SEED_SCOPES[process.id] ?? "",
    updatedAt: SEED_UPDATED_AT,
  }));

  return {
    areas: SEED_AREAS.map((area) => ({ ...area })),
    processes,
    actions: [],
    updatedAt: SEED_UPDATED_AT,
  };
}

function isoDate(daysFromNow: number) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  return date.toISOString().slice(0, 10);
}

type Recommendation = {
  problem: string;
  action: string;
  responsible: string;
  priority: "alta" | "media" | "baixa";
  dueInDays: number;
};

const RECOMMENDATIONS: Record<string, Recommendation> = {
  "Desl. Vazio": {
    problem:
      "Deslocamentos vazios sem visibilidade e sem regra clara de acionamento.",
    action:
      "Implantar painel de deslocamento vazio com alerta por região e regra de acionamento de cargas de retorno.",
    responsible: "Marcos Oliveira",
    priority: "alta",
    dueInDays: 30,
  },
  Financeiro: {
    problem:
      "Fechamento financeiro manual, com conciliação e repasses sem rotina padronizada.",
    action:
      "Automatizar a conciliação bancária e criar checklist de fechamento com prazos e responsáveis.",
    responsible: "Ana Beatriz",
    priority: "alta",
    dueInDays: 45,
  },
  GR: {
    problem:
      "Gestão de riscos sem processo formal de análise, mitigação e revisão periódica.",
    action:
      "Formalizar a matriz de riscos com revisão mensal e plano de mitigação por criticidade.",
    responsible: "Carlos Menezes",
    priority: "alta",
    dueInDays: 60,
  },
  "Carga / Cliente": {
    problem:
      "Divergências recorrentes entre a carga contratada e a carga efetivamente executada.",
    action:
      "Criar conferência de carga na origem e indicador de divergência por cliente.",
    responsible: "Juliana Prado",
    priority: "media",
    dueInDays: 30,
  },
  Tabela: {
    problem:
      "Tabelas de preço desatualizadas e sem governança para alterações.",
    action:
      "Centralizar as tabelas com versionamento, aprovação e data de vigência.",
    responsible: "Rafael Lima",
    priority: "media",
    dueInDays: 45,
  },
  Ocorrências: {
    problem:
      "Ocorrências registradas sem prazo de tratativa e sem análise de causa raiz.",
    action:
      "Padronizar a tratativa de ocorrências com SLA, causa raiz e plano de prevenção.",
    responsible: "Fernanda Souza",
    priority: "media",
    dueInDays: 30,
  },
  Jornada: {
    problem:
      "Controle de jornada sem integração com escalas e sem alerta de horas extras.",
    action:
      "Integrar a jornada às escalas e criar alerta de desvio antes do fechamento.",
    responsible: "Paulo Ribeiro",
    priority: "alta",
    dueInDays: 45,
  },
  "Utilização / Ociosidade": {
    problem:
      "Ociosidade da frota sem indicador por veículo e por região.",
    action:
      "Criar indicador de ociosidade e rotina semanal de redistribuição de veículos.",
    responsible: "Marcos Oliveira",
    priority: "media",
    dueInDays: 60,
  },
};

/** Ações recomendadas para todos os processos Críticos e Em alerta. */
export function buildRecommendedActions(processes: Process[]): ActionInput[] {
  return processes
    .filter(
      (process) =>
        process.status === "critico" || process.status === "alerta",
    )
    .map((process) => {
      const recommendation = RECOMMENDATIONS[process.name] ?? {
        problem: `Processo ${process.name} fora do padrão esperado.`,
        action: `Estruturar plano de ação para ${process.name} com marcos e responsáveis.`,
        responsible: process.manager || "A definir",
        priority: process.status === "critico" ? "alta" : "media",
        dueInDays: 45,
      };

      return {
        processId: process.id,
        areaId: process.areaId,
        problem: recommendation.problem,
        action: recommendation.action,
        responsible: recommendation.responsible,
        priority: recommendation.priority,
        status:
          process.status === "critico"
            ? ("em-andamento" as const)
            : ("pendente" as const),
        startDate: isoDate(0),
        dueDate: isoDate(recommendation.dueInDays),
        progress: 0,
        notes: "",
      };
    });
}
