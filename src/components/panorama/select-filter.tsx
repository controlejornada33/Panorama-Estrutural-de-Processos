"use client";

import type * as React from "react";
import { cn } from "cn";
import { ListFilter } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface SelectFilterOption {
  value: string;
  label: string;
  /** Cor CSS do marcador (bolinha ou ícone). */
  color?: string;
  icon?: React.ComponentType<React.SVGProps<SVGSVGElement>>;
}

interface SelectFilterProps {
  /** Nome do campo, usado no rótulo acessível ("Status: Em andamento"). */
  label: string;
  /** Opção "todos" (sem filtro), exibida também quando nada está escolhido. */
  allLabel: string;
  options: SelectFilterOption[];
  /** "" = sem filtro. */
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
}

const ALL = "__all__";

/**
 * Marcador numa caixa fixa de 16px, centralizada: assim todos os textos
 * começam na mesma coluna, com ou sem ícone. Sem opção = ícone neutro ("todos").
 */
function OptionMarker({ option }: { option?: SelectFilterOption }) {
  const Icon = option ? option.icon : ListFilter;
  return (
    <span
      aria-hidden="true"
      className="flex size-4 shrink-0 items-center justify-center"
    >
      {Icon ? (
        <Icon
          className={cn("size-3.5", !option && "text-muted-foreground")}
          style={option?.color ? { color: option.color } : undefined}
        />
      ) : option?.color ? (
        <span
          className="size-2 rounded-full"
          style={{ backgroundColor: option.color }}
        />
      ) : null}
    </span>
  );
}

function OptionContent({ option, label }: { option?: SelectFilterOption; label: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <OptionMarker option={option} />
      <span className="truncate">{label}</span>
    </span>
  );
}

/** Select de valor único com o ícone/cor de cada opção no gatilho e na lista. */
export function SelectFilter({
  label,
  allLabel,
  options,
  value,
  onValueChange,
  className,
}: SelectFilterProps) {
  const selected = options.find((option) => option.value === value);

  return (
    <Select
      items={[
        { value: ALL, label: allLabel },
        ...options.map((option) => ({
          value: option.value,
          label: option.label,
        })),
      ]}
      value={selected ? selected.value : ALL}
      onValueChange={(next) =>
        onValueChange(next == null || next === ALL ? "" : String(next))
      }
    >
      <SelectTrigger
        aria-label={`${label}: ${selected ? selected.label : allLabel}`}
        data-active={selected ? "" : undefined}
        className={cn(
          "bg-card data-active:border-primary/40 data-active:bg-primary/5 data-active:text-primary",
          className,
        )}
      >
        <SelectValue>
          {selected ? (
            <OptionContent option={selected} label={selected.label} />
          ) : (
            <span className="truncate">{allLabel}</span>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>
          <OptionContent label={allLabel} />
        </SelectItem>
        <SelectSeparator />
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            <OptionContent option={option} label={option.label} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
