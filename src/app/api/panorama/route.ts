import { prisma } from "@/lib/prisma";
import { panoramaDataSchema } from "@/lib/panorama/schema";
import {
  editableScopeJson,
  getPanoramaAccess,
  mergeScopedDocument,
  restrictedAreaIds,
  sameDocument,
  scopeDocument,
  validateChanges,
  type PanoramaAccess,
  withSavedSteps,
} from "@/lib/panorama/server/access";
import {
  getPanoramaDocument,
  invalidateHeadcount,
  invalidatePanoramaDocument,
  readPanoramaDocument,
} from "@/lib/panorama/server/data";
import { duplicateDenied } from "@/lib/panorama/duplicates";
import { applySteps } from "@/lib/panorama/steps";
import type { PanoramaData } from "@/lib/panorama/types";
import { emitRealtimeEvent } from "@/lib/realtime";
import { recordDocumentChanges } from "@/lib/panorama/server/history";

/** Estado que a tela guarda: o recorte do usuário e a versão dele. */
function stateJson(document: PanoramaData, access: PanoramaAccess) {
  return {
    data: scopeDocument(document, access),
    // O que dá para editar dentro do recorte (null = tudo); o PUT revalida.
    editable: editableScopeJson(document, access),
    // Perfil atual no banco: a tela usa este, não o do cookie de sessão.
    role: access.role,
    updatedAt: document.updatedAt,
  };
}

/** Outra gravação chegou antes: nada é salvo e a tela recebe o estado atual. */
async function staleResponse(access: PanoramaAccess) {
  invalidatePanoramaDocument();
  return Response.json(
    {
      error:
        "Outra pessoa alterou os dados antes de você. A tela foi atualizada; refaça a alteração.",
      code: "stale",
      state: stateJson(await readPanoramaDocument(), access),
    },
    { status: 409 },
  );
}

class StaleDocumentError extends Error {}

function unauthorized() {
  return Response.json({ error: "Não autenticado." }, { status: 401 });
}

function forbidden(message: string) {
  return Response.json({ error: message }, { status: 403 });
}

export async function GET() {
  const access = await getPanoramaAccess();
  if (!access) return unauthorized();

  // Leitura com cache compartilhado (Redis quando configurado), recortada pelo
  // escopo do perfil (áreas e processos liberados no cadastro do usuário).
  const document = await getPanoramaDocument();
  return Response.json(stateJson(document, access));
}

