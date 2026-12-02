import { describe, expect, test } from "bun:test";
import type { PanoramaAccess } from "@/lib/panorama/access-rules";
import {
  applyHeadcountChange,
  headcountChangeSchema,
  headcountDenied,
  headcountRows,
  headcountSituation,
  headcountTotals,
  isShiftNameTaken,
  parsePeople,
  scopeHeadcount,
  workShiftInputSchema,
  type HeadcountData,
} from "@/lib/panorama/headcount";
import type { PanoramaData } from "@/lib/panorama/types";
import { panoramaPermissions, type AppRole } from "@/lib/permissions";

const data: HeadcountData = {
  shifts: [
    { id: "s1", name: "6x1", description: "" },
    { id: "s2", name: "12x36 Manhã", description: "7h às 19h" },
  ],
  targets: [
    { processId: "p1", target: 10 },
    { processId: "p2", target: 3 },
    { processId: "p3", target: 2 },
  ],
  counts: [
    { processId: "p1", shiftId: "s1", people: 4 },
    { processId: "p1", shiftId: "s2", people: 3 },
    { processId: "p2", shiftId: "s1", people: 5 },
    { processId: "p3", shiftId: "s2", people: 2 },
    { processId: "p4", shiftId: "s1", people: 1 },
  ],
};

const doc: PanoramaData = {
  areas: [{ id: "a1", name: "Área 1", color: "#000" }],
  processes: ["p1", "p2"].map((id) => ({
    id,
    areaId: "a1",
    name: id,
    status: "funcionando",
    dimensions: [],
    icon: "layers",
    manager: "",
    scope: "",
    updatedAt: "2026-12-01T00:00:00.000Z",
  })),
  actions: [],
  updatedAt: "2026-12-01T00:00:00.000Z",
};

function access(role: AppRole, viewOnlyAreaIds: string[] = []): PanoramaAccess {
  return {
    ...panoramaPermissions(role),
    userId: "u1",
    areaIds: new Set(["a1"]),
    processIds: new Set(),
    viewOnlyAreaIds: new Set(viewOnlyAreaIds),
    viewOnlyProcessIds: new Set(),
  };
}

describe("comparação com o objetivo", () => {
  test("situação de cada processo", () => {
    expect(headcountSituation(1, 2)).toBe("contratar");
    expect(headcountSituation(3, 2)).toBe("excedente");
    expect(headcountSituation(2, 2)).toBe("adequado");
    expect(headcountSituation(2, null)).toBe("sem-objetivo");
    // Objetivo zero é diferente de não ter objetivo.
    expect(headcountSituation(1, 0)).toBe("excedente");
  });

  test("soma as escalas e calcula a diferença", () => {
    const rows = headcountRows(["p1", "p2", "p3", "p4", "p5"], data);
    expect(rows.map((row) => [row.current, row.target, row.difference, row.situation])).toEqual([
      [7, 10, -3, "contratar"],
      [5, 3, 2, "excedente"],
      [2, 2, 0, "adequado"],
      [1, null, null, "sem-objetivo"],
      [0, null, null, "sem-objetivo"],
    ]);
  });

  test("totais não compensam falta com sobra", () => {
    const totals = headcountTotals(headcountRows(["p1", "p2", "p3", "p4"], data));
    expect(totals).toEqual({
      current: 15,
      target: 15,
      missing: 3,
      surplus: 2,
      byShift: { s1: 10, s2: 5 },
      bySituation: { contratar: 1, excedente: 1, adequado: 1, "sem-objetivo": 1 },
    });
  });

  test("ignora pessoas de escala que não existe mais", () => {
    const [row] = headcountRows(["p1"], { ...data, shifts: [data.shifts[0]] });
    expect(row.current).toBe(4);
  });
});

