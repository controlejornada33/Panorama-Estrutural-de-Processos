"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRealtime } from "@/hooks/use-realtime";
import { useToast } from "@/components/ui/toast";
import {
  panoramaPermissions,
  type PanoramaPermissions,
} from "@/lib/permissions";
import { DEFAULT_CATALOG } from "./catalog";
import type {
  Action,
  ActionInput,
  Area,
  AreaInput,
  OperationalStatus,
  PanoramaData,
  PanoramaMeta,
  Process,
  ProcessInput,
  SupportDimension,
} from "./types";
import { dimensionInfo, statusInfo } from "./lookup";
import { formatDate } from "./format";
import { applySteps } from "./steps";
import { ApiError, apiFetch, apiSave } from "@/lib/api";

const QUERY_KEY = ["panorama-data"] as const;
const META_QUERY_KEY = ["panorama-meta"] as const;
/** Dados da aba Pessoas (`useHeadcount`). */
export const HEADCOUNT_QUERY_KEY = ["panorama-headcount"] as const;

/** Estado inicial vazio: não existe mais seed nem importação de localStorage. */
const EMPTY_DATA: PanoramaData = {
  areas: [],
  processes: [],
  actions: [],
  updatedAt: new Date(0).toISOString(),
};

/**
 * Rede de segurança se o tempo real (SSE) cair; só com a tela visível. Longo de
 * propósito: cada consulta custa tráfego e tempo de servidor.
 */
export const FALLBACK_REFETCH_MS = 5 * 60_000;

/** O que dá para editar dentro do recorte do usuário (null = tudo). */
type EditableScope = { areaIds: string[] | null; processIds: string[] | null };

type ServerState = {
  data: PanoramaData | null;
  updatedAt: string | null;
  editable?: EditableScope;
  /** Perfil atual lido do banco pelo servidor. */
  role?: string;
};

/**
 * Gravações do documento, uma por vez e na ordem em que foram feitas. Fica fora do
 * componente para valer também se a tela for trocada durante o envio.
 */
const saves = {
  queue: Promise.resolve() as Promise<void>,
  pending: 0,
  /** Total de alterações já feitas nesta página. */
  count: 0,
  /** Versão → versão que a nossa própria gravação criou a partir dela. */
  successors: new Map<string, string>(),
};

/** Versão atual equivalente à que a alteração usou, após as nossas gravações na fila. */
function latestOwnVersion(version: string | undefined) {
  let latest = version;
  while (latest !== undefined && saves.successors.has(latest)) {
    latest = saves.successors.get(latest);
  }
  return latest;
}

/**
 * Busca o documento sem atropelar o que ainda está sendo salvo: espera a fila e, se
 * houve alteração durante a busca, busca de novo.
 */
async function fetchSettledPanorama(): Promise<ServerState> {
  for (;;) {
    while (saves.pending > 0) await saves.queue;
    const count = saves.count;
    const state = await fetchPanorama();
    if (count === saves.count) return state;
  }
}

async function fetchPanorama(): Promise<ServerState> {
  const response = await apiFetch("/api/panorama", { cache: "no-store" });
  if (!response.ok) {
    throw new ApiError("Não foi possível carregar os dados do servidor.", response.status);
  }
  return (await response.json()) as ServerState;
}

async function fetchPanoramaMeta(): Promise<PanoramaMeta> {
  const response = await apiFetch("/api/panorama/meta", { cache: "no-store" });
  if (!response.ok) {
    throw new ApiError("Não foi possível carregar o catálogo do servidor.", response.status);
  }
  return (await response.json()) as PanoramaMeta;
}

function nowIso() {
  return new Date().toISOString();
}

export function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

/** Limpa os textos e, com etapas, recalcula % e status. */
function cleanActionInput(input: ActionInput): ActionInput {
  return applySteps({
    ...input,
    problem: input.problem.trim(),
    action: input.action.trim(),
    responsible: input.responsible.trim(),
    notes: input.notes.trim(),
    steps: input.steps.map((step) => ({
      ...step,
      title: step.title.trim(),
      responsible: step.responsible.trim(),
      notes: step.notes.trim(),
    })),
  });
}

