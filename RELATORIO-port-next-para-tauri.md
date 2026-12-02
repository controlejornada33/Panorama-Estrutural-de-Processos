# Relatório: port de Next.js para desktop com Tauri 2

> Como foi feito no **Flamus** (`apps/web` + `apps/desktop`) e uma receita para replicar em outro projeto.
> Documento pensado para ser entregue a outro agente (Claude) junto com o repositório de destino.

---

## 1. Resumo executivo

Não houve "reescrita do Next em outra tecnologia". O que existe é:

1. **O Next.js continua sendo o frontend** (React, App Router, next-intl etc.).
2. **O Tauri é uma casca nativa** em Rust que abre uma WebView do sistema e carrega esse frontend.
3. **Em dev**, a WebView aponta para o dev server do Next (`http://localhost:3000`) — HMR normal.
4. **Em produção**, o Next é compilado com `output: 'export'` (site estático), a pasta `out/` é embutida no binário e servida pela própria WebView — **não existe Node.js rodando no app**.
5. **Backend/API permanece remoto** (em dev, `http://localhost:4000`). O app desktop é um cliente, não um servidor.

```
DEV
  bun desktop:dev
    └─ tauri dev ── espera/sobe :3000 ──> WebView http://localhost:3000
                                            ├─ Next dev (HMR)
                                            └─ chamadas à API :4000

PROD
  tauri build
    ├─ beforeBuildCommand: next build  (TAURI_ENV_PLATFORM definido)
    │     └─ output: 'export' ──> apps/web/out/
    ├─ frontendDist: ../../web/out  ──> assets embutidos no binário
    └─ WebView carrega assets locais ──> chamadas diretas à API
```

**Consequência central:** ao virar estático, o app perde tudo que dependia de servidor Next — SSR, API routes, rewrites/redirects, middleware/proxy, ISR, otimização de imagem. O plano precisa assumir isso desde o início.

---

## 2. Modelo mental e decisão de arquitetura

### 2.1 Três abordagens possíveis

| Abordagem | Como funciona | Prós | Contras |
|---|---|---|---|
| **A. Static export embutido** (o que o Flamus usa) | `next build` com `output: 'export'`, `out/` embutido no binário | App real, abre offline, instalável, sem depender de URL pública | Sem SSR/middleware/API routes; envs assadas no build; API precisa de CORS/cookies |
| B. WebView remoto | Tauri aponta para uma URL hospedada (`devUrl`/`frontendDist` remoto) | Implementação trivial, um deploy só | Exige internet, não é "app de desktop", offline quebrado, webview remoto é risco de segurança |
| C. Next standalone como sidecar | Rodar o server Next junto do app | Mantém SSR/API routes | Complexo (processo filho, porta, distribuição, updates), foge do objetivo |

**Recomendação:** abordagem **A** para um app de verdade. Use B só para protótipo/validação rápida.

### 2.2 O que o Tauri agrega de fato

- Janela nativa, instalador (MSI/NSIS, DMG, AppImage/deb).
- Ícone na bandeja (tray) com menu.
- Comportamento "fechar = esconder" (app continua no tray).
- Acesso a APIs nativas via comandos Rust e plugins (opener, updater, deep link, notificações, autostart…).
- Tamanho muito menor que Electron (usa WebView2/WebKitGTK/WKWebView do sistema).

---

## 3. Pré-requisitos

- **Rust** (`rustup`, toolchain stable) + linker C++ da plataforma.
- **Bun** (o repo usa Bun; Node também funciona).
- **Tauri CLI 2** (`@tauri-apps/cli` como devDependency).
- **Linux:** `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `patchelf` (dependências do Tauri 2).
- **Windows:** WebView2 (já vem no Windows 10/11; o instalador pode usar o bootstrapper).
- **macOS:** Xcode Command Line Tools.

Versões usadas como referência no Flamus:

| Item | Versão |
|---|---|
| Tauri | 2.x (`tauri`, `tauri-build`, plugins `2`) |
| `@tauri-apps/api` / `@tauri-apps/cli` | `^2` |
| Next.js | `^16.2.9` (App Router) |
| React | `19.2.3` |
| Bun | runtime/gerenciador |

---

## 4. Estrutura de arquivos

No Flamus (monorepo com Bun workspaces/submódulos):

```
apps/
  web/                      # app Next.js (frontend compartilhado web + desktop)
    next.config.ts
    src/
      app/
      components/TauriTitlebar.tsx
      lib/serverUrl.ts
  desktop/                  # projeto Tauri (só o shell)
    package.json
    src-tauri/
      Cargo.toml
      Cargo.lock
      build.rs
      tauri.conf.json
      capabilities/default.json
      icons/
      src/
        main.rs
        lib.rs
        tray.rs
        i18n.rs
