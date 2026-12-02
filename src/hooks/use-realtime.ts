"use client";

import { useEffect, useRef } from "react";
import type { RealtimeEvent } from "@/lib/realtime";
import { apiFetch, apiUrl, USE_BEARER_AUTH } from "@/lib/api";

const RECONNECT_DELAY_MS = 1000;

/**
 * Assina `/api/realtime` (SSE).
 * - Web: `EventSource`, que reconecta sozinho e envia o cookie de sessão.
 * - Desktop (Tauri): `EventSource` não envia headers, então o stream é lido
 *   via `fetch` com o token bearer, com reconexão manual.
 * `onReconnect` roda quando a conexão volta após cair (eventos podem ter se perdido).
 */
export function useRealtime(
  onEvent: (event: RealtimeEvent) => void,
  onReconnect?: () => void,
) {
  const handlerRef = useRef(onEvent);
  const reconnectRef = useRef(onReconnect);
  useEffect(() => {
    handlerRef.current = onEvent;
    reconnectRef.current = onReconnect;
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const dispatch = (data: string) => {
      try {
        const event = JSON.parse(data) as RealtimeEvent;
        if (!event.topic) return; // ignora `ready`/keep-alive
        handlerRef.current(event);
      } catch {
        // ignora mensagem inválida
      }
    };

    let connectedBefore = false;
    const handleOpen = () => {
      if (connectedBefore) reconnectRef.current?.();
      connectedBefore = true;
    };

    if (USE_BEARER_AUTH) return subscribeWithFetch(dispatch, handleOpen);

    if (typeof EventSource === "undefined") return;
    const source = new EventSource(apiUrl("/api/realtime"));
    // `ready` chega depois de abrir a conexão, a cada (re)conexão.
    source.addEventListener("ready", handleOpen);
    const handleMessage = (message: MessageEvent) => dispatch(String(message.data));
    const eventNames = ["message", "panorama", "panorama-meta", "headcount", "users"];
    for (const name of eventNames) source.addEventListener(name, handleMessage);

    return () => {
      source.removeEventListener("ready", handleOpen);
      for (const name of eventNames) source.removeEventListener(name, handleMessage);
      source.close();
    };
  }, []);
}

/** Lê o stream SSE com `fetch` (envia o token); reconecta enquanto montado. */
function subscribeWithFetch(dispatch: (data: string) => void, onOpen: () => void) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | null = null;

  const connect = async () => {
    try {
      const response = await apiFetch("/api/realtime", {
        headers: { Accept: "text/event-stream" },
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok || !response.body) throw new Error(String(response.status));

      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        let boundary = buffer.indexOf("\n\n");
        while (boundary !== -1) {
          const block = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          if (block.startsWith("event: ready")) onOpen();
          const data = block
            .split("\n")
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trimStart())
            .join("\n");
          if (data) dispatch(data);
          boundary = buffer.indexOf("\n\n");
        }
      }
    } catch {
      // queda de rede ou 401: tenta de novo abaixo
    }
    if (!controller.signal.aborted) timer = setTimeout(connect, RECONNECT_DELAY_MS);
  };

  void connect();

  return () => {
    controller.abort();
    if (timer) clearTimeout(timer);
  };
}
