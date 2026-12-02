"use client";

import { useMemo, useState, type UIEvent } from "react";
import { Popover } from "@base-ui/react/popover";
import { ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useBottomNavCollisionPadding } from "@/lib/bottom-nav";
import {
  getIconLabel,
  IconByName,
  ICON_CATEGORIES,
  PANORAMA_ICONS,
  type IconCategoryID,
} from "@/lib/panorama/icons";
import { LUCIDE_ICON_NAMES } from "@/lib/panorama/lucide-icon-names";

type IconResult = { name: string; label?: string };

// Grade virtualizada: com ~2.100 ícones, só as linhas visíveis são desenhadas
// (cada ícone fora dos sugeridos é baixado sob demanda).
const COLUMNS = 6;
const ROW_HEIGHT = 40; // botão de 36px + 4px de espaço
const VIEWPORT_HEIGHT = 256;
const OVERSCAN_ROWS = 2;

const CURATED_NAMES = new Set(PANORAMA_ICONS.map((item) => item.name));
const SUGGESTED: IconResult[] = PANORAMA_ICONS.map(({ name, label }) => ({
  name,
  label,
}));
const ALL_ICONS: IconResult[] = LUCIDE_ICON_NAMES.map((name) => ({ name }));

// Ordem das abas: Sugeridos, Todos os ícones e, depois, as categorias.
const [SUGGESTED_TAB, ...CATEGORY_TABS] = ICON_CATEGORIES;
const TABS: { id: IconCategoryID; label: string }[] = [
  ...(SUGGESTED_TAB ? [SUGGESTED_TAB] : []),
  {
    id: "lucide",
    label: `Todos os ícones (${ALL_ICONS.length.toLocaleString("pt-BR")})`,
  },
  ...CATEGORY_TABS,
];

function normalize(value: string) {
  return value
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim();
}

function matches(item: IconResult, term: string) {
  if (!term) return true;
  const name = item.name.replace(/-/g, " ");
  return (
    item.name.includes(term) ||
    name.includes(term) ||
    (item.label ? normalize(item.label).includes(term) : false)
  );
}

export function IconPicker({
  value,
  onChange,
  invalid,
}: {
  value: string;
  onChange: (name: string) => void;
  invalid?: boolean;
}) {
  const collisionPadding = useBottomNavCollisionPadding();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<IconCategoryID>("todos");
  const [scrollTop, setScrollTop] = useState(0);

  const results = useMemo(() => {
    const term = normalize(query);

    if (category === "lucide") {
      return ALL_ICONS.filter((item) => matches(item, term));
    }

    const suggested = SUGGESTED.filter((item) => {
      if (category === "todos") return true;
      return (
        PANORAMA_ICONS.find((icon) => icon.name === item.name)?.category ===
        category
      );
    }).filter((item) => matches(item, term));

    // Em "Sugeridos" com busca, completa com o restante da biblioteca.
    if (category === "todos" && term) {
      const rest = ALL_ICONS.filter(
        (item) => !CURATED_NAMES.has(item.name) && matches(item, term),
      );
      return [...suggested, ...rest];
    }
    return suggested;
  }, [category, query]);

  const rowCount = Math.ceil(results.length / COLUMNS);
  const firstRow = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN_ROWS);
  const lastRow = Math.min(
    rowCount,
    Math.ceil((scrollTop + VIEWPORT_HEIGHT) / ROW_HEIGHT) + OVERSCAN_ROWS,
  );
  const visible = results.slice(firstRow * COLUMNS, lastRow * COLUMNS);

  function resetScroll() {
    setScrollTop(0);
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          // Ícone salvo fora dos sugeridos: abre direto em "Todos os ícones".
          setCategory(CURATED_NAMES.has(value) ? "todos" : "lucide");
          setQuery("");
          resetScroll();
        }
      }}
    >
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
          <IconByName name={value} className="size-3.5" />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm">
          {getIconLabel(value)}
          {getIconLabel(value) !== value ? (
            <span className="text-muted-foreground"> · {value}</span>
          ) : null}
        </span>
        <ChevronDown className="size-4 text-muted-foreground" />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner
          collisionPadding={collisionPadding}
          sideOffset={8}
          align="start"
          className="z-50"
        >
          <Popover.Popup className="max-h-(--available-height) w-[min(23rem,calc(100vw-2rem))] overflow-y-auto rounded-xl bg-popover p-3 text-popover-foreground shadow-xl ring-1 ring-foreground/10 outline-none">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  resetScroll();
                }}
                aria-label="Buscar ícone"
                placeholder="Buscar ícone… (ex.: caminhão, truck, fuel)"
                className="h-9 w-full rounded-lg border border-input bg-transparent pr-8 pl-8 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    resetScroll();
                  }}
                  aria-label="Limpar busca"
                  className="absolute top-1/2 right-2 flex size-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              ) : null}
            </div>

            <div
              role="tablist"
              aria-label="Categorias de ícones"
              className="mt-2 flex gap-1 overflow-x-auto pb-1"
            >
              {TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={category === item.id}
                  onClick={() => {
                    setCategory(item.id);
                    resetScroll();
                  }}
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
                <p className="mt-2 text-xs text-muted-foreground" aria-live="polite">
                  {results.length.toLocaleString("pt-BR")}{" "}
                  {results.length === 1 ? "ícone" : "ícones"}
                  {query ? ` para “${query}”` : null}
                </p>
                <div
                  onScroll={(event: UIEvent<HTMLDivElement>) =>
                    setScrollTop(event.currentTarget.scrollTop)
                  }
                  className="mt-1 overflow-y-auto pr-1"
                  style={{ maxHeight: VIEWPORT_HEIGHT }}
                >
                  <div
                    className="relative"
                    style={{ height: rowCount * ROW_HEIGHT }}
                  >
                    <div
                      className="absolute inset-x-0 grid gap-1"
                      style={{
                        top: firstRow * ROW_HEIGHT,
                        gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))`,
                      }}
                    >
                      {visible.map(({ name, label }) => {
                        const selected = name === value;
                        const title = label ? `${label} — ${name}` : name;
                        return (
                          <button
                            key={name}
                            type="button"
                            title={title}
                            aria-label={title}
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
                            <IconByName name={name} className="size-4" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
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
                  Em &quot;Todos os ícones&quot; os nomes são em inglês. Tente
                  termos como truck, box, user ou file.
                </p>
              </div>
            )}

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2 text-xs">
              <span className="flex min-w-0 items-center gap-2">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-navy text-navy-foreground">
                  <IconByName name={value} className="size-3.5" />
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
