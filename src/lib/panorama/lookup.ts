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

  // IDs padrão (ex.: "alerta") podem ter sido cadastrados no admin com outro
  // slug (ex.: "em-alerta"). Reconhece pelo sufixo do ID ou pelo rótulo.
  if (fallback) {
    const key = normalize(id);
    const label = normalize(fallback.label);
    const alias = catalog.find((item) => {
      const itemId = normalize(item.id);
      return (
        itemId.endsWith(`-${key}`) ||
        itemId.startsWith(`${key}-`) ||
        normalize(item.label) === label ||
        normalize(item.shortLabel) === label
      );
    });
    if (alias) return alias;
  }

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

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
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
