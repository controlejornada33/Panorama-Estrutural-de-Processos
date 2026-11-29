import type {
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