function nextActionId(actions: Action[]) {
  const max = actions.reduce((current, action) => {
    const match = /^A-(\d+)$/.exec(action.id);
    if (!match) return current;
    return Math.max(current, Number(match[1]));
  }, 0);

  return `A-${String(max + 1).padStart(3, "0")}`;
}

function escapeCsv(value: string | number) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = `\uFEFF${rows
    .map((row) => row.map(escapeCsv).join(";"))
    .join("\r\n")}`;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function stamp() {
  return new Date().toISOString().slice(0, 10);
}

type PanoramaContextValue = {
  areas: Area[];
  processes: Process[];
  actions: Action[];
  statuses: OperationalStatus[];
  dimensionsCatalog: SupportDimension[];
  updatedAt: string;
  hydrated: boolean;
  /** O que o perfil logado pode fazer (RBAC do Better Auth). O servidor revalida. */
  permissions: PanoramaPermissions;
  /** Processo liberado no cadastro do usuário com nível "Editar" (sempre true para escopo total). */
  canEditProcess: (processId: string) => boolean;
  /** Área onde o usuário pode criar processos (nível "Editar"). */
  canEditArea: (areaId: string) => boolean;
  addArea: (input: AreaInput) => Area;
  updateArea: (id: string, input: AreaInput) => void;
  removeArea: (id: string) => { ok: boolean; reason?: string };
  moveArea: (id: string, direction: -1 | 1) => void;
  reorderAreas: (fromIndex: number, toIndex: number) => void;
  addProcess: (input: ProcessInput) => Process;
  updateProcess: (id: string, input: ProcessInput) => void;
  removeProcess: (id: string) => void;
  setProcessStatus: (id: string, status: string) => void;
  toggleDimension: (id: string, dimension: string) => void;
  addAction: (input: ActionInput) => Action;
  updateAction: (id: string, input: ActionInput) => void;
  removeAction: (id: string) => void;
  removeActions: (ids: string[]) => void;
  resetAll: () => void;
  saveCatalog: (catalog: PanoramaMeta) => Promise<boolean>;
  exportProcessesCsv: () => void;
  exportActionsCsv: (items?: Action[]) => void;
  exportAreasCsv: () => void;
};

const PanoramaContext = createContext<PanoramaContextValue | null>(null);

