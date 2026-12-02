/**
 * Origens do app desktop (Tauri 2): o WebView carrega o export estático pelo
 * protocolo interno — `tauri://localhost` (macOS/Linux) e
 * `http(s)://tauri.localhost` (Windows). Usadas no CORS (`src/proxy.ts`) e em
 * `trustedOrigins` do Better Auth (`src/lib/auth.ts`).
 */
export const DESKTOP_ORIGINS = [
  "tauri://localhost",
  "http://tauri.localhost",
  "https://tauri.localhost",
];
