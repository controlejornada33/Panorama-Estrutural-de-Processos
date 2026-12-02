"use client";

import * as React from "react";
import { format, isValid, parse } from "date-fns";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const ISO = "yyyy-MM-dd";
const DISPLAY = "dd/MM/yyyy";

function parseDate(text: string, pattern: string): Date | undefined {
  if (text.length !== pattern.length) return undefined;
  const date = parse(text, pattern, new Date());
  return isValid(date) && date.getFullYear() >= 1900 ? date : undefined;
}

/** "10122026" → "10/12/2026" enquanto digita. */
function maskDate(text: string) {
  const digits = text.replace(/\D/g, "").slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)]
    .filter(Boolean)
    .join("/");
}

/** Folhinha de calendário com o dia escolhido (ou pontos, sem data). */
function CalendarDayIcon({ day, className }: { day?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect
        x="3"
        y="4.5"
        width="18"
        height="17"
        rx="3.5"
        fill="currentColor"
        fillOpacity="0.1"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M3 9V8a3.5 3.5 0 0 1 3.5-3.5h11A3.5 3.5 0 0 1 21 8v1Z" fill="currentColor" />
      <path d="M8 2.5v4M16 2.5v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      {day ? (
        <text
          x="12"
          y="18.6"
          textAnchor="middle"
          fontSize="9"
          fontWeight="700"
          fill="currentColor"
        >
          {day}
        </text>
      ) : (
        <g fill="currentColor">
          <circle cx="8" cy="13" r="1.2" />
          <circle cx="12" cy="13" r="1.2" />
          <circle cx="16" cy="13" r="1.2" />
          <circle cx="8" cy="17.3" r="1.2" />
          <circle cx="12" cy="17.3" r="1.2" />
        </g>
      )}
    </svg>
  );
}

type DatePickerProps = Omit<
  React.ComponentProps<typeof InputGroupInput>,
  "value" | "defaultValue" | "onChange" | "type" | "min" | "max"
> & {
  /** Data em "AAAA-MM-DD" ("" = sem data), como em `<input type="date">`. */
  value: string;
  onValueChange: (value: string) => void;
  /** Primeiro e último dia selecionáveis no calendário ("AAAA-MM-DD"). */
  min?: string;
  max?: string;
};

/**
 * Seletor de data: digitação em dd/mm/aaaa ou escolha no calendário. `min`/`max`
 * limitam só o calendário; data digitada fora deles é validada pelo formulário.
 */
export function DatePicker({
  value,
  onValueChange,
  min,
  max,
  disabled,
  className,
  onBlur,
  ...props
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);
  // Texto em digitação; null = mostra a data salva em `value`.
  const [draft, setDraft] = React.useState<string | null>(null);

  const selected = parseDate(value, ISO);
  const minDate = min ? parseDate(min, ISO) : undefined;
  const maxDate = max ? parseDate(max, ISO) : undefined;
  const today = format(new Date(), ISO);
  const todayAllowed = (!min || today >= min) && (!max || today <= max);

  function handleType(text: string) {
    const masked = maskDate(text);
    setDraft(masked);
    const date = parseDate(masked, DISPLAY);
    if (date) onValueChange(format(date, ISO));
    else if (masked === "") onValueChange("");
  }

  function pick(next: string) {
    setDraft(null);
    onValueChange(next);
    setOpen(false);
  }

  return (
    <InputGroup className={className}>
      <InputGroupInput
        {...props}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd/mm/aaaa"
        disabled={disabled}
        value={draft ?? (selected ? format(selected, DISPLAY) : "")}
        onChange={(event) => handleType(event.target.value)}
        onBlur={(event) => {
          // Data incompleta ou inexistente: volta para a última válida.
          setDraft(null);
          onBlur?.(event);
        }}
        className="text-inherit tabular-nums"
      />
      <InputGroupAddon align="inline-end">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            disabled={disabled}
            render={
              <InputGroupButton
                size="icon-xs"
                aria-label="Abrir calendário"
                className="text-primary hover:text-primary"
              />
            }
          >
            <CalendarDayIcon day={selected?.getDate()} className="size-5" />
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto gap-1 p-1.5">
            <Calendar
              autoFocus
              mode="single"
              required
              selected={selected}
              defaultMonth={selected ?? (todayAllowed ? undefined : (minDate ?? maxDate))}
              disabled={[
                ...(minDate ? [{ before: minDate }] : []),
                ...(maxDate ? [{ after: maxDate }] : []),
              ]}
              onSelect={(date) => pick(format(date, ISO))}
            />
            <div className="flex items-center justify-between border-t px-1 pt-1.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!value}
                onClick={() => pick("")}
              >
                Limpar
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-primary hover:text-primary"
                disabled={!todayAllowed}
                onClick={() => pick(today)}
              >
                Hoje
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      </InputGroupAddon>
    </InputGroup>
  );
}
