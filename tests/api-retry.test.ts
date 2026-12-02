import { afterEach, expect, test } from "bun:test";
import { ApiError, apiSave, shouldRetryRead } from "@/lib/api";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** Responde na ordem dada; `null` = falha de rede. Devolve o contador de chamadas. */
function fakeFetch(statuses: (number | null)[]) {
  const calls = { count: 0 };
  globalThis.fetch = (async () => {
    const status = statuses[calls.count++];
    if (status === null) throw new TypeError("rede");
    return new Response(null, { status });
  }) as unknown as typeof fetch;
  return calls;
}

const save = () => apiSave("/x", { method: "PUT" }, [0, 0, 0]);

test("gravação repete rede e servidor indisponível", async () => {
  const calls = fakeFetch([null, 503, 200]);
  expect((await save()).status).toBe(200);
  expect(calls.count).toBe(3);
});

test("gravação desiste após 3 novas tentativas", async () => {
  const calls = fakeFetch([503, 503, 503, 503]);
  expect((await save()).status).toBe(503);
  expect(calls.count).toBe(4);
  fakeFetch([null, null, null, null]);
  expect(save()).rejects.toThrow("rede");
});

test("gravação não repete recusas nem erro 500", async () => {
  for (const status of [400, 403, 409, 500]) {
    const calls = fakeFetch([status]);
    expect((await save()).status).toBe(status);
    expect(calls.count).toBe(1);
  }
});

test("leitura não repete 4xx e espera o servidor acordar", () => {
  for (const status of [401, 403, 404]) {
    expect(shouldRetryRead(0, new ApiError("", status))).toBe(false);
  }
  expect(shouldRetryRead(5, new ApiError("", 503))).toBe(true);
  expect(shouldRetryRead(6, new TypeError("rede"))).toBe(false);
  expect(shouldRetryRead(3, new ApiError("", 500))).toBe(false);
});
