"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api";
import {
  applyHeadcountChange,
  type HeadcountChange,
  type HeadcountData,
  type WorkShiftInput,
} from "./headcount";
import { HEADCOUNT_QUERY_KEY } from "./store";

const EMPTY: HeadcountData = { shifts: [], targets: [], counts: [] };

async function send(path: string, method: string, body?: unknown) {
  const response = await apiFetch(path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(payload?.error ?? "Não foi possível salvar.");
  }
}

const shiftPath = (id: string) => `/api/demograma/escalas/${encodeURIComponent(id)}`;

/** Dados do Demograma. O tempo real é tratado no `PanoramaProvider`. */
export function useHeadcount() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({
    queryKey: HEADCOUNT_QUERY_KEY,
    queryFn: async () => {
      const response = await apiFetch("/api/demograma", { cache: "no-store" });
      if (!response.ok) throw new Error("Não foi possível carregar o demograma.");
      return (await response.json()) as HeadcountData;
    },
    staleTime: 0,
    // Rede de segurança se o SSE cair.
    refetchInterval: 60_000,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: HEADCOUNT_QUERY_KEY });

  const change = useMutation({
    mutationKey: HEADCOUNT_QUERY_KEY,
    // Mesmo escopo = uma por vez, na ordem em que foram digitadas.
    scope: { id: "headcount" },
    mutationFn: (input: HeadcountChange) => send("/api/demograma", "PUT", input),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: HEADCOUNT_QUERY_KEY });
      queryClient.setQueryData<HeadcountData>(
        HEADCOUNT_QUERY_KEY,
        (current) => current && applyHeadcountChange(current, input),
      );
    },
    onError: (error) =>
      toast({ title: "Alteração não salva", description: error.message, type: "error" }),
    onSettled: () => {
      // Só busca depois da última da fila, para não desfazer o que ainda será salvo.
      if (queryClient.isMutating({ mutationKey: HEADCOUNT_QUERY_KEY }) === 1) return refresh();
    },
  });

  return {
    data: query.data ?? EMPTY,
    loaded: query.data !== undefined,
    failed: query.isError && query.data === undefined,
    retry: () => void query.refetch(),
    saveChange: change.mutate,
    /** Cria (sem `id`) ou edita uma escala; lança erro com o motivo. */
    saveShift: async (input: WorkShiftInput, id?: string) => {
      await send(id ? shiftPath(id) : "/api/demograma/escalas", id ? "PUT" : "POST", input);
      await refresh();
    },
    removeShift: async (id: string) => {
      await send(shiftPath(id), "DELETE");
      await refresh();
    },
  };
}
