import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { DESKTOP_ORIGINS } from "@/lib/desktop-origins";

/**
 * CORS para o app desktop (Tauri): a página roda em `tauri://localhost` /
 * `http(s)://tauri.localhost` e chama esta deploy com `Authorization: Bearer`.
 * Sem cookies cross-site, então não há `Allow-Credentials`. O token novo vem em
 * `set-auth-token`, que precisa ficar visível ao cliente.
 */
const CORS_HEADERS = {
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Accept",
  "Access-Control-Expose-Headers": "set-auth-token",
  "Access-Control-Max-Age": "600",
  Vary: "Origin",
};

function handleApi(request: NextRequest) {
  const origin = request.headers.get("origin") ?? "";
  if (!DESKTOP_ORIGINS.includes(origin)) return NextResponse.next();

  const headers = { "Access-Control-Allow-Origin": origin, ...CORS_HEADERS };
  if (request.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers });
  }

  const response = NextResponse.next();
  for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
  return response;
}

// Next.js 16: o middleware foi renomeado para "proxy" (runtime Node.js).
// Redireciona rotas protegidas com base no cookie de sessão antes do carregamento da página.
// Não existe no app desktop (export estático): lá o `SessionGate` faz esse papel.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/api/")) return handleApi(request);

  const isProtectedRoute =
    pathname.startsWith("/admin") || pathname.startsWith("/user");

  if (isProtectedRoute && !getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/user/:path*", "/api/:path*"],
};
