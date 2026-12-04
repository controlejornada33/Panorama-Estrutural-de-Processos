import type { ReactNode } from "react";
import type { ToastInput, ToastVariant } from "@/components/ui/toast";

/**
 * Avisos fora da árvore React (ex.: a grade de dados) no sistema de toast do app.
 * O `ToastProvider` registra o destino ao montar; sem provider montado, os avisos
 * são descartados em silêncio (como antes, quando iam para um Sonner sem Toaster).
 * Mesma forma de chamar do `toast` do Sonner: `appToast.error("...", { description })`.
 */

type Sink = (input: ToastInput) => string;

let sink: Sink | null = null;

/** Registra o destino dos avisos; devolve a função que desfaz o registro. */
export function setAppToastSink(next: Sink) {
  sink = next;
  return () => {
    if (sink === next) sink = null;
  };
}

export type AppToastOptions = Pick<ToastInput, "description" | "action" | "timeout">;

function show(type: ToastVariant, title: ReactNode, options?: AppToastOptions) {
  return sink?.({ ...options, title, type });
}

export const appToast = Object.assign(
  (title: ReactNode, options?: AppToastOptions) => show("info", title, options),
  {
    info: (title: ReactNode, options?: AppToastOptions) =>
      show("info", title, options),
    success: (title: ReactNode, options?: AppToastOptions) =>
      show("success", title, options),
    error: (title: ReactNode, options?: AppToastOptions) =>
      show("error", title, options),
  },
);