```

Em projeto único, basta manter `web/` e `desktop/` lado a lado e ajustar os caminhos relativos (`../web`, `../../web/out`).

---

## 5. Passo a passo

### 5.1 Criar o projeto Tauri

```bash
# dentro de apps/desktop (ou na raiz do projeto desktop)
bunx @tauri-apps/cli init
# ou, do zero:
bun create tauri-app desktop --template vanilla-ts
```

Responda com o nome do app, identifier único (ex.: `com.suaempresa.seuapp`) e **não** gere frontend próprio — o frontend é o Next. Remova `dist/`, `index.html` e `vite.config.*` do template, se existirem.

> O `identifier` é a identidade do app (dados, updater, assinatura). Trocar depois quebra atualizações e caminhos de dados. Defina bem no começo.

### 5.2 `tauri.conf.json` — a "cola" entre Next e Tauri

Arquivo de referência do Flamus (com adaptações genéricas comentadas):

```jsonc
{
  "$schema": "https://schema.tauri.app/config/2",

  "productName": "Flamus",          // nome exibido
  "mainBinaryName": "Flamus",       // nome do executável
  "version": "0.1.0",               // mantenha em sincronia com Cargo.toml
  "identifier": "com.flamus",       // único, definitivo

  "build": {
    // DEV: espera a porta 3000; se ninguém estiver servindo, sobe o Next.
    "beforeDevCommand": "for i in $(seq 1 60); do lsof -ti:3000 >/dev/null 2>&1 && break; sleep 1; done; lsof -ti:3000 >/dev/null 2>&1 || (rm -rf ../web/.next/dev/lock; cd ../web && bun run dev)",

    // DEV: para onde a WebView aponta
    "devUrl": "http://localhost:3000",

    // PROD: build do Next (recebe TAURI_ENV_PLATFORM do CLI)
    "beforeBuildCommand": "cd ../web && bun run build",

    // PROD: pasta estática gerada pelo export
    "frontendDist": "../../web/out"
  },

  "app": {
    "windows": [
      {
        "title": "Flamus",
        "width": 1730,
        "height": 960,
        // Campos de titlebar customizada (comportamento macOS; ver seção 12).
        "titleBarStyle": "Overlay",
        "hiddenTitle": true
      }
    ],
    // Expõe window.__TAURI__ sem import. O Flamus liga, mas prefere imports
    // tipados de @tauri-apps/api. Para novo projeto, avalie desligar.
    "withGlobalTauri": true,
    "security": {
      // O Flamus desliga CSP. Em projeto novo, defina uma CSP real.
      "csp": null
    }
  },

  "bundle": {
    "active": true,
    "targets": "all",             // nsis/msi, dmg, appimage/deb...
    "icon": [
      "icons/32x32.png",
      "icons/128x128.png",
      "icons/128x128@2x.png",
      "icons/icon.icns",
      "icons/icon.ico"
    ]
  }
}
```

**Campo a campo — o que importa para o port:**

| Campo | Função no port |
|---|---|
| `build.beforeDevCommand` | Sobe (ou espera) o dev server do Next antes de abrir a janela |
| `build.devUrl` | URL carregada pela WebView em dev; **precisa** casar com a porta do Next |
| `build.beforeBuildCommand` | Compila o Next em modo export antes de empacotar |
| `build.frontendDist` | Pasta estática embutida no binário (`web/out`) |
| `app.windows` | Tamanho, título, estilo de titlebar, decoração |
| `app.security.csp` | Política de segurança de conteúdo da WebView |
| `bundle` | Instaladores e ícones |

> **Atenção (Windows/Linux):** o `beforeDevCommand` acima usa `lsof`/`seq`/`rm` (shell Unix). No Windows isso não roda direto. Alternativas cross-platform:
> - `"beforeDevCommand": "bun run dev"` dentro de `apps/web` e deixar o Tauri iniciar/encerrar o processo; ou
> - um script Node (`node scripts/dev-web.mjs`) que espera a porta e faz spawn; ou
> - `wait-on tcp:3000 && concurrently ...` como dependência.
>
> No Flamus o comando está Unix-only — se o time usa Windows, isso precisa ser corrigido.

### 5.3 `next.config.ts`

O modo Tauri é ativado por `TAURI_ENV_PLATFORM`, variável que o **CLI do Tauri exporta automaticamente** para `beforeDevCommand` e `beforeBuildCommand` (junto com `TAURI_ENV_ARCH`, `TAURI_ENV_FAMILY`, `TAURI_ENV_TARGET_TRIPLE`, `TAURI_ENV_DEBUG`).

Versão genérica do que o Flamus faz:

```ts
import type {NextConfig} from 'next';

const isTauri = !!process.env.TAURI_ENV_PLATFORM;

