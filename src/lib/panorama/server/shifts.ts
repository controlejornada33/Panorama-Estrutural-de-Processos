import "server-only";

import { prisma } from "@/lib/prisma";
import { isShiftNameTaken, workShiftCreateSchema } from "@/lib/panorama/headcount";
import { getPanoramaAccess } from "@/lib/panorama/server/access";
import { invalidateHeadcount } from "@/lib/panorama/server/data";
import { emitRealtimeEvent, type RealtimeChange } from "@/lib/realtime";

/** Resposta de recusa para quem não pode gerenciar escalas, ou `null`. */
export async function shiftsDenied(): Promise<Response | null> {
  const access = await getPanoramaAccess();
  if (!access) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!access.headcount.manageShifts) {
    return Response.json({ error: "Seu perfil não pode gerenciar escalas." }, { status: 403 });
  }
  return null;
}

/** Expira o cache e avisa as outras sessões. */
export function shiftsChanged(type: RealtimeChange, entityId: string) {
  invalidateHeadcount();
  emitRealtimeEvent({ topic: "headcount", type, entity: "shift", entityId });
}

/** Conflito entre gravações simultâneas (serialização ou chave repetida). */
function isWriteConflict(error: unknown) {
  const { code, cause } = (error ?? {}) as {
    code?: unknown;
    cause?: { kind?: unknown };
  };
  // No commit, o conflito chega direto do driver, sem o código do Prisma.
  return code === "P2034" || code === "P2002" || cause?.kind === "TransactionWriteConflict";
}

const MAX_ATTEMPTS = 3;

/**
 * Cria (sem `id`) ou edita uma escala. Idempotente: repetir a criação com o mesmo
 * `id` no corpo grava a mesma escala. A transação serializável impede que dois
 * envios simultâneos criem escalas com o mesmo nome.
 */
export async function saveShift(request: Request, id?: string): Promise<Response> {
  const denied = await shiftsDenied();
  if (denied) return denied;

  const parsed = workShiftCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: "Escala inválida.", issues: parsed.error.issues },
      { status: 400 },
    );
  }
  const { id: requestedId, ...data } = parsed.data;
  const shiftId = id ?? requestedId ?? crypto.randomUUID();

  const save = () =>
    prisma.$transaction(
      async (tx) => {
        const shifts = await tx.workShift.findMany();
        const exists = shifts.some((shift) => shift.id === shiftId);
        if (id && !exists) return "not-found" as const;
        if (isShiftNameTaken(shifts, data.name, shiftId)) return "name-taken" as const;
        const shift = exists
          ? await tx.workShift.update({ where: { id: shiftId }, data })
          : await tx.workShift.create({ data: { id: shiftId, ...data } });
        return { shift, created: !exists };
      },
      { isolationLevel: "Serializable" },
    );

  let result: Awaited<ReturnType<typeof save>> | undefined;
  for (let attempt = 1; result === undefined; attempt += 1) {
    try {
      result = await save();
    } catch (error) {
      if (!isWriteConflict(error)) throw error;
      if (attempt >= MAX_ATTEMPTS) {
        return Response.json(
          { error: "Outra pessoa salvou ao mesmo tempo. Tente novamente." },
          { status: 409 },
        );
      }
    }
  }

  if (result === "not-found") {
    return Response.json({ error: "Escala não encontrada." }, { status: 404 });
  }
  if (result === "name-taken") {
    return Response.json(
      { error: `Já existe uma escala chamada "${data.name}".` },
      { status: 409 },
    );
  }
  shiftsChanged(result.created ? "created" : "updated", shiftId);
  return Response.json(result.shift, { status: result.created ? 201 : 200 });
}
