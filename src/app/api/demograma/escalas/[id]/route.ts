import { prisma } from "@/lib/prisma";
import { saveShift, shiftsChanged, shiftsDenied } from "@/lib/panorama/server/shifts";

type Context = { params: Promise<{ id: string }> };

/** Edita a escala. */
export async function PUT(request: Request, { params }: Context) {
  return saveShift(request, (await params).id);
}

/** Exclui a escala e as pessoas lançadas nela (em cascata). */
export async function DELETE(_request: Request, { params }: Context) {
  const denied = await shiftsDenied();
  if (denied) return denied;

  const { id } = await params;
  await prisma.workShift.deleteMany({ where: { id } });
  shiftsChanged("deleted", id);
  return Response.json({ ok: true });
}
