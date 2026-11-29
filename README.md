# Panorama-Estrutural-de-Processos

Stack instalada com **Bun**:

- **Next.js 16** (App Router, TypeScript, Tailwind CSS 4)
- **shadcn/ui** (componentes em `src/components/ui`)
- **TanStack Query 5** (provider em `src/app/providers.tsx`; usado no admin para
  listar usuários)
- **Better Auth 1.7** (e-mail/senha, somente admin cria contas) com Prisma
- **Zod 4** (validação dos formulários em `src/lib/validation/auth.ts`)
- **Prisma 7** + SQLite (adapter libSQL, ideal para Bun)

## Como executar

```bash
bun install
bun run dev
```

Abra [http://localhost:3000](http://localhost:3000).

## Variáveis de ambiente (`.env`)

```env
DATABASE_URL="file:./dev.db"
BETTER_AUTH_SECRET="gere-com-openssl-rand-base64-32"
BETTER_AUTH_URL="http://localhost:3000"
ADMIN_EMAIL="admin@panorama.local"
ADMIN_PASSWORD="senha-forte-gerada"
ADMIN_NAME="Administrador"
```

O `.env` é ignorado pelo Git. Em produção, troque o secret e defina as URLs corretas.

## Banco de dados e autenticação

```bash
bun run db:migrate      # aplica migrations (cria prisma/dev.db na primeira vez)
bun run db:generate     # gera o Prisma Client em src/generated/prisma
bun run db:studio       # explorar o banco
bun run db:seed         # cria/promove o usuário admin (idempotente)
bun run auth:generate   # gera/atualiza os modelos do Better Auth no schema
bun run auth:check      # valida o schema contra o Prisma Client
```

### Admin e criação de contas

O cadastro público está desabilitado (`emailAndPassword.disableSignUp`). O seed
`prisma/seed.ts` cria o primeiro usuário com `role: "admin"` usando as variáveis
`ADMIN_*` e `auth.api.createUser`. Executá-lo novamente garante/promove esse
e-mail a admin **e** sincroniza a senha com `ADMIN_PASSWORD` (a senha fica na
tabela `account`, não em `user`). A senha inicial está no `.env`.

Somente um admin autenticado pode gerenciar contas (rotas protegidas no
servidor pelo role `admin`, via `requireAdmin()`):

- `/admin` — tela com a lista de usuários (nome, e-mail, perfil), botão
  **Registrar usuário** e atualização da lista.
- `/admin/novo-usuario` — tela de registro de usuário; a conta é criada como
  perfil comum (`role: "user"`) e senha inicial.
- API `POST /api/auth/admin/create-user` — exige sessão com permissão `user:create`.
- API `POST /api/auth/admin/set-user-password` — exige sessão com permissão
  `user:set-password`.

Na lista de usuários, o botão **Alterar senha** abre um **dialog** com nova
senha e confirmação. A validação usa `changePasswordSchema` (Zod) e a
alteração é feita pelo plugin `admin()` do Better Auth. O registro de usuário
usa `createUserSchema` (Zod).

Rotas de autenticação: `/api/auth/[...all]` (ex.: `GET /api/auth/ok`).
Páginas: `/sign-in`, `/admin`, `/admin/novo-usuario`, `/user/dashboard`.
A home usa o hook `useSession` do Better Auth, com fallback para carregamento e
tratamento de erro. A leitura autenticada no servidor usa a DAL com
`React cache` (`getSession`).

### Rotas de proteção

- `/admin/:path*` e `/user/:path*` são redirecionadas para `/sign-in` quando não
  existem cookie de sessão.
- `/admin` valida sessão e permissão no servidor (`requireAdmin`).
- `/user/dashboard` valida sessão no servidor (`requireUser`).
- Layouts não são usados como barreira exclusiva de autenticação; o check deve
  continuar perto da rota/componente que depende da sessão.

## Panorama: dados globais e migração para PostgreSQL

As telas `/user/panorama`, `/user/dashboard`, `/user/plano-de-acao` e
`/user/areas` usam **um único documento compartilhado** por todos os usuários
autenticados — não há mais `localStorage`, seed nem vínculo com `User`. Os dados
ficam em tabelas relacionais (`area`, `process`, `process_dimension`, `action`),
com status, prioridade e dimensões em colunas próprias. A API `GET/PUT
/api/panorama` exige sessão, mas o conteúdo é o mesmo para qualquer usuário.

Para trocar SQLite por PostgreSQL:

```bash
# 1. altere DATABASE_URL para postgresql://... no .env
# 2. altere `provider` em prisma/schema.prisma para "postgresql"
bun run db:generate
bunx prisma migrate deploy   # ou: bunx prisma migrate dev --name init_postgres
bun run build
```

`src/lib/prisma.ts` já escolhe o adaptador correto pela URL
(`@prisma/adapter-libsql` para `file:`, `@prisma/adapter-pg` para `postgres://`).
Nenhuma query da API precisa mudar. As migrations atuais foram escritas em SQL
SQLite; ao usar Postgres pela primeira vez, gere a migration inicial com
`prisma migrate dev` (o banco novo começa vazio, sem seed).

## Outros comandos

```bash
bun run build
bun run lint
bun run test      # testes de integração e validação Zod (seed, admin, sessão, CSRF)
```

O cliente Better Auth usa a origem atual da página (`createAuthClient()` sem
`baseURL` fixo), evitando falhas de CORS/`Failed to fetch` quando o app é
aberto em outro host ou porta.

### GitHub Codespaces

Nenhuma configuração extra é necessária: o servidor detecta automaticamente
`CODESPACE_NAME` e `GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN` e confia na URL
encaminhada `https://<codespace>-<porta>.<domínio>` (por exemplo
`https://meu-codespace-3000.app.github.dev`). O `baseURL` do Better Auth passa
a ser essa URL pública, por isso os cookies são emitidos com `Secure`.
`localhost`/`127.0.0.1` continuam funcionando para acesso local, tanto em
`http://` quanto em `https://` (ex.: `https://localhost:3000`, usado pelo
port-forward do Codespace).
