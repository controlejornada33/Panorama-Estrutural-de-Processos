import { EventEmitter } from "node:events";
import { getRedis, REDIS_PREFIX } from "@/lib/redis";

/**
 * Eventos em tempo real compartilhados.
 *
 * - Em uma única instância, usa um EventEmitter local.
 * - Com REDIS_URL, publica/subscreve no Redis para instâncias diferentes
 *   receberem o mesmo evento.
 * - Falha do Redis nunca quebra a gravação nem o evento local.
 */

export type RealtimeTopic = "panorama" | "panorama-meta" | "headcount" | "users";
export type RealtimeChange = "created" | "updated" | "deleted" | "changed";

export type RealtimeEvent = {
  id: string;
  topic: RealtimeTopic;
  type: RealtimeChange;
  updatedAt: string;
  entity?: string;
  entityId?: string;
};

export type RealtimeEventInput = {
  topic: RealtimeTopic;
  type: RealtimeChange;
  entity?: string;
  entityId?: string;
};

const EVENT = "event";
const REDIS_CHANNEL = `${REDIS_PREFIX}:events`;
const REDIS_TIMEOUT_MS = Number(process.env.REALTIME_REDIS_TIMEOUT_MS || 2_000);

const globalForRealtime = globalThis as unknown as {
  realtimeEmitter?: EventEmitter;
};

const emitter = globalForRealtime.realtimeEmitter ?? new EventEmitter();
emitter.setMaxListeners(0);
globalForRealtime.realtimeEmitter = emitter;

function randomId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  return Promise.race([promise.catch(() => null), timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

/** Emite evento local + publica no Redis quando disponível. Não bloqueia a gravação. */
export function emitRealtimeEvent(input: RealtimeEventInput): RealtimeEvent {
  const event: RealtimeEvent = {
    id: randomId(),
    updatedAt: new Date().toISOString(),
    ...input,
  };

  emitter.emit(EVENT, event);

  void (async () => {
    try {
      const redis = await withTimeout(getRedis(), REDIS_TIMEOUT_MS);
      if (redis) await redis.publish(REDIS_CHANNEL, JSON.stringify(event));
    } catch {
      // Redis fora do ar: evento local segue; nunca quebra a mutação.
    }
  })();

  return event;
}

export async function subscribeRealtime(
  listener: (event: RealtimeEvent) => void,
): Promise<() => void> {
  // Evita duplicar eventos locais também recebidos pelo Redis.
  const seen = new Set<string>();
  const wrapped = (event: RealtimeEvent) => {
    if (seen.has(event.id)) return;
    seen.add(event.id);
    if (seen.size > 1_000) seen.clear();
    listener(event);
  };

  emitter.on(EVENT, wrapped);

  let closeRedis: () => Promise<void> = async () => {};

  try {
    const redis = await withTimeout(getRedis(), REDIS_TIMEOUT_MS);
    if (redis) {
      const subscriber = redis.duplicate();
      const connected = await withTimeout(
        subscriber.connect(),
        REDIS_TIMEOUT_MS,
      );
      if (connected === null) {
        subscriber.destroy();
        throw new Error("Timeout conectando subscriber Redis");
      }
      const subscribed = await withTimeout(
        subscriber.subscribe(REDIS_CHANNEL, (message: string) => {
          try {
            wrapped(JSON.parse(message) as RealtimeEvent);
          } catch {
            // Mensagem inválida no Redis: ignora.
          }
        }),
        REDIS_TIMEOUT_MS,
      );
      if (subscribed === null) {
        subscriber.destroy();
        throw new Error("Timeout subscrevendo canal Redis");
      }

      closeRedis = async () => {
        try {
          await subscriber.unsubscribe(REDIS_CHANNEL);
          await subscriber.quit();
        } catch {
          try {
            subscriber.destroy();
          } catch {
            // ignora
          }
        }
      };
    }
  } catch {
    // Sem Redis, evento local já funciona.
  }

  return () => {
    emitter.off(EVENT, wrapped);
    void closeRedis();
  };
}