const nextConfig: NextConfig = {
  env: {
    // Flag pública para o frontend saber que está no desktop
    NEXT_PUBLIC_TAURI: isTauri ? '1' : ''
  },

  // Tauri exige export estático
  ...(isTauri && { output: 'export' }),

  images: {
    // Não há servidor Next para otimizar imagens
    unoptimized: isTauri
  }

  // No Flamus convivem 3 modos de build:
  // - Tauri:       output: 'export'
  // - EC2:         output: 'standalone' (STANDALONE_BUILD)
  // - Amplify/Vercel: build normal (sem output)
};

export default nextConfig;
```

Checklist do `next.config`:

- [ ] `output: 'export'` **somente** quando `TAURI_ENV_PLATFORM` existir (não quebrar os deploys web).
- [ ] `images.unoptimized: true` no modo Tauri.
- [ ] `NEXT_PUBLIC_TAURI='1'` para renderizar UI específica de desktop.
- [ ] Se o app usa i18n/plugins com server (ex.: `next-intl`), garantir que funcionam no export.
- [ ] Avaliar `trailingSlash: true`: o export gera `rota/index.html`, o que costuma resolver 404 de rota direta dentro da WebView.
- [ ] Remover/condicionar `rewrites`, `redirects` e `headers` (não funcionam no export).
- [ ] Rotas dinâmicas (`[id]`) precisam de `generateStaticParams()` — ver seção 9.

### 5.4 Detecção de Tauri no frontend + titlebar customizada

Dois níveis de detecção:

1. **Build-time:** `NEXT_PUBLIC_TAURI === '1'` (assado no bundle).
2. **Runtime:** `'__TAURI_INTERNALS__' in window` (funciona mesmo se o build não marcou).

Componente de referência do Flamus (`apps/web/src/components/TauriTitlebar.tsx`):

```tsx
'use client';

import {useEffect, useState} from 'react';

const isTauriBuild = process.env.NEXT_PUBLIC_TAURI === '1';

export function TauriTitlebar() {
  const [isTauri, setIsTauri] = useState(isTauriBuild);

  useEffect(() => {
    if (
      !isTauri &&
      typeof window !== 'undefined' &&
      '__TAURI_INTERNALS__' in window
    ) {
      setIsTauri(true);
    }
  }, [isTauri]);

  if (!isTauri) return null;

  return (
    <div
      data-tauri-drag-region
      aria-hidden
      className="fixed inset-x-0 top-0 z-[9999] h-7 select-none"
    />
  );
}
```

Pontos:

- A faixa `data-tauri-drag-region` permite arrastar a janela quando a titlebar nativa está escondida/overlay.
- Exige a permissão `core:window:allow-start-dragging` (seção 5.7).
- Renderize o componente no `layout.tsx` raiz.
- Para botões de minimizar/maximizar/fechar próprios, use `@tauri-apps/api/window` (`getCurrentWindow().minimize()` etc.) e adicione permissões específicas.

### 5.5 Backend Rust mínimo

O Flamus mantém a lógica de negócio na API; o Rust é só shell. `main.rs`:

```rust
// Evita console extra no Windows em release
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    flamus_desktop_lib::run()
}
```

`lib.rs` (padrão biblioteca — necessário para mobile e para testes):

```rust
mod i18n;
mod tray;

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![greet])
        .setup(|app| {
            #[cfg(desktop)]
            tray::setup_tray(app)?;
            Ok(())
        })
        // Fechar a janela = esconder (app continua no tray)
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let _ = window.hide();
                api.prevent_close();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

`Cargo.toml`:

```toml
[package]
name = "flamus-desktop"
version = "0.1.0"
edition = "2021"

[lib]
name = "flamus_desktop_lib"
crate-type = ["staticlib", "cdylib", "rlib"]

[[bin]]
name = "Flamus"
path = "src/main.rs"

[build-dependencies]
tauri-build = { version = "2", features = [] }

[dependencies]
tauri = { version = "2", features = ["tray-icon", "image-png"] }
tauri-plugin-opener = "2"
serde = { version = "1", features = ["derive"] }
serde_json = "1"
sys-locale = "0.3.2"
```

`build.rs` (gerado pelo template):

```rust
fn main() {
    tauri_build::build()
}
```

**Observações:**

- `crate-type = ["staticlib", "cdylib", "rlib"]` e o sufixo `_lib` evitam conflito de nome com o binário no Windows.
- `tray-icon` e `image-png` são features necessárias para o tray.
- O comando `greet` é só exemplo; comandos reais entram em `invoke_handler`.
- **Importante:** o `on_window_event` esconde **qualquer** janela ao fechar. Se o app tiver múltiplas janelas ou fluxo de "sair de verdade", trate por label. No macOS, fechar janela ≠ sair é o comportamento esperado; ofereça "Sair" no tray/menu.

### 5.6 Tray + i18n (opcional, mas é metade do "app de desktop")

`src/tray.rs` (referência do Flamus, resumido):