export async function PUT(request: Request) {
  const access = await getPanoramaAccess();
  if (!access) return unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = panoramaDataSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Dados inválidos.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  // Permissões (RBAC do Better Auth) + escopo: compara com o que o usuário
  // enxergava e recusa qualquer alteração que o perfil não permite.
  const current = await readPanoramaDocument();
  const before = scopeDocument(current, access);
  const { baseUpdatedAt, ...sent } = parsed.data;
  const incoming = withSavedSteps(before, sent);
  if (baseUpdatedAt && baseUpdatedAt !== current.updatedAt) {
    // Reenvio de algo que já foi salvo (a resposta se perdeu): confirma sem regravar.
    const resent = { ...incoming, actions: incoming.actions.map(applySteps) };
    if (!sameDocument(before, resent)) return staleResponse(access);
    return Response.json({
      ...stateJson(current, access),
      savedVersion: current.updatedAt,
    });
  }
  const denied = validateChanges(before, incoming, access);
  if (denied) return forbidden(denied);

  const merged =
    access.scope === "all"
      ? incoming
      : mergeScopedDocument(current, before, incoming);
  // Com etapas, o % e a conclusão da ação são calculados por elas.
  const document = { ...merged, actions: merged.actions.map(applySteps) };
  // Cadastro repetido (duplo envio, outra aba): recusa sem gravar nada.
  const duplicate = duplicateDenied(current, document);
  if (duplicate) return Response.json({ error: duplicate }, { status: 409 });
  // Sempre maior que a versão anterior, mesmo no mesmo milissegundo.
  const currentVersion = new Date(current.updatedAt);
  const now = new Date(Math.max(Date.now(), currentVersion.getTime() + 1));

  // Supervisor limitado a processos específicos numa área: o processo que ele
  // cria ali passa a ficar liberado para ele (senão sumiria da tela).
  const restricted =
    access.scope === "all" ? new Set<string>() : restrictedAreaIds(current, access);
  const beforeProcessIds = new Set(before.processes.map((process) => process.id));
  const autoAssigned = incoming.processes
    .filter(
      (process) =>
        !beforeProcessIds.has(process.id) && restricted.has(process.areaId),
    )
    .map((process) => process.id);

  try {
    await prisma.$transaction(async (tx) => {
      // Troca a versão só se ela ainda for a que foi lida acima. A linha fica
      // travada até o fim: gravações simultâneas esperam e são recusadas.
      await tx.documentMeta.createMany({
        data: [{ id: "global", updatedAt: currentVersion }],
        skipDuplicates: true,
      });
      const { count } = await tx.documentMeta.updateMany({
        where: { id: "global", updatedAt: currentVersion },
        data: { updatedAt: now },
      });
      if (count === 0) throw new StaleDocumentError();

      // Substituição completa do documento.
      await tx.action.deleteMany();
      await tx.processDimension.deleteMany();
      await tx.process.deleteMany();
      await tx.area.deleteMany();

      await tx.area.createMany({
        data: document.areas.map((area, index) => ({
          id: area.id,
          name: area.name,
          color: area.color,
          order: index,
        })),
      });

      await tx.process.createMany({
        data: document.processes.map((process) => ({
          id: process.id,
          areaId: process.areaId,
          name: process.name,
          status: process.status,
          icon: process.icon,
          manager: process.manager,
          scope: process.scope,
          updatedAt: new Date(process.updatedAt),
        })),
      });

      await tx.processDimension.createMany({
        data: document.processes.flatMap((process) =>
          process.dimensions.map((dimension) => ({
            processId: process.id,
            dimension,
          })),
        ),
      });

      await tx.action.createMany({
        data: document.actions.map((action) => ({
          id: action.id,
          processId: action.processId,
          areaId: action.areaId,
          problem: action.problem,
          action: action.action,
          responsible: action.responsible,
          priority: action.priority,
          status: action.status,
          startDate: action.startDate,
          dueDate: action.dueDate,
          progress: action.progress,
          notes: action.notes,
          createdAt: new Date(action.createdAt),
        })),
      });

      // As etapas antigas saem em cascata com as ações.
      await tx.actionStep.createMany({
        data: document.actions.flatMap((action) =>
          action.steps.map((step, index) => ({
            id: step.id,
            actionId: action.id,
            title: step.title,
            responsible: step.responsible,
            dueDate: step.dueDate,
            done: step.done,
            notes: step.notes,
            order: index,
          })),
        ),
      });

      // Remove vínculos de usuários com áreas/processos que deixaram de existir.
      await tx.userArea.deleteMany({
        where: { areaId: { notIn: document.areas.map((area) => area.id) } },
      });
      await tx.userProcess.deleteMany({
        where: {
          processId: { notIn: document.processes.map((process) => process.id) },
        },
      });
      // Idem para os dados da aba Pessoas de processos excluídos.
      const removedProcesses = {
        where: {
          processId: { notIn: document.processes.map((process) => process.id) },
        },
      };
      await tx.processHeadcount.deleteMany(removedProcesses);
      await tx.processHeadcountTarget.deleteMany(removedProcesses);
      if (autoAssigned.length > 0) {
        await tx.userProcess.createMany({
          data: autoAssigned.map((processId) => ({
            userId: access.userId,
            processId,
          })),
          skipDuplicates: true,
        });
      }
    });
  } catch (error) {
    if (error instanceof StaleDocumentError) return staleResponse(access);
    console.error("Erro ao persistir panorama:", error);
    return Response.json(
      { error: "Não foi possível salvar. Verifique IDs e vínculos." },
      { status: 400 },
    );
  }

  // Histórico de alterações (antes/depois por item), para consultar e restaurar.
  await recordDocumentChanges(
    current,
    document,
    { userId: access.userId, userName: access.userName ?? "" },
    now,
  );

  // Expira o cache na hora e responde com o que acabou de ser salvo.
  invalidatePanoramaDocument();
  invalidateHeadcount();
  // Notifica outras sessões/instâncias em tempo real.
  emitRealtimeEvent({ topic: "panorama", type: "updated", entity: "document" });
  const savedDocument = await readPanoramaDocument();
  const savedAccess = {
    ...access,
    processIds: new Set([...access.processIds, ...autoAssigned]),
  };
  return Response.json({
    ...stateJson(savedDocument, savedAccess),
    // Versão desta gravação; `updatedAt` pode já ser de outra, feita em seguida.
    savedVersion: now.toISOString(),
  });
}
