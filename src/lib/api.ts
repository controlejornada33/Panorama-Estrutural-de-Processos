/**
 * Acesso à API do app a partir do cliente (web e desktop).
 *
 * - Web (Vercel/dev): a API está na mesma origem; caminhos relativos e cookies.
 * - Desktop (Tauri, export estático): não há servidor no app; a API é a deploy
 *   web em `NEXT_PUBLIC_API_URL` e a sessão vai como `Authorization: Bearer`
 *   (cookies cross-site não são confiáveis no WebView do Tauri).
 */

export const IS_TAURI = process.env.NEXT_PUBLIC_TAURI === "1";

/** Origem da API; vazio = mesma origem da página. */
export const API_BASE_URL = IS_TAURI
  ? (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "")
  : "";

/** Usa token bearer quando a API está em outra origem (app desktop empacotado). */
export const USE_BEARER_AUTH = API_BASE_URL !== "";

const TOKEN_KEY = "panorama.auth-token";

export function getAuthToken(): string | null {
  if (!USE_BEARER_AUTH || typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string) {
  if (!USE_BEARER_AUTH || typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearAuthToken() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
}

/** `/api/...` → URL absoluta da API no desktop; inalterado na web. */
export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

/** `fetch` para a API do app, com o token de sessão no desktop. */
export function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = getAuthToken();
  if (!token) return fetch(apiUrl(path), init);

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return fetch(apiUrl(path), { ...init, headers });
}
