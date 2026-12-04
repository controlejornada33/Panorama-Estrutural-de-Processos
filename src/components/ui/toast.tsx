"use client";

import * as React from "react";
import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import { cn } from "cn";
import { XIcon } from "lucide-react";
import { setAppToastSink } from "@/lib/app-toast";

export type ToastVariant = "info" | "success" | "error";

export interface ToastInput {
  title?: React.ReactNode;
  description?: React.ReactNode;
  type?: ToastVariant;
  timeout?: number;
  action?: {
    label: React.ReactNode;
    onClick?: () => void;
  };
}

interface ToastContextValue {
  toast: (input: ToastInput) => string;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

function ToastViewport() {
  const { toasts } = ToastPrimitive.useToastManager();

  return (
    <ToastPrimitive.Portal>
      <ToastPrimitive.Viewport
        data-slot="toast-viewport"
        // Acima dos modais (z-50) e da barra de abas (z-60), que também usam portal.
        className="fixed top-auto right-4 bottom-[calc(1rem+var(--bottom-nav-height))] z-100 mx-auto flex w-[calc(100vw-2rem)] flex-col gap-2 sm:right-8 sm:bottom-[calc(2rem+var(--bottom-nav-height))] sm:w-90"
      >
        {toasts.map((toast) => {
          const variant: ToastVariant =
            toast.type === "success" || toast.type === "error"
              ? toast.type
              : "info";
          const actionProps = toast.actionProps;

          return (
            <ToastPrimitive.Root
              key={toast.id}
              toast={toast}
              data-slot="toast"
              className={cn(
                "pointer-events-auto flex w-full items-start gap-2.5 rounded-xl border p-3 text-left shadow-lg ring-1 ring-foreground/10",
                variant === "success" &&
                  "border-emerald-200 bg-emerald-50 text-emerald-950",
                variant === "error" &&
                  "border-red-200 bg-red-50 text-red-950",
                variant === "info" &&
                  "border-border bg-card text-card-foreground",
              )}
            >
              <ToastPrimitive.Content className="flex min-w-0 flex-1 flex-col gap-0.5">
                <ToastPrimitive.Title className="text-sm font-bold">
                  {toast.title ?? "Aviso"}
                </ToastPrimitive.Title>
                {toast.description ? (
                  <ToastPrimitive.Description className="text-xs leading-snug text-muted-foreground">
                    {toast.description}
                  </ToastPrimitive.Description>
                ) : null}
                {actionProps ? (
                  <ToastPrimitive.Action className="mt-1.5 self-start rounded-md border border-current/25 px-2.5 py-1 text-xs font-semibold transition-colors hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none" />
                ) : null}
              </ToastPrimitive.Content>

              <ToastPrimitive.Close
                aria-label="Fechar notificação"
                className="shrink-0 rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <XIcon className="size-3.5" />
              </ToastPrimitive.Close>
            </ToastPrimitive.Root>
          );
        })}
      </ToastPrimitive.Viewport>
    </ToastPrimitive.Portal>
  );
}

export function ToastProvider({
  children,
  ...props
}: React.ComponentProps<typeof ToastPrimitive.Provider>) {
  const toastManager = React.useMemo(
    () => ToastPrimitive.createToastManager<object>(),
    [],
  );

  const value = React.useMemo<ToastContextValue>(
    () => ({
      toast: (input: ToastInput) => {
        const id: string = toastManager.add({
          title: input.title,
          description: input.description,
          type: input.type ?? "info",
          timeout: input.timeout ?? 4500,
          ...(input.action
            ? {
                actionProps: {
                  children: input.action.label,
                  // A ação resolve o aviso: fecha depois de executar.
                  onClick: () => {
                    input.action?.onClick?.();
                    toastManager.close(id);
                  },
                },
              }
            : {}),
        });
        return id;
      },
    }),
    [toastManager],
  );

  // Avisos de fora da árvore React (grade de dados) saem por aqui também.
  React.useEffect(() => setAppToastSink(value.toast), [value]);

  return (
    <ToastPrimitive.Provider
      data-slot="toast-provider"
      toastManager={toastManager}
      {...props}
    >
      <ToastContext.Provider value={value}>
        {children}
        <ToastViewport />
      </ToastContext.Provider>
    </ToastPrimitive.Provider>
  );
}

export function useToast() {
  const context = React.useContext(ToastContext);
  if (!context) {
    throw new Error("useToast deve ser usado dentro de <ToastProvider>.");
  }
  return context;
}

export { ToastViewport };
