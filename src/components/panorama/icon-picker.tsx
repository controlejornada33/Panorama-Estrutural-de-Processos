"use client";

import { useMemo, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getIcon,
  ICON_CATEGORIES,
  PANORAMA_ICONS,
  type IconCategoryID,
} from "@/lib/panorama/icons";

export function IconPicker({
  value,
  onChange,
  invalid,
}: {
  value: string;
  onChange: (name: string) => void;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<IconCategoryID>("todos");

  const SelectedIcon = getIcon(value);

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    return PANORAMA_ICONS.filter((item) => {
      const matchesCategory =
        category === "todos" || item.category === category;
      const matchesTerm =
        !term ||
        item.name.includes(term) ||
        item.label.toLowerCase().includes(term);
      return matchesCategory && matchesTerm;
    });
  }, [category, query]);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        render={
          <button
            type="button"
            aria-invalid={invalid}
            className={cn(
              "flex h-9 w-full items-center gap-2 rounded-lg border border-input bg-transparent px-2.5 text-left text-sm outline-none transition-colors hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive",
              invalid && "border-destructive",
            )}
          />
        }
      >
        <span className="flex size-6 items-center justify-center rounded-md border border-border bg-muted/40">
          <SelectedIcon className="size-3.5" />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm">{value}</span>
        <ChevronDown className="size-4 text-muted-foreground" />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner sideOffset={8} align="start" className="z-50">
          <Popover.Popup className="w-[min(23rem,calc(100vw-2rem))] rounded-xl bg-popover p-3 text-popover-foreground shadow-xl ring-1 ring-foreground/10 outline-none">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar ícone do Lucide… (ex.: truck, fuel, shield)"
                className="h-9 w-full rounded-lg border border-input bg-transparent pr-8 pl-8 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Limpar busca"
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    ×
                  </button>
                ) : null}
            </div>

            <div className="mt-2 flex gap-1 overflow-x-auto pb-1">
              {ICON_CATEGORIES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategory(item.id)}
                  className={cn(
                    "shrink-0 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap transition-colors",
                    category === item.id
                      ? "bg-navy text-navy-foreground"
                      : "bg-muted text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {results.length > 0 ? (
              <>
                <p className="mt-2 text-xs text-muted-foreground">
                  {results.length}{" "}
                  {results.length === 1 ? "resultado" : "resultados"}
                  {query ? ` para “${query}”` : null}
                </p>
                <div className="mt-1 grid max-h-64 grid-cols-6 gap-1 overflow-y-auto pr-1">
                  {results.map(({ name, label, Icon }) => {
                    const selected = name === value;
                    return (
                      <button
                        key={name}
                        type="button"
                        title={`${name} — ${label}`}
                        aria-label={`${name} — ${label}`}
                        aria-pressed={selected}
                        onClick={() => {
                          onChange(name);
                          setOpen(false);
                        }}
                        className={cn(
                          "flex size-9 items-center justify-center rounded-lg border transition-colors",
                          selected
                            ? "border-navy bg-navy text-navy-foreground"
                            : "border-transparent hover:border-border hover:bg-muted",
                        )}
                      >
                        <Icon className="size-4" />
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="mt-3 flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-8 text-center">
                <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Search className="size-5" />
                </span>
                <p className="text-sm font-semibold">
                  Nenhum ícone encontrado para “{query}”
                </p>
                <p className="max-w-64 text-xs text-muted-foreground">
                  Os nomes do Lucide são em inglês. Tente termos como truck,
                  box, user ou file.
                </p>
              </div>
            )}

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2 text-xs">
              <span className="flex min-w-0 items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-md bg-navy text-navy-foreground">
                  <SelectedIcon className="size-3.5" />
                </span>
                <span className="text-muted-foreground">Selecionado:</span>
                <span className="truncate font-semibold">{value}</span>
              </span>
              <span className="shrink-0 text-muted-foreground">
                Biblioteca Lucide
              </span>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
