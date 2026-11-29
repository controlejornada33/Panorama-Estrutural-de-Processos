"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Download, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePanorama } from "@/lib/panorama/store";
import { formatDateTime, formatPercent, percent } from "@/lib/panorama/format";
import {
  PROCESS_STATUSES,
  STATUS_META,
  type ProcessStatus,
} from "@/lib/panorama/types";
import { cn } from "@/lib/utils";

const STATUS_PILL_CLASS: Record<ProcessStatus, string> = {
  critico: "border-red-200 bg-white text-red-700",
  alerta: "border-amber-200 bg-white text-amber-800",
  estruturando: "border-sky-200 bg-white text-sky-800",
  funcionando: "border-emerald-200 bg-white text-emerald-800",
};

function StatusPills() {
  const { processes } = usePanorama();
  const total = processes.length;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {PROCESS_STATUSES.map((status) => {
        const count = processes.filter(
          (process) => process.status === status,
        ).length;
        return (
          <span
            key={status}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium whitespace-nowrap shadow-xs",
              STATUS_PILL_CLASS[status],
            )}
          >
            <span
              aria-hidden="true"
              className="size-2 rounded-full"
              style={{ backgroundColor: STATUS_META[status].hex }}
            />
            {STATUS_META[status].label}:
            <strong className="font-bold">{count}</strong>
            <span className="opacity-70">
              ({formatPercent(percent(count, total))})
            </span>
          </span>
        );
      })}
    </div>
  );
}

function RestoreButton() {
  const { resetAll } = usePanorama();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="gap-1.5 bg-white"
      >
        <RotateCcw className="size-3.5" />
        Restaurar Padrão
      </Button>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Restaurar padrão?</DialogTitle>
          <DialogDescription>
            Processos, áreas e ações voltam ao estado inicial de demonstração.
            As alterações feitas neste navegador serão perdidas.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              resetAll();
              setOpen(false);
            }}
          >
            Restaurar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function PanoramaShell({
  title,
  subtitle,
  titleActions,
  onExport,
  exportLabel = "Exportar CSV",
  children,
}: {
  title?: string;
  subtitle?: string;
  titleActions?: ReactNode;
  onExport: () => void;
  exportLabel?: string;
  children: ReactNode;
}) {
  const { updatedAt } = usePanorama();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-card px-3 py-2 ring-1 ring-foreground/10">
        <StatusPills />

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="hidden text-xs text-muted-foreground xl:inline">
            Atualizado em{" "}
            <strong className="font-medium text-foreground">
              {formatDateTime(updatedAt)}
            </strong>
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={onExport}
            className="gap-1.5 bg-white"
          >
            <Download className="size-3.5" />
            {exportLabel}
          </Button>
          <RestoreButton />
        </div>
      </div>

      {title ? (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
                {subtitle}
              </p>
            ) : null}
          </div>
          {titleActions ? (
            <div className="flex flex-wrap items-center gap-2">
              {titleActions}
            </div>
          ) : null}
        </div>
      ) : null}

      {children}
    </div>
  );
}

export function ManagePlanLink({ className }: { className?: string }) {
  return (
    <Link
      href="/user/plano-de-acao"
      className={cn(
        "text-sm font-semibold text-primary no-underline hover:underline",
        className,
      )}
    >
      Gerenciar Plano de Ação →
    </Link>
  );
}
