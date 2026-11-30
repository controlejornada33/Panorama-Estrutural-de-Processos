import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin } from "better-auth/plugins/admin";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/prisma";
import { rateLimitStorage } from "@/lib/rate-limit-storage";
import { emitRealtimeEvent } from "@/lib/realtime";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import {
  ac,
  ASSIGNABLE_ROLES,
  DEFAULT_ROLE,
  roles,
  toAppRole,
} from "@/lib/permissions";

// Na Vercel, as variáveis de sistema abaixo são definidas automaticamente
// (https://vercel.com/docs/environment-variables/system-environment-variables).
// Elas permitem login em produção e em cada deploy de preview sem configurar
// uma URL por deploy.
const vercelEnv = process.env.VERCEL_ENV; // "production" | "preview" | "development"
const vercelOrigins = [
  process.env.VERCEL_URL, // URL única deste deploy
  process.env.VERCEL_BRANCH_URL, // URL fixa da branch (previews)
  process.env.VERCEL_PROJECT_PRODUCTION_URL, // domínio de produção
]
  .filter((host): host is string => Boolean(host))
  .map((host) => `https://${host}`);

// Em preview, a URL base é a do próprio deploy; em produção, BETTER_AUTH_URL
// (ou o domínio de produção da Vercel, se ela não for definida).
const vercelBaseURL =
  vercelEnv === "preview"
    ? vercelOrigins[1] ?? vercelOrigins[0]
    : process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined;

const configuredOrigin =
  (vercelEnv === "preview" ? vercelBaseURL : process.env.BETTER_AUTH_URL) ??
  process.env.BETTER_AUTH_URL ??
  vercelBaseURL ??
  "http://localhost:3000";

// No GitHub Codespace o browser acessa https://<name>-<porta>.<domínio>,
// não http://localhost:<porta>. O Better Auth precisa confiar nessa origem.
const codespaceName = process.env.CODESPACE_NAME;
const codespaceDomain = process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN;
const port =
  process.env.PORT ??
  (() => {
    try {
      return new URL(configuredOrigin).port || "3000";
    } catch {
      return "3000";
    }
  })();
const codespaceOrigin =
  codespaceName && codespaceDomain
    ? `https://${codespaceName}-${port}.${codespaceDomain}`
    : null;

function isCodespaceOrigin(origin: string) {
  if (!codespaceName || !codespaceDomain) return false;
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:") return false;
    const suffix = `.${codespaceDomain}`;
    if (!url.hostname.endsWith(suffix)) return false;
    const label = url.hostname.slice(0, -suffix.length);
    const prefix = `${codespaceName}-`;
    return label.startsWith(prefix) && /^\d+$/.test(label.slice(prefix.length));
  } catch {
    return false;
  }
}

const localOrigins = (() => {
  try {
    const url = new URL(configuredOrigin);
    const suffix = url.port ? `:${url.port}` : "";
    return [
      `http://localhost${suffix}`,
      `https://localhost${suffix}`,
      `http://127.0.0.1${suffix}`,
      `https://127.0.0.1${suffix}`,
    ];
  } catch {
    return [];
  }
})();

const devOrigins =
  process.env.NODE_ENV === "production"
    ? []
    : [
        "http://localhost:3000",
        "https://localhost:3000",
        "http://127.0.0.1:3000",
        "https://127.0.0.1:3000",
        "http://localhost:3001",
        "https://localhost:3001",
        "http://127.0.0.1:3001",
        "https://127.0.0.1:3001",
      ];

export const auth = betterAuth({
  appName: "Panorama Estrutural de Processos",
  // Usa a URL pública do Codespace quando disponível (cookies Secure e redirects corretos).
  baseURL: codespaceOrigin ?? configuredOrigin,
  database: prismaAdapter(prisma, {
    // Acompanha o banco escolhido em DATABASE_URL (mesma regra de src/lib/prisma.ts).
    provider: /^postgres(?:ql)?:\/\//i.test(process.env.DATABASE_URL ?? "")
      ? "postgresql"
      : "sqlite",
  }),
  emailAndPassword: {
    enabled: true,
    // Cadastro público desabilitado: somente o admin cria contas.
    disableSignUp: true,
    minPasswordLength: 8,
  },
  hooks: {
    // Quem não é admin (ex.: manager) registra usuários só com os perfis
    // permitidos e não troca o perfil de contas existentes.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/admin/create-user" && ctx.path !== "/admin/set-role") return;
      const session = await getSessionFromCtx(ctx);
      if (!session) return; // o próprio endpoint responde 401
      // Perfil atual no banco (o cookie de sessão pode estar desatualizado).
      const current = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { role: true },
      });
      const role = toAppRole(current?.role);
      if (role === "admin") return;
      if (ctx.path === "/admin/set-role") {
        throw new APIError("FORBIDDEN", {
          message: "Somente administradores alteram o perfil de usuários.",
        });
      }
      const body = (ctx.body ?? {}) as { role?: unknown; data?: { role?: unknown } };
      const requested = body.role ?? body.data?.role ?? DEFAULT_ROLE;
      const list = (Array.isArray(requested) ? requested : String(requested).split(","))
        .map((item) => String(item).trim());
      const allowed = ASSIGNABLE_ROLES[role];
      if (list.some((item) => !allowed.includes(item as never))) {
        throw new APIError("FORBIDDEN", {
          message: "Seu perfil não pode registrar usuários com esse perfil.",
        });
      }
    }),
  },
  // Atualização em tempo real para outras sessões quando um usuário é criado/editado.
  databaseHooks: {
    user: {
      create: {
        after: async (user: { id?: string }) => {
          emitRealtimeEvent({
            topic: "users",
            type: "created",
            entity: "user",
            entityId: user.id,
          });
        },
      },
      update: {
        after: async (user: { id?: string }) => {
          emitRealtimeEvent({
            topic: "users",
            type: "updated",
            entity: "user",
            entityId: user.id,
          });
        },
      },
      delete: {
        after: async () => {
          emitRealtimeEvent({
            topic: "users",
            type: "deleted",
            entity: "user",
          });
        },
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    freshAge: 60 * 60,
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
      // JWE: dados de sessão criptografados no cookie.
      strategy: "jwe",
    },
  },
  rateLimit: {
    enabled: true,
    // Redis quando REDIS_URL existe (limite vale para todas as instâncias);
    // senão, contador em memória por instância.
    customStorage: rateLimitStorage,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/admin/create-user": { window: 60, max: 10 },
      "/admin/set-user-password": { window: 60, max: 10 },
    },
  },
  advanced: {
    disableCSRFCheck: false,
    useSecureCookies: process.env.NODE_ENV === "production",
    ipAddress: {
      ipAddressHeaders: ["x-forwarded-for", "x-real-ip"],
      ipv6Subnet: 64,
    },
  },
  trustedOrigins: async (request) => {
    const origins = Array.from(
      new Set([
        configuredOrigin,
        ...vercelOrigins,
        ...localOrigins,
        ...devOrigins,
        ...(process.env.BETTER_AUTH_TRUSTED_ORIGINS?.split(",").filter(Boolean) ??
          []),
      ]),
    );
    const origin = request?.headers.get("origin");
    if (origin && isCodespaceOrigin(origin)) origins.push(origin);
    return origins;
  },
  plugins: [
    admin({
      // Perfis e permissões definidos em src/lib/permissions.ts.
      ac,
      roles,
      defaultRole: DEFAULT_ROLE,
      adminRoles: ["admin"],
    }),
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
