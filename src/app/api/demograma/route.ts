import { prisma } from "@/lib/prisma";
import {
  headcountChangeSchema,
  headcountDenied,
  scopeHeadcount,
} from "@/lib/panorama/headcount";
import { getPanoramaAccess, scopeDocument } from "@/lib/panorama/server/access";
import {
  getHeadcount,
  getPanoramaDocument,
  invalidateHeadcount,
  readPanoramaDocument,
} from "@/lib/panorama/server/data";
import { emitRealtimeEvent } from "@/lib/realtime";

function unauthorized() {
  return Response.json({ error: "Não autenticado." }, { status: 401 });
}

export async function GET() {
  const access = await getPanoramaAccess();
  if (!access) return unauthorized();

  const [data, document] = await Promise.all([getHeadcount(), getPanoramaDocument()]);
  return Response.json(scopeHeadcount(data, scopeDocument(document, access)));
}

/** Salva um campo da grade: o objetivo do processo ou as pessoas (e o vínculo) de uma escala. */
export async function PUT(request: Request) {
  const access = await getPanoramaAccess();
  if (!access) return unauthorized();

  const parsed = headcountChangeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: "Dados inválidos.", issues: parsed.error.issues },
      { status: 400 },
    );
  }
  const change = parsed.data;

  const visible = scopeDocument(await readPanoramaDocument(), access);
  const linked =
    "shiftId" in change &&
    (await prisma.processHeadcount.count({
      where: { processId: change.processId, shiftId: change.shiftId },
    })) > 0;
  const denied = headcountDenied(change, visible, access, linked);
  if (denied) return Response.json({ error: denied }, { status: 403 });

  const { processId } = change;
  try {
    if ("target" in change) {
      if (change.target === null) {
        await prisma.processHeadcountTarget.deleteMany({ where: { processId } });
      } else {
        await prisma.processHeadcountTarget.upsert({
          where: { processId },
          create: { processId, target: change.target },
          update: { target: change.target },
        });
      }
    } else {
      const { shiftId, people } = change;
      if (people === null) {
        await prisma.processHeadcount.deleteMany({ where: { processId, shiftId } });
      } else {
        await prisma.processHeadcount.upsert({
          where: { processId_shiftId: { processId, shiftId } },
          create: { processId, shiftId, people },
          update: { people },
        });
      }
    }
  } catch (error) {
    console.error("Erro ao salvar o quadro de pessoas:", error);
    return Response.json(
      { error: "Não foi possível salvar. A escala pode ter sido excluída." },
      { status: 400 },
    );
  }

  invalidateHeadcount();
  emitRealtimeEvent({ topic: "headcount", type: "updated", entityId: processId });
  return Response.json({ ok: true });
}
