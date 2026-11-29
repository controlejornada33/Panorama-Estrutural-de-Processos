"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createSeedData, buildRecommendedActions } from "./seed";
import type {
  Action,
  ActionInput,
  Area,
  AreaInput,
  Dimension,
  PanoramaData,
  Process,
  ProcessInput,
  ProcessStatus,
} from "./types";
import { DIMENSION_META, STATUS_META } from "./types";

const STORAGE_KEY = "panorama-estrutural:v1";

function nowIso() {
  return new Date().toISOString();
}

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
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
  updatedAt: string;
  hydrated: boolean;
  addArea: (input: AreaInput) => Area;
  updateArea: (id: string, input: AreaInput) => void;
  removeArea: (id: string) => { ok: boolean; reason?: string };
  moveArea: (id: string, direction: -1 | 1) => void;
  reorderAreas: (fromIndex: number, toIndex: number) => void;
  addProcess: (input: ProcessInput) => Process;
  updateProcess: (id: string, input: ProcessInput) => void;
  removeProcess: (id: string) => void;
  setProcessStatus: (id: string, status: ProcessStatus) => void;
  toggleDimension: (id: string, dimension: Dimension) => void;
  addAction: (input: ActionInput) => Action;
  updateAction: (id: string, input: ActionInput) => void;
  removeAction: (id: string) => void;
  loadRecommendedActions: () => number;
  resetAll: () => void;
  exportProcessesCsv: () => void;
  exportActionsCsv: () => void;
  exportAreasCsv: () => void;
};

const PanoramaContext = createContext<PanoramaContextValue | null>(null);

export function PanoramaProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<PanoramaData>(() => createSeedData());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PanoramaData;
        if (
          Array.isArray(parsed.areas) &&
          Array.isArray(parsed.processes) &&
          Array.isArray(parsed.actions)
        ) {
          setData(parsed);
        }
      }
    } catch {
      // Dados inválidos no armazenamento: segue com o seed.
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Armazenamento indisponível (modo privado etc.).
    }
  }, [data, hydrated]);

  const mutate = useCallback(
    (updater: (previous: PanoramaData) => PanoramaData) => {
      setData((previous) => ({
        ...updater(previous),
        updatedAt: nowIso(),
      }));
    },
    [],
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
    (id: string, status: ProcessStatus) => {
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
    (id: string, dimension: Dimension) => {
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
        id: nextActionId(data.actions),
        ...input,
        problem: input.problem.trim(),
        action: input.action.trim(),
        responsible: input.responsible.trim(),
        notes: input.notes.trim(),
        createdAt: nowIso(),
      };
      mutate((previous) => ({
        ...previous,
        actions: [...previous.actions, action],
      }));
      return action;
    },
    [data.actions, mutate],
  );

  const updateAction = useCallback(
    (id: string, input: ActionInput) => {
      mutate((previous) => ({
        ...previous,
        actions: previous.actions.map((action) =>
          action.id === id
            ? {
                ...action,
                ...input,
                problem: input.problem.trim(),
                action: input.action.trim(),
                responsible: input.responsible.trim(),
                notes: input.notes.trim(),
              }
            : action,
        ),
      }));
    },
    [mutate],
  );

  const removeAction = useCallback(
    (id: string) => {
      mutate((previous) => ({
        ...previous,
        actions: previous.actions.filter((action) => action.id !== id),
      }));
    },
    [mutate],
  );

  const loadRecommendedActions = useCallback(() => {
    const recommendations = buildRecommendedActions(data.processes).filter(
      (recommendation) =>
        !data.actions.some(
          (action) => action.processId === recommendation.processId,
        ),
    );

    if (recommendations.length === 0) return 0;

    mutate((previous) => {
      const actions = [...previous.actions];

      for (const recommendation of recommendations) {
        actions.push({
          id: nextActionId(actions),
          ...recommendation,
          createdAt: nowIso(),
        });
      }

      return { ...previous, actions };
    });

    return recommendations.length;
  }, [data.actions, data.processes, mutate]);

  const resetAll = useCallback(() => {
    setData(createSeedData());
  }, []);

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
        STATUS_META[process.status].label,
        process.dimensions
          .map((dimension) => DIMENSION_META[dimension].shortLabel)
          .join(" · "),
        process.manager,
        process.scope,
        process.updatedAt,
      ]),
    ];
    downloadCsv(`panorama-processos-${stamp()}.csv`, rows);
  }, [data.areas, data.processes]);

  const exportActionsCsv = useCallback(() => {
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
        "Observações",
      ],
      ...data.actions.map((action) => [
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
      updatedAt: data.updatedAt,
      hydrated,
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
      loadRecommendedActions,
      resetAll,
      exportProcessesCsv,
      exportActionsCsv,
      exportAreasCsv,
    }),
    [
      addAction,
      addArea,
      addProcess,
      data,
      exportActionsCsv,
      exportAreasCsv,
      exportProcessesCsv,
      hydrated,
      loadRecommendedActions,
      moveArea,
      removeAction,
      removeArea,
      removeProcess,
      reorderAreas,
      resetAll,
      setProcessStatus,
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