```rust
use crate::i18n::{self, Locale};
use tauri::{
    menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager,
};

const TRAY_ID: &str = "flamus-tray";

fn build_menu(app: &tauri::AppHandle) -> Result<tauri::menu::Menu<tauri::Wry>, Box<dyn std::error::Error>> {
    let locale = Locale::current();
    let t = i18n::tr(locale);

    let show = MenuItemBuilder::with_id("show", t.show).build(app)?;
    let hide = MenuItemBuilder::with_id("hide", t.hide).build(app)?;
    let sep1 = PredefinedMenuItem::separator(app)?;
    // ... submenu de idioma (en/pt) com check ...
    let quit = MenuItemBuilder::with_id("quit", t.quit).build(app)?;

    Ok(MenuBuilder::new(app)
        .items(&[&show, &hide, &sep1, &quit])
        .build()?)
}

pub fn setup_tray(app: &tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    Locale::set_current(Locale::from_system());

    let handle = app.handle().clone();
    let menu = build_menu(&handle)?;

    // Ícone monochrome (template) para macOS
    let icon = tauri::image::Image::from_bytes(include_bytes!("../icons/tray-icon-template.png"))?;

    let _tray = TrayIconBuilder::with_id(TRAY_ID)
        .icon(icon)
        .icon_as_template(true)
        .menu(&menu)
        .show_menu_on_left_click(false)
        .tooltip("Flamus")
        .on_menu_event(move |app, event| match event.id().as_ref() {
            "show" => {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            }
            "hide" => {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.hide();
                }
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                if let Some(w) = app.get_webview_window("main") {
                    if w.is_visible().unwrap_or(false) {
                        let _ = w.hide();
                    } else {
                        let _ = w.show();
                        let _ = w.set_focus();
                    }
                }
            }
        })
        .build(app)?;

    Ok(())
}
```

`src/i18n.rs` (padrão: locale do sistema com `sys-locale`, estado global atômico, traduções estáticas):

```rust
use std::sync::atomic::{AtomicU8, Ordering};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[repr(u8)]
pub enum Locale { En = 0, PtBr = 1 }

static CURRENT: AtomicU8 = AtomicU8::new(0);

impl Locale {
    pub fn from_system() -> Self {
        sys_locale::get_locale()
            .map(|l| {
                let l = l.to_lowercase().replace('_', "-");
                if l.starts_with("pt") { Self::PtBr } else { Self::En }
            })
            .unwrap_or(Self::En)
    }
    pub fn current() -> Self {
        match CURRENT.load(Ordering::Relaxed) { 1 => Self::PtBr, _ => Self::En }
    }
    pub fn set_current(locale: Self) {
        CURRENT.store(locale as u8, Ordering::Relaxed);
    }
}

pub struct Tr {
    pub show: &'static str,
    pub hide: &'static str,
    pub quit: &'static str,
    pub language: &'static str,
}

pub fn tr(locale: Locale) -> Tr {
    match locale {
        Locale::En => Tr { show: "Show App", hide: "Hide", quit: "Quit App", language: "Language" },
        Locale::PtBr => Tr { show: "Mostrar App", hide: "Ocultar", quit: "Sair do App", language: "Idioma" },
    }
}
```

**Detalhes que costumam morder:**

- `icon_as_template(true)` é para ícone monochrome no macOS. Para ícone colorido, use `false` e um PNG/ICO adequado à plataforma.
- `Image::from_bytes` exige a feature `image-png`.
- Em Linux, o tray precisa de `libayatana-appindicator3`.
- Alterar o idioma precisa **reconstruir o menu** (`refresh_menu`), pois os labels são estáticos.
- O tray deve ter "Quit"; sem isso, o usuário não fecha o app (por causa do hide-on-close).

### 5.7 Capabilities (Tauri 2)

`src-tauri/capabilities/default.json`:

```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "Capability for the main window",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "core:window:allow-start-dragging",
    "opener:default",
    "core:tray:default"
  ]
}
```

- `core:window:allow-start-dragging` → necessário para `data-tauri-drag-region`.
- `opener:default` → plugin de abrir links/arquivos externos.
- `core:tray:default` → tray.
- A pasta `gen/schemas` é gerada por `tauri dev`/`tauri build` (não commitar; já está no `.gitignore` em `src-tauri/.gitignore`).
- Toda API nova do frontend (`window`, `fs`, `dialog`, `notification`, `updater`) exige permissão correspondente. Sem isso: erro "not allowed" em runtime.

### 5.8 Ícones

```bash
# Gera todo o conjunto (32/128/256, icns, ico, Square*Logo, etc.)
bunx tauri icon caminho/para/icon-1024.png
```

- Saída em `src-tauri/icons/`.
- Para tray no macOS, prepare também `tray-icon-template.png` (+ `@2x`), monochrome.
- O `bundle.icon` precisa listar os arquivos usados.

### 5.9 Scripts do projeto desktop

`apps/desktop/package.json`:

