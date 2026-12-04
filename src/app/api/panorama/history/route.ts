import { getPanoramaAccess, scopeDocument } from "@/lib/panorama/server/access";
import { readPanoramaDocument } from "@/lib/panorama/server/data";
import { readDeleted, readEntityHistory } from "@/lib/panorama/server/history";

/**
 * Histórico de alterações (retenção em `CHANGE_HISTORY_DAYS`, padrão 30 dias).
 * - `?entity=action&id=A-039`: versões de uma ação.
 * - `?entity=action&deleted=1`: ações excluídas que ainda podem voltar.
 * Recortado pelo escopo do usuário (só processos que ele enxerga).
 */
export async function GET(request: Request) {
  const access = await getPanoramaAccess();
  if (!access) return Response.json({ error: "Não autenticado." }, { status: 401 });

  const params = new URL(request.url).searchParams;
  if (params.get("entity") !== "action") {
    return Response.json({ error: "Histórico disponível só para ações." }, { status: 400 });
  }

  const document = await readPanoramaDocument();
  const visible = scopeDocument(document, access);
  const processIds =
    access.scope === "all" ? null : new Set(visible.processes.map((item) => item.id));

  try {
    if (params.get("deleted")) {
      const existing = new Set(document.actions.map((action) => action.id));
      return Response.json({ entries: await readDeleted("action", existing, processIds) });
    }
    const id = params.get("id");
    if (!id) return Response.json({ error: "Informe a ação." }, { status: 400 });
    return Response.json({ entries: await readEntityHistory("action", id, processIds) });
  } catch (error) {
    // Ex.: migração do histórico ainda não aplicada neste banco.
    console.error("Erro ao ler o histórico:", error);
    return Response.json(
      { error: "Histórico indisponível no momento." },
      { status: 503 },
    );
  }
}
