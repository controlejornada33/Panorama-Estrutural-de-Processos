"use client";

import { Popover } from "@base-ui/react/popover";
import { Check } from "lucide-react";
import { StatusIcon } from "@/components/panorama/status";
import { usePanorama } from "@/lib/panorama/store";
import {
  DIMENSIONS,
  DIMENSION_META,
  PROCESS_STATUSES,
  STATUS_META,
  type Process,
} from "@/lib/panorama/types";
import { cn } from "@/lib/utils";

export function QuickStatusPopover({ process }: { process: Process }) {
  const { setProcessStatus, toggleDimension } = usePanorama();

  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`Alterar status de ${process.name}`}
        title="Alterar status e dimensões"
        className="flex size-6 shrink-0 items-center justify-center rounded-full outline-none transition-shadow hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 data-popup-open:ring-2 data-popup-open:ring-sky-300"
      >
        <StatusIcon status={process.status} />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner sideOffset={6} align="end" className="z-50">
          <Popover.Popup className="w-72 rounded-xl bg-popover p-3 text-popover-foreground shadow-xl ring-1 ring-foreground/10 outline-none">
            <p className="text-sm font-semibold">
              Alterar Status: {process.name}
            </p>

            <div className="mt-2 flex flex-col gap-0.5">
              {PROCESS_STATUSES.map((status) => {
                const active = process.status === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setProcessStatus(process.id, status)}
                    className={cn(
                      "flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors",
                      active
                        ? "bg-muted font-semibold"
                        : "hover:bg-muted/70",
                    )}
                  >
                    <StatusIcon status={status} size="sm" />
                    <span className="flex-1">{STATUS_META[status].label}</span>
                    {active ? (
                      <Check className="size-4 text-sky-600" />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 border-t border-border pt-2">
              <p className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                Dimensões (Pe / Pr / T)
              </p>
              <div className="mt-2 flex gap-1.5">
                {DIMENSIONS.map((dimension) => {
                  const active = process.dimensions.includes(dimension);
                  return (
                    <button
                      key={dimension}
                      type="button"
                      aria-pressed={active}
                      title={DIMENSION_META[dimension].description}
                      onClick={() => toggleDimension(process.id, dimension)}
                      className={cn(
                        "h-8 min-w-12 rounded-md border px-2.5 text-sm font-semibold transition-colors",
                        active
                          ? "border-navy bg-navy text-navy-foreground"
                          : "border-border bg-card text-foreground hover:bg-muted",
                      )}
                    >
                      {DIMENSION_META[dimension].shortLabel}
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
