"use client";

import { useState } from "react";
import { formatPercent, percent } from "@/lib/panorama/format";
import { cn } from "@/lib/utils";

export type DonutSegment = {
  label: string;
  value: number;
  color: string;
};

type Slice = DonutSegment & { start: number; end: number; pct: number };

/** Espaço reservado para a fatia "saltar" para fora ao passar o mouse. */
const POP = 6;

function polar(cx: number, cy: number, radius: number, angle: number) {
  // 0° no topo, sentido horário.
  const rad = ((angle - 90) * Math.PI) / 180;
  return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
}

/** Caminho SVG de um setor de anel entre dois ângulos. */
function arcPath(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  start: number,
  end: number,
): string {
  // Um setor de 360° não fecha com um arco só: divide em duas metades.
  if (end - start >= 359.999) {
    return [
      arcPath(cx, cy, outer, inner, 0, 180),
      arcPath(cx, cy, outer, inner, 180, 360),
    ].join(" ");
  }
  const large = end - start > 180 ? 1 : 0;
  const o1 = polar(cx, cy, outer, start);
  const o2 = polar(cx, cy, outer, end);
  const i1 = polar(cx, cy, inner, end);
  const i2 = polar(cx, cy, inner, start);
  return [
    `M ${o1.x} ${o1.y}`,
    `A ${outer} ${outer} 0 ${large} 1 ${o2.x} ${o2.y}`,
    `L ${i1.x} ${i1.y}`,
    `A ${inner} ${inner} 0 ${large} 0 ${i2.x} ${i2.y}`,
    "Z",
  ].join(" ");
}

export function Donut({
  segments,
  size = 176,
  thickness = 30,
  centerLabel,
  centerSub = "processos",
  unit = ["processo", "processos"],
  activeLabel,
  onActiveChange,
  className,
}: {
  segments: DonutSegment[];
  size?: number;
  thickness?: number;
  centerLabel?: string | number;
  centerSub?: string;
  /** Unidade nos rótulos acessíveis: [singular, plural]. */
  unit?: [string, string];
  /**
   * Destaque controlado de fora (pelo rótulo do segmento), para sincronizar
   * com uma lista/legenda ao lado. Sem isso, o gráfico controla sozinho.
   */
  activeLabel?: string | null;
  onActiveChange?: (label: string | null) => void;
  className?: string;
}) {
  const [internalActive, setInternalActive] = useState<string | null>(null);
  const isControlled = activeLabel !== undefined;
  const activeName = isControlled ? activeLabel : internalActive;
  function setActive(index: number | null) {
    const label = index === null ? null : (slices[index]?.label ?? null);
    if (!isControlled) setInternalActive(label);
    onActiveChange?.(label);
  }

  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const slices = segments
    .filter((segment) => segment.value > 0)
    .reduce<Slice[]>((list, segment) => {
      const start = list.at(-1)?.end ?? 0;
      list.push({
        ...segment,
        start,
        end: start + (segment.value / total) * 360,
        pct: percent(segment.value, total),
      });
      return list;
    }, []);
  const active = slices.findIndex((slice) => slice.label === activeName);
  const activeSlice = active === -1 ? undefined : slices[active];

  // `size` é o diâmetro do anel; a caixa ganha uma folga para a fatia saltar.
  const box = size + POP * 2;
  const center = box / 2;
  const outer = size / 2;
  const inner = outer - thickness;

  return (
    <div
      role="group"
      aria-label={`Distribuição: ${
        total
          ? segments
              .map(
                (segment) =>
                  `${segment.label} ${segment.value} (${formatPercent(percent(segment.value, total))})`,
              )
              .join(", ")
          : `nenhum ${unit[0]}`
      }`}
      className={cn("relative shrink-0", className)}
      style={{ width: box, height: box, margin: -POP }}
      onPointerLeave={() => setActive(null)}
    >
      <svg
        width={box}
        height={box}
        viewBox={`0 0 ${box} ${box}`}
        className="overflow-visible"
      >
        {slices.length === 0 ? (
          <path
            d={arcPath(center, center, outer, inner, 0, 360)}
            fill="var(--muted)"
          />
        ) : (
          slices.map((slice, index) => {
            const isActive = index === active;
            const label = `${slice.label}: ${slice.value} ${
              slice.value === 1 ? unit[0] : unit[1]
            }, ${formatPercent(slice.pct)}`;
            return (
              <path
                key={slice.label}
                d={arcPath(center, center, outer, inner, slice.start, slice.end)}
                fill={slice.color}
                // Fina borda na cor do cartão separa as fatias.
                stroke="var(--card)"
                strokeWidth={slices.length > 1 ? 2 : 0}
                role="img"
                aria-label={label}
                tabIndex={0}
                onPointerEnter={() => setActive(index)}
                onPointerDown={() => setActive(index)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
                className="cursor-pointer outline-none transition-[transform,opacity] duration-150 ease-out"
                style={{
                  // Com uma fatia em destaque, as demais ficam apagadas.
                  opacity: activeSlice && !isActive ? 0.35 : 1,
                  transformBox: "view-box",
                  transformOrigin: "center",
                  // A fatia em foco "salta" para fora.
                  transform: isActive
                    ? `scale(${(outer + POP) / outer})`
                    : undefined,
                }}
              />
            );
          })
        )}
      </svg>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute flex flex-col items-center justify-center text-center"
        style={{
          width: inner * 2,
          height: inner * 2,
          left: center - inner,
          top: center - inner,
        }}
      >
        {activeSlice ? (
          <>
            <span
              className="max-w-full truncate px-1 text-xs leading-tight font-semibold"
              style={{ color: activeSlice.color }}
            >
              {activeSlice.label}
            </span>
            <span className="mt-0.5 text-3xl leading-none font-bold tabular-nums">
              {activeSlice.value}
            </span>
            <span className="mt-1 text-xs leading-none font-bold text-muted-foreground tabular-nums">
              {formatPercent(activeSlice.pct)}
            </span>
          </>
        ) : (
          <>
            <span className="text-3xl leading-none font-bold tabular-nums">
              {centerLabel ?? total}
            </span>
            <span className="mt-1 text-xs leading-none text-muted-foreground">
              {centerSub}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
