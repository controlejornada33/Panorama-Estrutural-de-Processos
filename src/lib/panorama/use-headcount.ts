"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/toast";
import { ApiError, apiFetch, apiSave } from "@/lib/api";
import {
  applyHeadcountChange,
  type HeadcountChange,
  type HeadcountData,
  type WorkShiftInput,
} from "./headcount";
import { FALLBACK_REFETCH_MS, HEADCOUNT_QUERY_KEY } from "./store";

const EMPTY: HeadcountData = { shifts: [], targets: [], counts: [] };

async function send(path: string, method: string, body?: unknown) {
  const response = await apiSave(path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    // Termina de salvar mesmo se a página for fechada ou recarregada.
    keepalive: true,
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(payload?.error ?? "Não foi possível salvar.");
  }
}

/** Último envio de cada campo: o mesmo campo salva em ordem; os demais, em paralelo. */
const lastSave = new Map<string, Promise<void>>();

function sendChange(input: HeadcountChange): Promise<void> {
  const key = `${input.processId}|${"target" in input ? "" : input.shiftId}`;
  const request = () => send("/api/demograma", "PUT", input);
  const previous = lastSave.get(key);
  const current = previous ? previous.then(request, request) : request();
  lastSave.set(key, current);
  const clear = () => {
    if (lastSave.get(key) === current) lastSave.delete(key);
  };
  current.then(clear, clear);
  return current;
}

const shiftPath = (id: string) => `/api/demograma/escalas/${encodeURIComponent(id)}`;

/** Dados da aba Pessoas. O tempo real é tratado no `PanoramaProvider`. */
export function useHeadcount() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({
    queryKey: HEADCOUNT_QUERY_KEY,
    queryFn: async () => {
      const response = await apiFetch("/api/demograma", { cache: "no-store" });
      if (!response.ok) throw new ApiError("Não foi possível carregar o quadro de pessoas.", response.status);
      return (await response.json()) as HeadcountData;
    },
    staleTime: 0,
    refetchInterval: FALLBACK_REFETCH_MS,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: HEADCOUNT_QUERY_KEY });

  const change = useMutation({
    mutationKey: HEADCOUNT_QUERY_KEY,
    mutationFn: sendChange,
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
      // Só busca depois do último envio, para não desfazer o que ainda está sendo salvo.
      if (queryClient.isMutating({ mutationKey: HEADCOUNT_QUERY_KEY }) === 1) return refresh();
    },
  });

  return {
    data: query.data ?? EMPTY,
    loaded: query.data !== undefined,
    failed: query.isError && query.data === undefined,
    retry: () => void query.refetch(),
    saveChange: change.mutate,
    /** Cria (sem `id`; `input.id` identifica o envio) ou edita; lança erro com o motivo. */
    saveShift: async (input: WorkShiftInput & { id?: string }, id?: string) => {
      await send(id ? shiftPath(id) : "/api/demograma/escalas", id ? "PUT" : "POST", input);
      await refresh();
    },
    removeShift: async (id: string) => {
      await send(shiftPath(id), "DELETE");
      await refresh();
    },
  };
}
