import { createAuthClient } from "better-auth/react";
import { adminClient } from "better-auth/client/plugins";
import { ac, roles } from "@/lib/permissions";
import {
  API_BASE_URL,
  getAuthToken,
  setAuthToken,
  USE_BEARER_AUTH,
} from "@/lib/api";

// Web: sem baseURL explícita, o Better Auth usa a origem atual da página
// (evita CORS "Failed to fetch" quando o app roda em outro host/porta).
// Desktop (Tauri): a API é a deploy web e a sessão vai por token bearer,
// recebido no header `set-auth-token` (plugin `bearer()` no servidor).
export const authClient = createAuthClient({
  ...(USE_BEARER_AUTH
    ? {
        baseURL: API_BASE_URL,
        fetchOptions: {
          // O padrão do Better Auth é "include", que o WebView bloqueia sem
          // `Access-Control-Allow-Credentials` (o CORS do `proxy.ts` não usa cookies).
          credentials: "omit" as const,
          auth: { type: "Bearer" as const, token: () => getAuthToken() ?? "" },
          onSuccess: (context: { response: Response }) => {
            const token = context.response.headers.get("set-auth-token");
            if (token) setAuthToken(token);
          },
        },
      }
    : {}),
  plugins: [adminClient({ ac, roles })],
});

export const { signIn, signOut, useSession } = authClient;
