import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_CATALOG } from "../src/lib/panorama/catalog";
import { computeInsights } from "../src/lib/panorama/insights";
import type { Action, ActionStep } from "../src/lib/panorama/types";

const step = (id: string, dueDate: string, extra: Partial<ActionStep> = {}): ActionStep => ({
  id, title: `Etapa ${id}`, responsible: "", dueDate, done: false, notes: "", ...extra,
});

function run(steps: ActionStep[], extra: Partial<Action> = {}) {
  const action: Action = {
    id: "A-001", processId: "p1", areaId: "a1", problem: "P", action: "A", responsible: "Ana",
    priority: "media", status: "em-andamento", startDate: "2026-11-25", dueDate: "2027-03-01",
    progress: 0, notes: "", createdAt: "2026-11-25T00:00:00.000Z", steps, ...extra,
  };
  const insights = computeInsights({
    areas: [{ id: "a1", name: "Área", color: "#000" }],
    processes: [{
      id: "p1", name: "Processo", areaId: "a1", status: "funcionando", dimensions: [], icon: "layers",
      manager: "Bia", scope: "", updatedAt: "2026-12-01T00:00:00.000Z",
    }],
    actions: [action],
    statuses: DEFAULT_CATALOG.statuses,
    dimensionsCatalog: DEFAULT_CATALOG.dimensions,
    today: "2026-12-02",
  });
  return new Map(
    insights.map((item) => [item.key, renderToStaticMarkup(item.text as never).replace(/<[^>]+>/g, "")]),
  );
}

describe("insights das etapas", () => {
  test("etapa vencida mostra dias e responsável (o da ação, se vazio)", () => {
    const text = run([step("1", "2026-11-30")]).get("late-steps");
    expect(text).toContain("passou do prazo há 2 dias");
    expect(text).toContain("responsável: Ana");
  });

  test("etapas a vencer em 7 dias e avanço geral", () => {
    const result = run([
      step("1", "2026-12-01", { done: true }),
      step("2", "2026-12-09"),
      step("3", "2026-12-10"),
    ]);
    expect(result.has("late-steps")).toBe(false);
    expect(result.get("steps-due-soon")).toContain("1 etapa vence");
    expect(result.get("steps-progress")).toContain("1 de 3 etapas concluídas");
  });

  test("concentração de etapas num responsável", () => {
    const list = ["1", "2", "3", "4"].map((id) => step(id, "2027-01-10", { responsible: "Caio" }));
    expect(run(list).get("steps-owner")).toContain("Caio responde por 4 de 4");
  });

  test("sem etapas ou com a ação concluída, não gera insight de etapa", () => {
    for (const result of [run([]), run([step("1", "2026-11-30")], { status: "concluida" })]) {
      expect([...result.keys()].filter((key) => key.includes("steps"))).toEqual([]);
    }
  });
});
