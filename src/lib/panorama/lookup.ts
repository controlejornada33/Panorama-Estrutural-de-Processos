import type { OperationalStatus, SupportDimension } from "./types";
import { DIMENSION_META, STATUS_META } from "./types";

/**
 * Resolução única de status/dimensões: o catálogo cadastrado no admin é a
 * fonte da verdade. Os metadados padrão entram apenas como fallback para IDs
 * antigos que ainda não existam no catálogo.
 */

export function statusInfo(
  id: string,
  catalog: OperationalStatus[] = [],
): OperationalStatus {
  const found = catalog.find((item) => item.id === id);
  if (found) return found;

  const fallback = STATUS_META[id];
  return {
    id,
    label: fallback?.label ?? id,
    shortLabel: fallback?.shortLabel ?? id,
    description: fallback?.description ?? "",
    hex: fallback?.hex ?? "#6b7280",
    icon: fallback?.icon ?? "circle-dot",
    order: catalog.length,
  };
}

export function dimensionInfo(
  id: string,
  catalog: SupportDimension[] = [],
): SupportDimension {
  const found = catalog.find((item) => item.id === id);
  if (found) return found;

  const fallback = DIMENSION_META[id];
  return {
    id,
    label: fallback?.label ?? id,
    shortLabel: fallback?.shortLabel ?? id,
    description: fallback?.description ?? "",
    icon: fallback?.icon ?? "circle-dot",
    order: catalog.length,
  };
}

/** IDs do catálogo, na ordem cadastrada, mais IDs em uso que saíram do catálogo. */
export function catalogIds(catalogIds: string[], usedIds: string[]): string[] {
  const ids = [...catalogIds];
  for (const id of usedIds) {
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}