describe("alterações", () => {
  test("altera só o campo enviado", () => {
    const next = applyHeadcountChange(data, { processId: "p1", shiftId: "s1", people: 8 });
    expect(headcountRows(["p1", "p2"], next).map((row) => row.current)).toEqual([11, 5]);
    const cleared = applyHeadcountChange(data, { processId: "p1", target: null });
    expect(headcountRows(["p1", "p2"], cleared).map((row) => row.target)).toEqual([null, 3]);
  });

  test("escala vinculada fica com 0 pessoas até ser desvinculada", () => {
    const change = { processId: "p2", shiftId: "s2" };
    const linked = applyHeadcountChange(data, { ...change, people: 0 });
    expect(headcountRows(["p2"], linked)[0].byShift).toEqual({ s1: 5, s2: 0 });
    const unlinked = applyHeadcountChange(linked, { ...change, people: null });
    // Só aparece a escala do próprio processo, não todas as cadastradas.
    expect(headcountRows(["p2"], unlinked)[0].byShift).toEqual({ s1: 5 });
  });

  test("valida o que chega na API", () => {
    const valid = (value: unknown) => headcountChangeSchema.safeParse(value).success;
    expect(valid({ processId: "p1", target: 5 })).toBe(true);
    expect(valid({ processId: "p1", target: null })).toBe(true);
    expect(valid({ processId: "p1", shiftId: "s1", people: 0 })).toBe(true);
    expect(valid({ processId: "p1", target: -1 })).toBe(false);
    expect(valid({ processId: "p1", shiftId: "s1", people: 1.5 })).toBe(false);
    expect(valid({ processId: "p1", shiftId: "s1", people: null })).toBe(true);
    // Os dois juntos contornariam a permissão de um deles.
    expect(valid({ processId: "p1", shiftId: "s1", people: 1, target: 5 })).toBe(false);
    expect(valid({ processId: "p1" })).toBe(false);
  });

  test("interpreta o texto digitado", () => {
    expect(parsePeople(" 12 ")).toBe(12);
    expect(parsePeople("0")).toBe(0);
    expect(parsePeople("")).toBeNull();
    for (const text of ["-1", "1,5", "abc", "100000"]) expect(parsePeople(text)).toBeUndefined();
  });
});

describe("escalas", () => {
  test("nome obrigatório e sem repetição", () => {
    expect(workShiftInputSchema.safeParse({ name: "  " }).success).toBe(false);
    expect(workShiftInputSchema.parse({ name: " 5x2 " })).toEqual({ name: "5x2", description: "" });
    expect(isShiftNameTaken(data.shifts, "12X36 manha")).toBe(true);
    expect(isShiftNameTaken(data.shifts, "12x36 Manhã", "s2")).toBe(false);
    expect(isShiftNameTaken(data.shifts, "5x2")).toBe(false);
  });
});

describe("acesso", () => {
  const people = { processId: "p1", shiftId: "s1", people: 1 };
  const target = { processId: "p1", target: 1 };

  test("recorta para os processos visíveis", () => {
    const scoped = scopeHeadcount(data, doc);
    expect(scoped.targets.map((row) => row.processId)).toEqual(["p1", "p2"]);
    expect(scoped.counts).toHaveLength(3);
    expect(scoped.shifts).toEqual(data.shifts);
  });

  test("objetivo e escalas só para admin, manager e gerente", () => {
    for (const role of ["admin", "manager", "gerente"] as const) {
      expect(headcountDenied(target, doc, access(role), true)).toBeNull();
      expect(panoramaPermissions(role).headcount.manageShifts).toBe(true);
    }
    for (const role of ["supervisor", "user"] as const) {
      expect(headcountDenied(people, doc, access(role), true)).toBeNull();
      expect(headcountDenied(target, doc, access(role), true)).toContain("objetivo");
      expect(panoramaPermissions(role).headcount.manageShifts).toBe(false);
    }
  });

  test("só quem gerencia escalas vincula ou desvincula", () => {
    const unlink = { ...people, people: null };
    for (const role of ["supervisor", "user"] as const) {
      expect(headcountDenied(people, doc, access(role), false)).toContain("vincular");
      expect(headcountDenied(unlink, doc, access(role), true)).toContain("desvincular");
    }
    expect(headcountDenied(people, doc, access("gerente"), false)).toBeNull();
    expect(headcountDenied(unlink, doc, access("gerente"), true)).toBeNull();
  });

  test("recusa processo só para visualizar ou fora do escopo", () => {
    expect(headcountDenied(people, doc, access("supervisor", ["a1"]), true)).toContain("visualizar");
    expect(headcountDenied({ ...people, processId: "px" }, doc, access("admin"), true)).toContain(
      "não encontrado",
    );
  });
});