```json
{
  "name": "desktop",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "bunx tauri dev",
    "tauri": "tauri",
    "build": "tauri build"
  },
  "dependencies": {
    "@tauri-apps/api": "^2",
    "@tauri-apps/plugin-opener": "^2"
  },
  "devDependencies": {
    "@tauri-apps/cli": "^2"
  }
}
```

No `package.json` da raiz (monorepo): `"desktop:dev": "bun run --cwd=apps/desktop dev"` (ou equivalente do seu workspace).

---

## 6. Fluxo de desenvolvimento (o que acontece ao rodar `bun desktop:dev`)

1. `bunx tauri dev` inicia.
2. Executa `beforeDevCommand`:
   - No Flamus: espera até 60s pela porta **3000**; se ninguém servir, remove `../web/.next/dev/lock` e roda `bun run dev` em `apps/web`.
   - Objetivo: evitar lock órfão do Next e abrir a janela antes do dev server estar pronto.
3. O CLI exporta `TAURI_ENV_PLATFORM` → `next.config.ts` ativa `NEXT_PUBLIC_TAURI=1` (o export estático não é aplicado em dev).
4. Abre a WebView em `http://localhost:3000`.
5. HMR do Next funciona normalmente dentro da WebView.
6. **A API não sobe sozinha**: em dev, rode também `bun server:dev` (porta 4000) ou o comando raiz `bun dev`.
7. Ao fechar a janela, o app **não encerra** (vai para o tray). Use "Sair" no tray para finalizar.

Variações úteis:

- `beforeDevCommand: "bun run dev"` em `apps/web` (deixe o Tauri gerenciar o processo e a porta).
- Se o dev server já roda fora, `beforeDevCommand: ""` e só `devUrl`.
- Para mobile, `TAURI_DEV_HOST` (IP da máquina) entra em jogo — o `devUrl` precisa usar esse host.

---

## 7. Fluxo de build (o que acontece ao rodar `bun desktop:build`/`tauri build`)

1. Executa `beforeBuildCommand`: `cd ../web && bun run build`.
2. `TAURI_ENV_PLATFORM` está definido → `output: 'export'` e `images.unoptimized: true`.
3. O Next gera `apps/web/out/` (HTML, JS, CSS, assets; **sem** servidor).
4. O Tauri lê `frontendDist: ../../web/out` e embute os assets no binário.
5. Compila o Rust (`cargo build --release`).
6. Gera instaladores conforme `bundle.targets` (`all`: NSIS/MSI, DMG, AppImage/deb).
7. A WebView carrega os assets via protocolo interno (`tauri://localhost` no macOS/Linux; `http://tauri.localhost` no Windows).

**Variáveis de ambiente no build:**

- O Tauri exporta: `TAURI_ENV_PLATFORM`, `TAURI_ENV_ARCH`, `TAURI_ENV_FAMILY`, `TAURI_ENV_TARGET_TRIPLE`, `TAURI_ENV_DEBUG`…
- Envs `NEXT_PUBLIC_*` são **assadas no bundle** no momento do build. Um binário = um ambiente, a menos que você implemente config em runtime.
- Para CI, defina as envs do app no job de build (ou use `.env.production.local` / `dotenv-cli` / `cross-env` — ver seção 8).

**Assinatura/distribuição (quando for publicar):**

- macOS: assinatura + notarização (Apple Developer).
- Windows: assinatura de código (EV/OV) reduz avisos do SmartScreen.
- Linux: empacotar AppImage/deb e testar em distros alvo.
- `tauri-plugin-updater` exige chave de assinatura própria e endpoint de updates.

---

## 8. API, ambientes e autenticação (a parte que morde)

Essa é a maior fonte de bugs em ports Next → Tauri. No modo estático **não existe proxy/middleware**; o frontend fala direto com a API.

### 8.1 Como o Flamus resolve a URL da API

`apps/web/src/lib/serverUrl.ts`:

```ts
export const HOSTNAME_TO_API: Record<string, string> = {
  'dev.seudominio.com': 'https://dev-api.seudominio.com',
  'seudominio.com': 'https://api.seudominio.com'
};

export const LOCAL_FALLBACK =
  process.env.NEXT_PUBLIC_BETTER_AUTH_URL ||
  process.env.NEXT_PUBLIC_SERVER_URL ||
  'http://localhost:4000';

export function getApiUrl(hostname: string): string {
  return HOSTNAME_TO_API[hostname] ?? LOCAL_FALLBACK;
}

export function getServerUrl(): string {
  if (typeof window === 'undefined') return LOCAL_FALLBACK;
  return getApiUrl(window.location.hostname);
}

export const SERVER_URL = getServerUrl(); // snapshot para clients (Better Auth, Eden)
```

No desktop, `window.location.hostname` é o host do protocolo Tauri (`tauri.localhost`, `localhost` dependendo da plataforma) — **não** está no mapa → cai no `LOCAL_FALLBACK`. Ou seja:

