"use client";

import { useEffect, useRef } from "react";
import type { RealtimeEvent } from "@/lib/realtime";

/**
 * Assina `/api/realtime` (SSE). EventSource reconecta sozinho no browser.
 */
export function useRealtime(onEvent: (event: RealtimeEvent) => void) {
  const handlerRef = useRef(onEvent);
  useEffect(() => {
    handlerRef.current = onEvent;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof EventSource === "undefined") {
      return;
    }

    const source = new EventSource("/api/realtime");

    const handleMessage = (message: MessageEvent) => {
      try {
        const event = JSON.parse(String(message.data)) as RealtimeEvent;
        if (!event.topic) return; // ignora `ready`/keep-alive
        handlerRef.current(event);
      } catch {
        // ignora mensagem inválida
      }
    };

    source.addEventListener("message", handleMessage);
    source.addEventListener("panorama", handleMessage);
    source.addEventListener("panorama-meta", handleMessage);
    source.addEventListener("users", handleMessage);

    return () => {
      source.removeEventListener("message", handleMessage);
      source.removeEventListener("panorama", handleMessage);
      source.removeEventListener("panorama-meta", handleMessage);
      source.removeEventListener("users", handleMessage);
      source.close();
    };
  }, []);
}
