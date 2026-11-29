import { cn } from "@/lib/utils";

export type DonutSegment = {
  label: string;
  value: number;
  color: string;
};

export function Donut({
  segments,
  size = 176,
  thickness = 30,
  centerLabel,
  centerSub = "processos",
  className,
}: {
  segments: DonutSegment[];
  size?: number;
  thickness?: number;
  centerLabel?: string | number;
  centerSub?: string;
  className?: string;
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);

  let cursor = 0;
  const stops = segments
    .filter((segment) => segment.value > 0)
    .map((segment) => {
      const start = (cursor / total) * 360;
      cursor += segment.value;
      const end = (cursor / total) * 360;
      return `${segment.color} ${start}deg ${end}deg`;
    });

  const background = total
    ? `conic-gradient(${stops.join(", ")})`
    : "conic-gradient(var(--muted) 0deg 360deg)";

  return (
    <div
      role="img"
      aria-label={segments
        .map((segment) => `${segment.label}: ${segment.value}`)
        .join(", ")}
      className={cn("relative shrink-0 rounded-full", className)}
      style={{ width: size, height: size, background }}
    >
      <div
        className="absolute flex flex-col items-center justify-center rounded-full bg-card text-center"
        style={{ inset: thickness }}
      >
        <span className="text-2xl leading-none font-bold tabular-nums">
          {centerLabel ?? total}
        </span>
        <span className="mt-1 text-[11px] leading-none text-muted-foreground">
          {centerSub}
        </span>
      </div>
    </div>
  );
}