- **Dev:** funciona porque a WebView está em `localhost:3000` e a API em `localhost:4000`.
- **Build de produção:** sem definir `NEXT_PUBLIC_BETTER_AUTH_URL`/`NEXT_PUBLIC_SERVER_URL` no build, o app empacotado tentará `http://localhost:4000` e falhará na máquina do usuário.

### 8.2 Checklist de API para o app empacotado

- [ ] Definir `NEXT_PUBLIC_SERVER_URL` (ou equivalente) **no build** apontando para a API real.
- [ ] CORS na API: `Access-Control-Allow-Origin` com a origem exata do app (`tauri://localhost`, `http://tauri.localhost`, `https://tauri.localhost`), **nunca** `*` quando há cookies.
- [ ] `Access-Control-Allow-Credentials: true`.
- [ ] Cookies de sessão: `SameSite=None; Secure` (API em HTTPS) para cross-site funcionar.
- [ ] `trustedOrigins` do Better Auth (ou equivalente) incluindo as origens do Tauri.
- [ ] Cliente HTTP com `credentials: 'include'`.
- [ ] Testar login/logout/refresh **no binário instalado**, não só em dev.
- [ ] Se a API for HTTP em rede local, atente para bloqueio de mixed content e cookies `Secure`.

### 8.3 Multi-ambiente com um único binário (opcional)

Se não quiser um binário por ambiente, implemente config em runtime:

1. Na inicialização, buscar um JSON de configuração (ex.: `https://config.seudominio.com/app.json`) ou ler de um arquivo/localStorage.
2. Guardar `apiBaseUrl` num contexto e usar no client HTTP, em vez de `NEXT_PUBLIC_*` assado.
3. Fallback embutido para dev/offline.

Isso exige refatorar o client para não capturar a URL em tempo de módulo (o `SERVER_URL` snapshot acima é build-time/runtime-host, não configurável).

---

## 9. Adaptações obrigatórias no app Next para o export

O `next build` com `output: 'export'` **falha** (ou gera rotas quebradas) se o app depender de recursos de servidor. Audite antes:

| Recurso | Problema no export | Como adaptar |
|---|---|---|
| `headers()`, `cookies()` em Server Components | Dinâmico, não pré-renderizável | Mover para client component / fetch no cliente / passar via API |
| `searchParams` em página server | Dinâmico | `useSearchParams` no cliente, ou `generateStaticParams` quando aplicável |
| Rotas dinâmicas `[id]` | Precisam ser enumeráveis no build | `generateStaticParams()`; ou converter a rota para client-side (`/post?id=...`) |
| Route handlers (`app/api/**/route.ts`) | Não existem no desktop | Chamar a API externa direto; remover/ignorar no export |
| `proxy.ts` / `middleware.ts` | Não roda no export | Lógica de redirect/auth vai para o cliente (`ProtectedRoute`, guards) |
| `rewrites` / `redirects` / `headers` | Não suportados | Resolver no cliente ou no servidor de deploy |
| `next/image` com loader padrão | Sem otimizador | `images.unoptimized: true` |
| ISR / `revalidate` | Não existe | Dados via client fetch |
| Server Actions | Dependem de servidor | Substituir por chamadas à API |
| `generateMetadata` com `headers()` | Executa no build | Simplificar ou remover no modo Tauri |

**Exemplo real do Flamus:** `apps/web/src/app/(private)/post/[id]/page.tsx` usa `headers()` no `generateMetadata`, e a rota dinâmica não tem `generateStaticParams()`. Isso é exatamente o tipo de página que impede o export e precisa ser tratado (client-side) para o desktop buildar. Antes de replicar, rode:

```bash
TAURI_ENV_PLATFORM=windows bun run build
```

e corrija tudo que o Next apontar. **Valide isso cedo**, não depois de montar o Tauri.

---

## 10. Limitações do modo estático (assuma desde o início)

- Sem SSR, sem streaming de server components, sem ISR.
- Sem API routes / route handlers.
- Sem middleware/proxy (auth gate, rewrites de `/api`, A/B, redirects).
- Sem otimização de imagem (e `next/image` precisa de `unoptimized`).
- Sem cookies/httpOnly definidos pelo próprio app (só pela API).
- Sem `revalidate`, sem `draftMode`.
- Deep link direto para rota dinâmica depende de `generateStaticParams` ou vira SPA client-side.
- `public/` é embutido; arquivos grandes aumentam o binário.
- Atualização do frontend = novo release do app (ou updater), não é só deploy.

---

## 11. Checklist de aceitação (para validar a réplica)

**Dev**
- [ ] `bun desktop:dev` abre a janela e mostra o app Next.
- [ ] HMR funciona ao editar um componente.
- [ ] Chamadas à API local funcionam.
- [ ] Console da WebView sem erros de permissão/capability.
- [ ] Fechar a janela esconde (não encerra) e o tray permite reabrir.
- [ ] Comandos/atalhos de dev (`Ctrl+R`, DevTools) disponíveis.

