import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { subscribeRealtime, type RealtimeEvent } from "@/lib/realtime";

function unauthorized() {
  return Response.json({ error: "Não autenticado." }, { status: 401 });
}

/**
 * SSE (Server-Sent Events) para atualização em tempo real.
 * Eventos: `panorama`, `panorama-meta`, `headcount`, `users`.
 */
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return unauthorized();

  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let heartbeat: NodeJS.Timeout | null = null;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: RealtimeEvent) => {
        try {
          controller.enqueue(
            encoder.encode(
              `id: ${event.id}\nevent: message\ndata: ${JSON.stringify(event)}\n\n`,
            ),
          );
        } catch {
          // Cliente desconectou: limpa na abort signal.
        }
      };

      controller.enqueue(encoder.encode(`retry: 1000\n\n`));
      unsubscribe = await subscribeRealtime(send);

      // Só depois de assinar: ao reconectar, o cliente busca os dados no `ready` e
      // nenhuma alteração se perde entre a busca e a assinatura.
      try {
        controller.enqueue(encoder.encode(`event: ready\ndata: {"ok":true}\n\n`));
      } catch {
        // Cliente saiu durante a assinatura: `cancel` já rodou, limpa aqui.
        unsubscribe();
        return;
      }

      heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: keep-alive\n\n`));
        } catch {
          // ignora
        }
      }, 15_000);

      request.signal.addEventListener("abort", () => {
        if (heartbeat) clearInterval(heartbeat);
        unsubscribe?.();
        try {
          controller.close();
        } catch {
          // já fechado
        }
      });
    },
    cancel() {
      if (heartbeat) clearInterval(heartbeat);
      unsubscribe?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
