export type ProcessStatus =
  | "critico"
  | "alerta"
  | "estruturando"
  | "funcionando";

export type Dimension = "pe" | "pr" | "t";

export type ActionPriority = "alta" | "media" | "baixa";

export type ActionStatus =
  | "pendente"
  | "em-andamento"
  | "concluida"
  | "atrasada";

export type Area = {
  id: string;
  name: string;
  color: string;
};

export type Process = {
  id: string;
  name: string;
  areaId: string;
  status: ProcessStatus;
  dimensions: Dimension[];
  icon: string;
  manager: string;
  scope: string;
  updatedAt: string;
};

export type Action = {
  id: string;
  processId: string;
  areaId: string;
  problem: string;
  action: string;
  responsible: string;
  priority: ActionPriority;
  status: ActionStatus;
  startDate: string;
  dueDate: string;
  progress: number;
  notes: string;
  createdAt: string;
};

export type PanoramaData = {
  areas: Area[];
  processes: Process[];
  actions: Action[];
  updatedAt: string;
};

export type ProcessInput = {
  name: string;
  areaId: string;
  status: ProcessStatus;
  dimensions: Dimension[];
  icon: string;
  manager: string;
  scope: string;
};

export type AreaInput = {
  name: string;
  color: string;
};

export type ActionInput = {
  processId: string;
  areaId: string;
  problem: string;
  action: string;
  responsible: string;
  priority: ActionPriority;
  status: ActionStatus;
  startDate: string;
  dueDate: string;
  progress: number;
  notes: string;
};

export const PROCESS_STATUSES: ProcessStatus[] = [
  "critico",
  "alerta",
  "estruturando",
  "funcionando",
];

export const DIMENSIONS: Dimension[] = ["pe", "pr", "t"];

export const STATUS_META: Record<
  ProcessStatus,
  {
    label: string;
    shortLabel: string;
    hex: string;
    chipClass: string;
    solidClass: string;
    textClass: string;
    borderClass: string;
  }
> = {
  critico: {
    label: "Crítico",
    shortLabel: "Crítico",
    hex: "#dc2626",
    chipClass: "bg-red-100 text-red-700 ring-red-200",
    solidClass: "bg-red-600 text-white",
    textClass: "text-red-600",
    borderClass: "border-red-500",
  },
  alerta: {
    label: "Em alerta",
    shortLabel: "Em alerta",
    hex: "#f59e0b",
    chipClass: "bg-amber-100 text-amber-800 ring-amber-200",
    solidClass: "bg-amber-500 text-white",
    textClass: "text-amber-600",
    borderClass: "border-amber-500",
  },
  estruturando: {
    label: "Estruturando",
    shortLabel: "Estruturando",
    hex: "#0284c7",
    chipClass: "bg-sky-100 text-sky-800 ring-sky-200",
    solidClass: "bg-sky-600 text-white",
    textClass: "text-sky-600",
    borderClass: "border-sky-500",
  },
  funcionando: {
    label: "Funcionando",
    shortLabel: "Funcionando",
    hex: "#16a34a",
    chipClass: "bg-emerald-100 text-emerald-800 ring-emerald-200",
    solidClass: "bg-emerald-600 text-white",
    textClass: "text-emerald-600",
    borderClass: "border-emerald-500",
  },
};

export const DIMENSION_META: Record<
  Dimension,
  { label: string; shortLabel: string; description: string }
> = {
  pe: {
    label: "Pessoas",
    shortLabel: "Pe",
    description: "Envolvimento de pessoas, capacitação e rotina",
  },
  pr: {
    label: "Processo",
    shortLabel: "Pr",
    description: "Fluxo, regras e padronização do processo",
  },
  t: {
    label: "Tecnologia",
    shortLabel: "T",
    description: "Sistemas e automações envolvidos (ERP / GoBrax)",
  },
};

export const PRIORITY_META: Record<
  ActionPriority,
  { label: string; className: string }
> = {
  alta: {
    label: "Alta",
    className: "bg-red-100 text-red-700 ring-red-200",
  },
  media: {
    label: "Média",
    className: "bg-amber-100 text-amber-800 ring-amber-200",
  },
  baixa: {
    label: "Baixa",
    className: "bg-slate-100 text-slate-600 ring-slate-200",
  },
};

export const ACTION_STATUS_META: Record<
  ActionStatus,
  { label: string; className: string; barClass: string }
> = {
  pendente: {
    label: "Pendente",
    className: "bg-slate-100 text-slate-600 ring-slate-200",
    barClass: "bg-slate-400",
  },
  "em-andamento": {
    label: "Em andamento",
    className: "bg-sky-100 text-sky-800 ring-sky-200",
    barClass: "bg-sky-600",
  },
  concluida: {
    label: "Concluída",
    className: "bg-emerald-100 text-emerald-800 ring-emerald-200",
    barClass: "bg-emerald-600",
  },
  atrasada: {
    label: "Atrasada",
    className: "bg-red-100 text-red-700 ring-red-200",
    barClass: "bg-red-600",
  },
};

export const ACTION_STATUSES: ActionStatus[] = [
  "pendente",
  "em-andamento",
  "concluida",
  "atrasada",
];

export const ACTION_PRIORITIES: ActionPriority[] = ["alta", "media", "baixa"];
