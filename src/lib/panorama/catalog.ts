import type { PanoramaMeta } from "./types";
import {
  DIMENSIONS,
  DIMENSION_META,
  PROCESS_STATUSES,
  STATUS_META,
} from "./types";

/**
 * Valores usados apenas se a API do catálogo falhar ou estiver vazia.
 * A fonte de verdade é o banco (tabelas operational_status / support_dimension).
 */
export const DEFAULT_CATALOG: PanoramaMeta = {
  statuses: PROCESS_STATUSES.map((id, order) => ({
    id,
    label: STATUS_META[id].label,
    shortLabel: STATUS_META[id].shortLabel,
    description: STATUS_META[id].description,
    hex: STATUS_META[id].hex,
    icon: STATUS_META[id].icon,
    order,
  })),
  dimensions: DIMENSIONS.map((id, order) => ({
    id,
    label: DIMENSION_META[id].label,
    shortLabel: DIMENSION_META[id].shortLabel,
    description: DIMENSION_META[id].description,
    icon: DIMENSION_META[id].icon,
    order,
  })),
};
