import "server-only";

import { prisma } from "@/lib/prisma";
import { isShiftNameTaken, workShiftInputSchema } from "@/lib/panorama/headcount";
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

/** Cria (sem `id`) ou edita uma escala. */
export async function saveShift(request: Request, id?: string): Promise<Response> {
  const denied = await shiftsDenied();
  if (denied) return denied;

  const parsed = workShiftInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: "Escala inválida.", issues: parsed.error.issues },
      { status: 400 },
    );
  }
  const shifts = await prisma.workShift.findMany();
  if (id && !shifts.some((shift) => shift.id === id)) {
    return Response.json({ error: "Escala não encontrada." }, { status: 404 });
  }
  if (isShiftNameTaken(shifts, parsed.data.name, id)) {
    return Response.json(
      { error: `Já existe uma escala chamada "${parsed.data.name}".` },
      { status: 409 },
    );
  }

  const shift = id
    ? await prisma.workShift.update({ where: { id }, data: parsed.data })
    : await prisma.workShift.create({ data: { id: crypto.randomUUID(), ...parsed.data } });
  shiftsChanged(id ? "updated" : "created", shift.id);
  return Response.json(shift, { status: id ? 200 : 201 });
}
