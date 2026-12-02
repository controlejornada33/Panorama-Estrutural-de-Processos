"use client";

import { Popover } from "@base-ui/react/popover";
import { Check, ChevronDown } from "lucide-react";
import { StatusBadge, StatusIcon } from "@/components/panorama/status";
import { getIcon } from "@/lib/panorama/icons";
import { usePanorama } from "@/lib/panorama/store";
import type { Process } from "@/lib/panorama/types";
import { cn } from "@/lib/utils";
import { useBottomNavCollisionPadding } from "@/lib/bottom-nav";

export function QuickStatusPopover({
  process,
  trigger = "icon",
}: {
  process: Process;
  /** "badge": o próprio selo de status abre o menu (evita mostrar o status duas vezes). */
  trigger?: "icon" | "badge";
}) {
  const collisionPadding = useBottomNavCollisionPadding();
  const {
    statuses,
    dimensionsCatalog,
    setProcessStatus,
    toggleDimension,
    permissions,
    canEditProcess,
  } = usePanorama();

  // Sem permissão (perfil ou "só visualizar"): mostra só o status, sem o menu.
  if (!permissions.process.update || !canEditProcess(process.id)) {
    return trigger === "badge" ? (
      <StatusBadge status={process.status} className="py-1 text-xs" />
    ) : (
      <StatusIcon status={process.status} />
    );
  }

  return (
    <Popover.Root>
      {trigger === "badge" ? (
        <Popover.Trigger
          aria-label={`Alterar status de ${process.name}`}
          title="Alterar status e dimensões"
          className="group/status inline-flex items-center gap-0.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50 data-popup-open:ring-2 data-popup-open:ring-sky-300"
        >
          <StatusBadge
            status={process.status}
            className="py-1 text-xs transition-[filter] group-hover/status:brightness-95"
          />
          <ChevronDown
            aria-hidden="true"
            className="size-3.5 text-muted-foreground transition-colors group-hover/status:text-foreground"
          />
        </Popover.Trigger>
      ) : (
        <Popover.Trigger
          aria-label={`Alterar status de ${process.name}`}
          title="Alterar status e dimensões"
          className="flex size-6 shrink-0 items-center justify-center rounded-full outline-none transition-shadow hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 data-popup-open:ring-2 data-popup-open:ring-sky-300"
        >
          <StatusIcon status={process.status} />
        </Popover.Trigger>
      )}

      <Popover.Portal>
        <Popover.Positioner
          collisionPadding={collisionPadding}
          sideOffset={6}
          align="end"
          className="z-50"
        >
          <Popover.Popup className="w-72 rounded-xl bg-popover p-3 text-popover-foreground shadow-xl ring-1 ring-foreground/10 outline-none">
            <p className="text-sm font-semibold">
              Alterar Status: {process.name}
            </p>

            <div className="mt-2 flex flex-col gap-0.5">
              {statuses.map((status) => {
                const active = process.status === status.id;
                return (
                  <button
                    key={status.id}
                    type="button"
                    onClick={() => setProcessStatus(process.id, status.id)}
                    className={cn(
                      "flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors",
                      active
                        ? "bg-muted font-semibold"
                        : "hover:bg-muted/70",
                    )}
                  >
                    <StatusIcon status={status.id} size="sm" />
                    <span className="flex-1">{status.label}</span>
                    {active ? (
                      <Check className="size-4 text-sky-600 dark:text-sky-400" />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 border-t border-border pt-2">
              <p className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                Dimensões
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {dimensionsCatalog.map((dimension) => {
                  const active = process.dimensions.includes(dimension.id);
                  const Icon = getIcon(dimension.icon);
                  return (
                    <button
                      key={dimension.id}
                      type="button"
                      aria-pressed={active}
                      title={dimension.description}
                      onClick={() => toggleDimension(process.id, dimension.id)}
                      className={cn(
                        "inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-sm font-semibold transition-colors",
                        active
                          ? "border-navy bg-navy text-navy-foreground"
                          : "border-border bg-card text-foreground hover:bg-muted",
                      )}
                    >
                      <Icon className="size-3.5" />
                      {dimension.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
