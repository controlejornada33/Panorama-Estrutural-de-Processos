// Cache handler do Next.js ('use cache: remote') guardado no Redis.
//
// Contrato: node_modules/next/dist/docs/01-app/03-api-reference/05-config/
//           01-next-config-js/cacheHandlers.md
//
// - Entradas: `<prefixo>:entry:<cacheKey>` com TTL derivado de `expire`.
// - Tags invalidadas: hash `<prefixo>:tags` (tag -> {stale, expired}), lido uma
//   vez por request em refreshTags(), para que todas as instâncias saibam das
//   invalidações feitas pelas outras.
// - Qualquer falha do Redis vira "cache miss": a resposta vem do banco e a
//   requisição nunca quebra por causa do cache.
//
// Ativado em next.config.ts só quando REDIS_URL está definida.

// CommonJS de propósito: é o formato do contrato de cacheHandlers do Next.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createClient } = require("redis");

const PREFIX = `${process.env.REDIS_KEY_PREFIX || "panorama"}:next-cache`;
const ENTRY = (key) => `${PREFIX}:entry:${key}`;
const TAGS_KEY = `${PREFIX}:tags`;
/** Teto de segurança para o TTL (s), caso uma entrada venha com expire infinito. */
const MAX_TTL = Number(process.env.CACHE_MAX_TTL_SECONDS || 60 * 60 * 24);

let clientPromise = null;
let lastErrorLog = 0;

/** Timeout para conectar: falha do Redis vira cache miss, nunca trava a request. */
const CONNECT_TIMEOUT_MS = Number(process.env.REDIS_CONNECT_TIMEOUT_MS || 2_000);

function logError(message, error) {
  // Evita inundar o log quando o Redis está fora do ar.
  const now = Date.now();
  if (now - lastErrorLog < 30_000) return;
  lastErrorLog = now;
  console.warn(`[cache] ${message}:`, error?.message ?? error);
}

function hostnameOf(url) {
  try {
    return new URL(url).hostname || undefined;
  } catch {
    return undefined;
  }
}

/**
 * Rejeita se `promise` não resolver em `ms`. Usado para nunca ficar preso
 * esperando uma conexão que não termina (ex.: Redis fora do ar reconectando).
 */
function withTimeout(promise, ms, onTimeout) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      if (onTimeout) onTimeout();
      reject(new Error(`Timeout após ${ms}ms`));
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function getClient() {
  if (!process.env.REDIS_URL) return null;
  if (!clientPromise) {
    const redisUrl = process.env.REDIS_URL;
    const client = createClient({
      url: redisUrl,
      socket: {
        // Necessário em Redis TLS que roteia por SNI (ex.: rediss://...):
        // sem `servername`, a conexão falha com "ERR TLS SNI required".
        servername: hostnameOf(redisUrl),
        connectTimeout: 2_000,
        // Reconecta com espera crescente (até 5 s) sem derrubar o processo,
        // mas desiste da conexão inicial para virar cache miss.
        reconnectStrategy: (retries) =>
          retries < 3 ? Math.min(retries * 200, 1_000) : false,
      },
    });
    client.on("error", (error) => logError("Erro no Redis", error));
    clientPromise = withTimeout(
      client.connect(),
      CONNECT_TIMEOUT_MS,
      () => {
        try {
          client.destroy();
        } catch {
          // ignora
        }
      },
    )
      .then(() => client)
      .catch((error) => {
        logError("Não foi possível conectar ao Redis", error);
        try {
          client.destroy();
        } catch {
          // ignora
        }
        clientPromise = null;
        return null;
      });
  }
  const client = await clientPromise;
  return client && client.isReady ? client : null;
}

// Estado local das tags, sincronizado do Redis em refreshTags().
const localTags = new Map();

function tagState(tag) {
  return localTags.get(tag) ?? { stale: 0, expired: 0 };
}

function streamFromBytes(bytes) {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
}

// Leituras em andamento por chave: um get logo após o set espera o set terminar.
const pendingSets = new Map();

module.exports = {
  async get(cacheKey) {
    try {
      const pending = pendingSets.get(cacheKey);
      if (pending) await pending;

      const client = await getClient();
      if (!client) return undefined;

      const stored = await client.get(ENTRY(cacheKey));
      if (!stored) return undefined;

      const data = JSON.parse(stored);
      const now = Date.now();
      let revalidate = data.revalidate;

      for (const tag of data.tags) {
        const { stale, expired } = tagState(tag);
        // Invalidada de vez depois que a entrada foi criada: é um miss.
        if (expired > data.timestamp && expired <= now) return undefined;
        // Marcada como velha: serve e regenera em segundo plano.
        if (stale > data.timestamp) revalidate = -1;
      }

      return {
        value: streamFromBytes(Buffer.from(data.value, "base64")),
        tags: data.tags,
        stale: data.stale,
        timestamp: data.timestamp,
        expire: data.expire,
        revalidate,
      };
    } catch (error) {
      logError("Falha ao ler do cache", error);
      return undefined;
    }
  },

  async set(cacheKey, pendingEntry) {
    let resolvePending;
    pendingSets.set(
      cacheKey,
      new Promise((resolve) => {
        resolvePending = resolve;
      }),
    );

    try {
      const entry = await pendingEntry;
      // O stream só pode ser lido uma vez: guardamos os bytes, não o stream.
      const bytes = Buffer.from(await new Response(entry.value).arrayBuffer());

      const client = await getClient();
      if (!client) return;

      const ttl = Number.isFinite(entry.expire)
        ? Math.max(1, Math.min(Math.ceil(entry.expire), MAX_TTL))
        : MAX_TTL;

      await client.set(
        ENTRY(cacheKey),
        JSON.stringify({
          value: bytes.toString("base64"),
          tags: entry.tags,
          stale: entry.stale,
          timestamp: entry.timestamp,
          expire: entry.expire,
          revalidate: entry.revalidate,
        }),
        { EX: ttl },
      );
    } catch (error) {
      // Valor interrompido ou Redis indisponível: descarta (próxima vez recalcula).
      logError("Falha ao gravar no cache", error);
    } finally {
      resolvePending();
      pendingSets.delete(cacheKey);
    }
  },

  async refreshTags() {
    try {
      const client = await getClient();
      if (!client) return;
      const all = await client.hGetAll(TAGS_KEY);
      for (const [tag, raw] of Object.entries(all)) {
        try {
          localTags.set(tag, JSON.parse(raw));
        } catch {
          // Valor corrompido: ignora essa tag.
        }
      }
    } catch (error) {
      logError("Falha ao sincronizar tags", error);
    }
  },

  async getExpiration(tags) {
    const now = Date.now();
    return Math.max(
      0,
      ...tags.map((tag) => {
        const { expired } = tagState(tag);
        return expired <= now ? expired : 0;
      }),
    );
  },

  async updateTags(tags, durations) {
    const now = Date.now();
    const updates = {};
    for (const tag of tags) {
      const state = { ...tagState(tag) };
      if (durations) {
        // Fica velha agora e expira depois de `durations.expire` segundos.
        state.stale = now;
        if (durations.expire !== undefined) {
          state.expired = now + durations.expire * 1000;
        }
      } else {
        // Expira imediatamente.
        state.expired = now;
      }
      localTags.set(tag, state);
      updates[tag] = JSON.stringify(state);
    }

    try {
      const client = await getClient();
      if (client && Object.keys(updates).length > 0) {
        await client.hSet(TAGS_KEY, updates);
      }
    } catch (error) {
      logError("Falha ao registrar invalidação de tags", error);
    }
  },
};