export function PanoramaProvider({
  children,
  role,
}: {
  children: ReactNode;
  role?: string | null;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: serverState, isSuccess } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: fetchSettledPanorama,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: FALLBACK_REFETCH_MS,
  });
  const { data: metaState } = useQuery({
    queryKey: META_QUERY_KEY,
    queryFn: fetchPanoramaMeta,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: FALLBACK_REFETCH_MS,
  });

  // Tempo real: quando outra pessoa salva Panorama/catálogo, invalida e busca novo estado.
  useRealtime((event) => {
    if (event.topic === "panorama") {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    }
    if (event.topic === "panorama-meta") {
      void queryClient.invalidateQueries({ queryKey: META_QUERY_KEY });
    }
    if (event.topic === "headcount") {
      void queryClient.invalidateQueries({ queryKey: HEADCOUNT_QUERY_KEY });
    }
  }, () => {
    // Reconectou: busca o que mudou enquanto o tempo real esteve fora.
    for (const queryKey of [QUERY_KEY, META_QUERY_KEY, HEADCOUNT_QUERY_KEY]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  });

  const data = serverState?.data ?? EMPTY_DATA;
  // Perfil vindo do servidor (banco, atualizado a cada busca): se o admin muda o
  // perfil com a tela aberta, as permissões da tela acompanham em segundos.
  // O `role` da sessão só vale até a primeira resposta chegar.
  const effectiveRole = serverState?.role ?? role;
  const permissions = useMemo(
    () => panoramaPermissions(effectiveRole),
    [effectiveRole],
  );
  const editable = serverState?.editable;
  const editableSets = useMemo(
    () => ({
      areas: editable?.areaIds ? new Set(editable.areaIds) : null,
      processes: editable?.processIds ? new Set(editable.processIds) : null,
    }),
    [editable],
  );
  const canEditProcess = useCallback(
    (processId: string) =>
      !editableSets.processes || editableSets.processes.has(processId),
    [editableSets],
  );
  const canEditArea = useCallback(
    (areaId: string) => !editableSets.areas || editableSets.areas.has(areaId),
    [editableSets],
  );
  const statuses =
    metaState?.statuses?.length ? metaState.statuses : DEFAULT_CATALOG.statuses;
  const dimensionsCatalog = metaState?.dimensions?.length
    ? metaState.dimensions
    : DEFAULT_CATALOG.dimensions;

  /** Envia o documento, informando a versão (`base`) em que a alteração se baseou. */
  const persist = useCallback(
    (next: PanoramaData, base: string | undefined) => {
      saves.count += 1;
      saves.pending += 1;

      const save = async () => {
        const baseUpdatedAt = latestOwnVersion(base);
        const response = await apiSave("/api/panorama", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...next, baseUpdatedAt }),
        });
        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as {
            error?: string;
            state?: ServerState;
          } | null;
          // Versão antiga: mostra o estado atual, que vem na própria recusa.
          if (body?.state && saves.pending === 1) {
            queryClient.setQueryData<ServerState>(QUERY_KEY, body.state);
          }
          throw new Error(body?.error ?? "Não foi possível salvar os dados.");
        }
        const { savedVersion, ...saved } = (await response.json()) as ServerState & {
          savedVersion: string;
        };
        if (baseUpdatedAt && baseUpdatedAt !== savedVersion) {
          saves.successors.set(baseUpdatedAt, savedVersion);
        }
        queryClient.setQueryData<ServerState>(QUERY_KEY, (current) =>
          // Há alterações mais novas na fila: mantém o que está na tela.
          saves.pending > 1 && current
            ? { ...saved, data: current.data, updatedAt: savedVersion }
            : saved,
        );
      };

      saves.queue = saves.queue
        .then(save)
        .catch((error: unknown) => {
          // Volta ao estado do servidor se alguma escrita falhar.
          void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
          toast({
            title: "Alteração não salva",
            description:
              error instanceof Error ? error.message : "Tente novamente.",
            type: "error",
          });
        })
        .finally(() => {
          saves.pending -= 1;
          if (saves.pending === 0) saves.successors.clear();
        });
    },
    [queryClient, toast],
  );

  const mutate = useCallback(
    (updater: (previous: PanoramaData) => PanoramaData) => {
      // Dados e versão saem juntos do cache (o render pode estar um passo atrás).
      const current = queryClient.getQueryData<ServerState>(QUERY_KEY);
      const next = { ...updater(current?.data ?? EMPTY_DATA), updatedAt: nowIso() };
      queryClient.setQueryData<ServerState>(QUERY_KEY, {
        ...current,
        data: next,
        updatedAt: current?.updatedAt ?? null,
      });
      persist(next, current?.updatedAt ?? undefined);
    },
    [queryClient, persist],
  );

  const addArea = useCallback(
    (input: AreaInput) => {
      const area: Area = {
        id: uid("area"),
        name: input.name.trim(),
        color: input.color,
      };
      mutate((previous) => ({
        ...previous,
        areas: [...previous.areas, area],
      }));
      return area;
    },
    [mutate],
  );

  const updateArea = useCallback(
    (id: string, input: AreaInput) => {
      mutate((previous) => ({
        ...previous,
        areas: previous.areas.map((area) =>
          area.id === id
            ? { ...area, name: input.name.trim(), color: input.color }
            : area,
        ),
      }));
    },
    [mutate],
  );

  const removeArea = useCallback(
    (id: string) => {
      const linked = data.processes.filter(
        (process) => process.areaId === id,
      ).length;

      if (linked > 0) {
        return {
          ok: false,
          reason: `Esta área tem ${linked} ${
            linked === 1 ? "processo vinculado" : "processos vinculados"
          }. Mova os processos para outra área antes de excluir.`,
        };
      }

      mutate((previous) => ({
        ...previous,
        areas: previous.areas.filter((area) => area.id !== id),
      }));
      return { ok: true };
    },
    [data.processes, mutate],
  );

  const moveArea = useCallback(
    (id: string, direction: -1 | 1) => {
      mutate((previous) => {
        const index = previous.areas.findIndex((area) => area.id === id);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= previous.areas.length) {
          return previous;
        }
        const areas = [...previous.areas];
        [areas[index], areas[target]] = [areas[target], areas[index]];
        return { ...previous, areas };
      });
    },
    [mutate],
  );

  const reorderAreas = useCallback(
    (fromIndex: number, toIndex: number) => {
      mutate((previous) => {
        if (
          fromIndex === toIndex ||
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= previous.areas.length ||
          toIndex >= previous.areas.length
        ) {
          return previous;
        }
        const areas = [...previous.areas];
        const [moved] = areas.splice(fromIndex, 1);
        areas.splice(toIndex, 0, moved);
        return { ...previous, areas };
      });
    },
    [mutate],
  );

  const addProcess = useCallback(
    (input: ProcessInput) => {
      const process: Process = {
        id: uid("process"),
        ...input,
        name: input.name.trim(),
        manager: input.manager.trim(),
        scope: input.scope.trim(),
        updatedAt: nowIso(),
      };
      mutate((previous) => ({
        ...previous,
        processes: [...previous.processes, process],
      }));
      return process;
    },
    [mutate],
  );

  const updateProcess = useCallback(
    (id: string, input: ProcessInput) => {
      mutate((previous) => ({
        ...previous,
        processes: previous.processes.map((process) =>
          process.id === id
            ? {
                ...process,
                ...input,
                name: input.name.trim(),
                manager: input.manager.trim(),
                scope: input.scope.trim(),
                updatedAt: nowIso(),
              }
            : process,
        ),
        // As ações guardam a área própria: ao mover o processo de área, elas
        // acompanham, senão Panorama e Plano de Ação passam a divergir.
        actions: previous.actions.map((action) =>
          action.processId === id && action.areaId !== input.areaId
            ? { ...action, areaId: input.areaId }
            : action,
        ),
      }));
    },
    [mutate],
  );

  const removeProcess = useCallback(
    (id: string) => {
      mutate((previous) => ({
        ...previous,
        processes: previous.processes.filter((process) => process.id !== id),
        actions: previous.actions.filter((action) => action.processId !== id),
      }));
    },
    [mutate],
  );

  const setProcessStatus = useCallback(
    (id: string, status: string) => {
      mutate((previous) => ({
        ...previous,
        processes: previous.processes.map((process) =>
          process.id === id
            ? { ...process, status, updatedAt: nowIso() }
            : process,
        ),
      }));
    },
    [mutate],
  );

  const toggleDimension = useCallback(
    (id: string, dimension: string) => {
      mutate((previous) => ({
        ...previous,
        processes: previous.processes.map((process) => {
          if (process.id !== id) return process;
          const hasDimension = process.dimensions.includes(dimension);
          return {
            ...process,
            dimensions: hasDimension
              ? process.dimensions.filter((item) => item !== dimension)
              : [...process.dimensions, dimension],
            updatedAt: nowIso(),
          };
        }),
      }));
    },
    [mutate],
  );

  const addAction = useCallback(
    (input: ActionInput) => {
      const action: Action = {
        id: nextActionId(
          queryClient.getQueryData<ServerState>(QUERY_KEY)?.data?.actions ?? [],
        ),
        ...cleanActionInput(input),
        createdAt: nowIso(),
      };
      mutate((previous) => ({
        ...previous,
        actions: [...previous.actions, action],
      }));
      return action;
    },
    [mutate, queryClient],
  );

  const updateAction = useCallback(
    (id: string, input: ActionInput) => {
      mutate((previous) => ({
        ...previous,
        actions: previous.actions.map((action) =>
          action.id === id
            ? { ...action, ...cleanActionInput(input) }
            : action,
        ),
      }));
    },
    [mutate],
  );

  const removeActions = useCallback(
    (ids: string[]) => {
      const toRemove = new Set(ids);
      mutate((previous) => ({
        ...previous,
        actions: previous.actions.filter((action) => !toRemove.has(action.id)),
      }));
    },
    [mutate],
  );

  const removeAction = useCallback(
    (id: string) => removeActions([id]),
    [removeActions],
  );

  const resetAll = useCallback(() => {
    mutate(() => EMPTY_DATA);
  }, [mutate]);

  const saveCatalog = useCallback(
    async (catalog: PanoramaMeta) => {
      try {
        const response = await apiFetch("/api/panorama/meta", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(catalog),
        });
        if (!response.ok) return false;
        const saved = (await response.json()) as PanoramaMeta;
        queryClient.setQueryData(META_QUERY_KEY, saved);
        return true;
      } catch {
        return false;
      }
    },
    [queryClient],
  );

  const exportProcessesCsv = useCallback(() => {
    const areaById = new Map(data.areas.map((area) => [area.id, area.name]));
    const rows: (string | number)[][] = [
      [
        "Área",
        "Processo",
        "Status",
        "Dimensões",
        "Gestor",
        "Escopo",
        "Atualizado em",
      ],
      ...data.processes.map((process) => [
        areaById.get(process.areaId) ?? "—",
        process.name,
        statusInfo(process.status, statuses).label,
        process.dimensions
          .map(
            (dimension) => dimensionInfo(dimension, dimensionsCatalog).shortLabel,
          )
          .join(" · "),
        process.manager,
        process.scope,
        process.updatedAt,
      ]),
    ];
    downloadCsv(`panorama-processos-${stamp()}.csv`, rows);
  }, [data.areas, data.processes, dimensionsCatalog, statuses]);

  const exportActionsCsv = useCallback((items?: Action[]) => {
    const areaById = new Map(data.areas.map((area) => [area.id, area.name]));
    const processById = new Map(
      data.processes.map((process) => [process.id, process.name]),
    );
    const rows: (string | number)[][] = [
      [
        "ID",
        "Área",
        "Processo",
        "Problema / oportunidade",
        "Ação proposta",
        "Responsável",
        "Prioridade",
        "Status",
        "Início",
        "Prazo",
        "% concluído",
        "Etapas",
        "Observações",
      ],
      ...(items ?? data.actions).map((action) => [
        action.id,
        areaById.get(action.areaId) ?? "—",
        processById.get(action.processId) ?? "—",
        action.problem,
        action.action,
        action.responsible,
        action.priority,
        action.status,
        action.startDate,
        action.dueDate,
        `${action.progress}%`,
        action.steps
          .map(
            (step) =>
              `${step.done ? "[x]" : "[ ]"} ${step.title} (${formatDate(step.dueDate)})${step.notes ? ` - ${step.notes}` : ""}`,
          )
          .join(" | "),
        action.notes,
      ]),
    ];
    downloadCsv(`panorama-plano-de-acao-${stamp()}.csv`, rows);
  }, [data.actions, data.areas, data.processes]);

  const exportAreasCsv = useCallback(() => {
    const rows: (string | number)[][] = [
      ["Ordem", "Área", "Cor", "Processos"],
      ...data.areas.map((area, index) => [
        index + 1,
        area.name,
        area.color,
        data.processes.filter((process) => process.areaId === area.id).length,
      ]),
    ];
    downloadCsv(`panorama-areas-${stamp()}.csv`, rows);
  }, [data.areas, data.processes]);

  const value = useMemo<PanoramaContextValue>(
    () => ({
      areas: data.areas,
      processes: data.processes,
      actions: data.actions,
      statuses,
      dimensionsCatalog,
      updatedAt: data.updatedAt,
      hydrated: isSuccess,
      permissions,
      canEditProcess,
      canEditArea,
      addArea,
      updateArea,
      removeArea,
      moveArea,
      reorderAreas,
      addProcess,
      updateProcess,
      removeProcess,
      setProcessStatus,
      toggleDimension,
      addAction,
      updateAction,
      removeAction,
      removeActions,
      resetAll,
      saveCatalog,
      exportProcessesCsv,
      exportActionsCsv,
      exportAreasCsv,
    }),
    [
      addAction,
      addArea,
      addProcess,
      canEditArea,
      canEditProcess,
      data,
      dimensionsCatalog,
      exportActionsCsv,
      exportAreasCsv,
      exportProcessesCsv,
      isSuccess,
      moveArea,
      permissions,
      removeAction,
      removeActions,
      removeArea,
      removeProcess,
      reorderAreas,
      resetAll,
      saveCatalog,
      setProcessStatus,
      statuses,
      toggleDimension,
      updateAction,
      updateArea,
      updateProcess,
    ],
  );

  return (
    <PanoramaContext.Provider value={value}>
      {children}
    </PanoramaContext.Provider>
  );
}

export function usePanorama() {
  const context = useContext(PanoramaContext);
  if (!context) {
    throw new Error("usePanorama deve ser usado dentro de PanoramaProvider");
  }
  return context;
}
