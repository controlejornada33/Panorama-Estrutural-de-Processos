"use client";

import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import type { HistoryEntity, HistoryEntry, HistoryKind } from "@/lib/panorama/history";
import type { Action } from "@/lib/panorama/types";

/** Prefixo de todas as consultas de histórico (para invalidar depois de salvar). */
export const HISTORY_QUERY_KEY = ["panorama-history"] as const;

async function getJson<T>(path: string): Promise<T> {
  const response = await apiFetch(path, { cache: "no-store" });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(body?.error ?? "Não foi possível carregar o histórico.", response.status);
  }
  return (await response.json()) as T;
}

/** Versões de uma ação (mais recente primeiro). */
export function useActionHistory(id: string | null, enabled = true) {
  return useQuery({
    queryKey: [...HISTORY_QUERY_KEY, "action", id],
    queryFn: () =>
      getJson<{ entries: HistoryEntry<Action>[] }>(
        `/api/panorama/history?entity=action&id=${encodeURIComponent(id ?? "")}`,
      ).then((body) => body.entries),
    enabled: Boolean(id) && enabled,
    retry: false,
  });
}

/** Ações excluídas que ainda podem ser restauradas. */
export function useDeletedActions(enabled = true) {
  return useQuery({
    queryKey: [...HISTORY_QUERY_KEY, "action", "deleted"],
    queryFn: () =>
      getJson<{ entries: HistoryEntry<Action>[] }>(
        "/api/panorama/history?entity=action&deleted=1",
      ).then((body) => body.entries),
    enabled,
    retry: false,
  });
}

export type AdminHistoryFilters = {
  entity?: HistoryEntity;
  kind?: HistoryKind;
  q?: string;
};

/** Histórico completo (admin), paginado em rolagem infinita. */
export function useAdminHistory(filters: AdminHistoryFilters) {
  return useInfiniteQuery({
    queryKey: [...HISTORY_QUERY_KEY, "admin", filters],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams();
      if (filters.entity) params.set("entity", filters.entity);
      if (filters.kind) params.set("kind", filters.kind);
      if (filters.q?.trim()) params.set("q", filters.q.trim());
      if (pageParam) params.set("cursor", pageParam);
      return getJson<{
        entries: HistoryEntry[];
        nextCursor: string | null;
        retentionDays: number;
      }>(`/api/admin/history?${params}`);
    },
    getNextPageParam: (last) => last.nextCursor,
    retry: false,
  });
}

/** Recarrega as listas de histórico (depois de uma gravação ou restauração). */
export function useRefreshHistory() {
  const queryClient = useQueryClient();
  return useCallback(
    () => queryClient.invalidateQueries({ queryKey: HISTORY_QUERY_KEY }),
    [queryClient],
  );
}
