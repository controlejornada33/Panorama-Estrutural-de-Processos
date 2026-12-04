"use client";

import type * as React from "react";

import {
  type ReactTable,
  type RowData,
  Subscribe,
} from "@tanstack/react-table";

import type { DataGridFeatures } from "@/lib/data-grid-features";
import type { RowHeightValue } from "@/lib/data-grid-types";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MinusIcon, EqualIcon, AlignVerticalSpaceAroundIcon, ChevronsDownUpIcon } from "lucide-react";

interface RowHeightOption {
  label: string;
  value: RowHeightValue;
  icon: React.ComponentType<React.ComponentProps<"svg">>;
}

const rowHeights = [
  {
    label: "Compacta",
    value: "short",
    icon: (props) => (
      <MinusIcon {...props} />
    ),
  },
  {
    label: "Normal",
    value: "medium",
    icon: (props) => (
      <EqualIcon {...props} />
    ),
  },
  {
    label: "Confortável",
    value: "tall",
    icon: (props) => (
      <AlignVerticalSpaceAroundIcon {...props} />
    ),
  },
  {
    label: "Ampla",
    value: "extra-tall",
    icon: (props) => (
      <ChevronsDownUpIcon {...props} />
    ),
  },
] as const satisfies readonly RowHeightOption[];

interface DataGridRowHeightMenuProps<
  TData extends RowData,
> extends React.ComponentProps<typeof SelectContent> {
  table: ReactTable<DataGridFeatures, TData, unknown>;
  disabled?: boolean;
}

export function DataGridRowHeightMenu<TData extends RowData>({
  table,
  disabled,
  ...props
}: DataGridRowHeightMenuProps<TData>) {
  return (
    <Subscribe source={table.atoms.rowHeight}>
      {(rowHeight) => {
        const selectedRowHeight =
          rowHeights.find((option) => option.value === rowHeight) ??
          rowHeights[0];

        return (
          <Select
            value={rowHeight}
            onValueChange={(value: RowHeightValue | null) => {
              if (value == null) return;
              table.setRowHeight(value);
            }}
            disabled={disabled}
          >
            <SelectTrigger
              aria-label={`Altura da linha: ${selectedRowHeight.label}`}
              title="Altura da linha"
              className="border-border bg-background hover:bg-muted aria-expanded:bg-muted dark:border-input [&_svg:nth-child(2)]:hidden"
            >
              <SelectValue placeholder="Altura da linha">
                <selectedRowHeight.icon className="text-muted-foreground" />
                <span className="text-muted-foreground">Altura:</span>
                {selectedRowHeight.label}
              </SelectValue>
            </SelectTrigger>
            <SelectContent {...props}>
              <SelectGroup>
                {rowHeights.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <option.icon />
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        );
      }}
    </Subscribe>
  );
}