**Build**
- [ ] `TAURI_ENV_PLATFORM=... bun run build` gera `out/` sem erro.
- [ ] `tauri build` produz instalador.
- [ ] App instalado abre **sem** dev server rodando.
- [ ] Navegação entre rotas funciona (inclusive reload em rota profunda).
- [ ] Imagens carregam (`unoptimized`).
- [ ] Login/logout persistem sessão no binário.
- [ ] API correta (não `localhost`) no binário de produção.
- [ ] Tray: mostrar/ocultar/idioma/sair.
- [ ] Arrastar a janela pela titlebar customizada.
- [ ] Ícone correto no executável, instalador e tray.
- [ ] App funciona offline no que for estático (e falha de forma clara na API).

---

## 12. Troubleshooting

| Sintoma | Causa provável | Correção |
|---|---|---|
| Tela branca no dev | dev server não subiu / `devUrl` errado | Conferir `beforeDevCommand`, porta e log do Next |
| `EBUSY`/lock do Next | lock órfão em `.next/dev/lock` | Remover antes de subir (o comando do Flamus já faz) |
| 404 ao abrir rota direta no app | export sem `trailingSlash` / arquivo não gerado | `trailingSlash: true` ou `generateStaticParams` |
| Build falha: rota dinâmica sem `generateStaticParams` | rota `[id]` dinâmica | Enumerar no build ou mover para client-side |
| Build falha: middleware/proxy com export | Next não suporta proxy no export | Isolar lógica para o deploy web; no desktop, client-side |
| `fetch` bloqueado / CORS | origem Tauri não permitida | Adicionar origem exata no CORS + `credentials` |
| Cookie não persiste no app | `SameSite`/`Secure`/CORS | `SameSite=None; Secure` + CORS com credenciais |
| API aponta para `localhost` no instalado | envs públicas não definidas no build | Definir `NEXT_PUBLIC_SERVER_URL` no job de build |
| "not allowed by capabilities" | permissão ausente | Adicionar em `capabilities/default.json` |
| Drag region não funciona | falta `core:window:allow-start-dragging` ou decorations nativas | Adicionar permissão; conferir `decorations`/`titleBarStyle` |
| Tray sem ícone (Linux) | falta `libayatana-appindicator3` | Instalar dependência |
| Tray sem ícone (macOS) | ícone colorido com `icon_as_template(true)` | Usar template monochrome ou `false` |
| App não fecha | hide-on-close sem "Quit" | Menu do tray com `app.exit(0)` |
| Janela não arrasta no Windows | `titleBarStyle`/`hiddenTitle` são específicos de macOS | No Windows, usar `decorations: false` + titlebar própria, ou manter a nativa |
| WebView2 ausente (Windows antigo) | runtime não instalado | Usar bootstrapper do instalador Tauri |
| CSP bloqueia scripts/imagens | CSP restritiva | Ajustar `app.security.csp` (o Flamus usa `null`; evite em produção) |

> Nota de plataforma: `titleBarStyle` e `hiddenTitle` são opções de **macOS**. No Windows/Linux, para uma titlebar 100% customizada, use `"decorations": false` e desenhe os controles (minimizar/maximizar/fechar) no frontend, com as permissões de janela. O `TauriTitlebar` com `data-tauri-drag-region` continua útil nos dois cenários.

---

## 13. Especificidades deste repositório (Flamus)

- Next **16.2.9**, App Router, React 19, `next-intl`, Better Auth.
- `apps/web/src/proxy.ts` é o antigo `middleware.ts` do Next 16; faz rewrite de `/api/*` por Host header, gate de sessão e `/__reset`. **Não roda no desktop** (export estático).
- Três modos de build no mesmo `next.config.ts`: Tauri (`export`), EC2 (`standalone`), Amplify/Vercel (normal).
- Monorepo com Bun e submódulos (`apps`, `packages`, `services`, `infra`). `apps/desktop` tem git próprio.
- O desktop é intencionalmente mínimo: só `greet()` como exemplo; negócio na API.
- `@tauri-apps/api` está instalado também em `apps/web`, mas o único uso hoje é a detecção de runtime; não há `invoke` nem plugins no frontend ainda.
- Documentação desatualizada em `packages/docs/vault/Desktop App.md`: diz janela 800x600 e Rust "apenas greet"; o config real é 1730x960 + tray + i18n.
- Risco conhecido: `post/[id]` e outras rotas dinâmicas/`headers()` podem impedir o export (seção 9).

---

## 14. Próximos passos recomendados (plugins Tauri 2)

| Necessidade | Plugin |
|---|---|
| Auto-update | `tauri-plugin-updater` (+ chaves de assinatura + endpoint) |
| Instância única (evita 2 tray icons) | `tauri-plugin-single-instance` |
| Persistir tamanho/posição da janela | `tauri-plugin-window-state` |
| Iniciar com o sistema | `tauri-plugin-autostart` |
| Deep link / callback de auth | `tauri-plugin-deep-link` |
| Notificações nativas | `tauri-plugin-notification` |
| Logs | `tauri-plugin-log` |
| Abrir links/arquivos | `tauri-plugin-opener` (já usado) |

Cada plugin exige: dependência no `Cargo.toml`, `.plugin(...)` no builder, pacote npm se houver API JS, e permissões nas capabilities.

---

## 15. Prompt pronto para o outro Claude

Copie o bloco abaixo junto com este documento e o caminho do projeto de destino:

```text
Tarefa: portar este app Next.js para desktop com Tauri 2, seguindo o relatório
"Relatório: port de Next.js para desktop com Tauri 2" (anexo).

Contexto do projeto de destino:
- Next.js <versão>, App Router, <gerenciador: bun/npm>, estrutura <...>.
- API/backend em <URL>; auth com <...>.
- Sistema operacional de desenvolvimento: <Windows/macOS/Linux>.

Requisitos:
1. Criar apps/desktop com Tauri 2 (Rust + WebView), sem frontend próprio.
2. Configurar tauri.conf.json: devUrl para o dev server Next, beforeDevCommand
   cross-platform, beforeBuildCommand com next build, frontendDist para o out/.
3. Ativar output: 'export' e images.unoptimized somente quando TAURI_ENV_PLATFORM
   existir; manter os builds web intactos.
4. Adicionar NEXT_PUBLIC_TAURI e um TauriTitlebar com data-tauri-drag-region,
   renderizado no layout raiz.
5. Implementar janela + (opcional) tray com mostrar/ocultar/sair e hide-on-close.
6. Configurar capabilities mínimas (core:default, start-dragging, opener).
7. Resolver a URL da API no cliente para o modo estático e documentar CORS,
   cookies e trustedOrigins necessários no backend.
8. Auditar e corrigir tudo que impede o export: headers(), cookies(), searchParams,
   rotas [id] sem generateStaticParams, route handlers, proxy/middleware,
   rewrites/redirects.
9. Gerar ícones e validar o instalador.

Critérios de aceite:
- bun desktop:dev abre o app com HMR e API local funcionando.
- next build com TAURI_ENV_PLATFORM gera out/ sem erros.
- tauri build gera instalador que abre sem dev server, navega, carrega imagens,
  autentica e persiste sessão.
- Tray e arraste de janela funcionam; fechar esconde; "Sair" encerra.
- Nenhum segredo/env de produção hardcoded; um binário por ambiente (ou config
  em runtime, se especificado).

Restrições:
- Não reescrever o frontend em outra stack.
- Não usar WebView remoto como solução final.
- Não quebrar os builds web existentes (Vercel/Amplify/standalone).
- Não commitar gen/schemas nem target/.

Entregáveis: código, lista de arquivos alterados, comandos de verificação,
e um resumo das limitações/adaptações feitas no Next para o modo estático.
```

---

## Apêndice A — Mapa de arquivos do port (Flamus)

| Arquivo | Papel |
|---|---|
| `apps/desktop/src-tauri/tauri.conf.json` | configuração dev/build, janela, bundle |
| `apps/desktop/src-tauri/Cargo.toml` | dependências Rust e features (tray, image-png) |
| `apps/desktop/src-tauri/build.rs` | `tauri_build::build()` |
| `apps/desktop/src-tauri/src/main.rs` | entrypoint do binário |
| `apps/desktop/src-tauri/src/lib.rs` | builder, plugins, comandos, hide-on-close |
| `apps/desktop/src-tauri/src/tray.rs` | tray icon + menu + eventos |
| `apps/desktop/src-tauri/src/i18n.rs` | locale do sistema e labels do menu |
| `apps/desktop/src-tauri/capabilities/default.json` | permissões da janela |
| `apps/desktop/package.json` | scripts `dev`/`build` e deps Tauri |
| `apps/web/next.config.ts` | `output: 'export'` condicional + `unoptimized` + flag pública |
| `apps/web/src/components/TauriTitlebar.tsx` | faixa de arraste e detecção runtime |
| `apps/web/src/lib/serverUrl.ts` | resolução da API no cliente |

## Apêndice B — Comandos úteis

```bash
# dev (raiz do monorepo Flamus)
bun desktop:dev          # ou: bun run --cwd=apps/desktop dev
bun server:dev           # API local em :4000

# build de validação do export
cd apps/web && TAURI_ENV_PLATFORM=windows bun run build

# build do instalador
cd apps/desktop && bun run build   # tauri build

# ícones
bunx tauri icon ./icon-1024.png

# limpar artefatos
rm -rf apps/web/out apps/web/.next apps/desktop/src-tauri/target
```

> No Windows (Git Bash/PowerShell), ajuste a sintaxe de env (`$env:TAURI_ENV_PLATFORM="windows"` no PowerShell) ou use um `.env` carregado pelo build.
