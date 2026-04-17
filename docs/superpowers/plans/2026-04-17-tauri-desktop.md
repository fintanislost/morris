# Tauri Desktop Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship Morris as both a web/PWA (unchanged) and a native desktop app, from one codebase.

**Architecture:** Tauri (Rust) wraps the existing Next.js app in a native window. A Node.js sidecar binary (compiled with `@yao-pkg/pkg`) runs `next start` on a random port; Tauri's webview loads `http://127.0.0.1:<port>`. Database and uploads live in the OS's per-user app-data directory.

**Tech Stack:** Tauri 2, Rust/Cargo, Node.js 22 (sidecar), Next.js 15, better-sqlite3, @yao-pkg/pkg.

**Branch:** `bigfeat/tauri-desktop` off `main`. **Do not merge to main without explicit user permission.**

**On the plan file:** This plan starts at `/home/fintan/.claude/plans/dynamic-dazzling-babbage.md`. On first implementation step, copy it to `docs/superpowers/plans/2026-04-17-tauri-desktop.md` for persistence in the repo.

---

## File Structure

Files created:
- `src/app/api/uploads/[filename]/route.ts` — stream uploads from a dynamic dir
- `server/desktop-server.ts` — Node entry point that starts Next.js
- `server/pkg.config.json` — pkg build config
- `src-tauri/Cargo.toml` — Rust crate
- `src-tauri/tauri.conf.json` — Tauri config (window, icons, sidecar)
- `src-tauri/build.rs` — Tauri build script
- `src-tauri/src/main.rs` — Rust entry: spawns sidecar, loads webview
- `src-tauri/icons/*` — generated platform icons
- `docs/DESKTOP.md` — build instructions
- `docs/superpowers/plans/2026-04-17-tauri-desktop.md` — copy of this plan

Files modified:
- `src/app/api/uploads/route.ts` — respect `UPLOADS_DIR` env var
- `src/lib/db/seed.ts` — export the seed function instead of auto-running
- `src/lib/pwa/register-sw.tsx` — skip SW for Tauri webview
- `package.json` — new scripts + devDeps
- `.gitignore` — ignore Tauri build artifacts
- `README.md` — point at `docs/DESKTOP.md`

---

## Task 1: Copy plan into repo

**Files:**
- Create: `docs/superpowers/plans/2026-04-17-tauri-desktop.md`

- [ ] **Step 1: Create the plans directory and copy the plan**

```bash
mkdir -p docs/superpowers/plans
cp /home/fintan/.claude/plans/dynamic-dazzling-babbage.md docs/superpowers/plans/2026-04-17-tauri-desktop.md
```

- [ ] **Step 2: Create branch**

```bash
git checkout main
git checkout -b bigfeat/tauri-desktop
```

- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/plans/2026-04-17-tauri-desktop.md
git commit -m "docs: add Tauri desktop integration plan"
```

---

## Task 2: Refactor uploads to be env-var-aware (web-safe)

**Files:**
- Modify: `src/app/api/uploads/route.ts`
- Create: `src/app/api/uploads/[filename]/route.ts`
- Test: `e2e/item-create.spec.ts` (existing test must still pass)

- [ ] **Step 1: Write failing assertion for env-var behaviour**

Add a focused unit test at `tests/uploads/uploads-dir.test.ts`:

```typescript
import { describe, it, expect, beforeEach } from "vitest";

describe("uploads directory selection", () => {
  beforeEach(() => {
    delete process.env.UPLOADS_DIR;
  });

  it("falls back to public/uploads when UPLOADS_DIR is unset", async () => {
    const mod = await import("@/app/api/uploads/route");
    // The module-scope constant is internal; we export it for this test.
    expect(mod.__getUploadsDir()).toMatch(/public[\\/]uploads$/);
  });

  it("uses UPLOADS_DIR when set", async () => {
    process.env.UPLOADS_DIR = "/tmp/morris-uploads";
    const mod = await import("@/app/api/uploads/route");
    expect(mod.__getUploadsDir()).toBe("/tmp/morris-uploads");
  });
});
```

- [ ] **Step 2: Run test — should fail**

```bash
pnpm test tests/uploads/uploads-dir.test.ts
```

Expected: FAIL with "__getUploadsDir is not a function" or similar.

- [ ] **Step 3: Modify route to read env var and expose helper**

Edit `src/app/api/uploads/route.ts`. Replace the hardcoded `UPLOADS_DIR` with:

```typescript
import path from "path";
import fs from "fs";

function getUploadsDir(): string {
  return (
    process.env.UPLOADS_DIR ??
    path.join(process.cwd(), "public", "uploads")
  );
}

// Export for tests
export function __getUploadsDir() {
  return getUploadsDir();
}
```

Replace every reference to the old constant with a `getUploadsDir()` call at request time (not at module load — env may be set after import).

- [ ] **Step 4: Run test — should pass**

```bash
pnpm test tests/uploads/uploads-dir.test.ts
```

Expected: PASS for both cases.

- [ ] **Step 5: Create uploads streaming route for when files live outside public/**

Create `src/app/api/uploads/[filename]/route.ts`:

```typescript
import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

function getUploadsDir(): string {
  return (
    process.env.UPLOADS_DIR ??
    path.join(process.cwd(), "public", "uploads")
  );
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ filename: string }> },
) {
  const { filename } = await params;
  // Block path traversal
  if (filename.includes("/") || filename.includes("..") || filename.includes("\\")) {
    return new NextResponse("Not found", { status: 404 });
  }
  const dir = getUploadsDir();
  const filePath = path.join(dir, filename);
  if (!fs.existsSync(filePath)) {
    return new NextResponse("Not found", { status: 404 });
  }
  const ext = path.extname(filename).toLowerCase();
  const contentType = CONTENT_TYPES[ext] ?? "application/octet-stream";
  const stream = fs.createReadStream(filePath);
  return new NextResponse(stream as any, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
```

- [ ] **Step 6: Verify web build still works**

```bash
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
```

Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add src/app/api/uploads/ tests/uploads/
git commit -m "feat: uploads dir respects UPLOADS_DIR env var + streaming route"
```

---

## Task 3: Make seed logic callable

**Files:**
- Modify: `src/lib/db/seed.ts`
- Modify: `package.json` (script wiring)

- [ ] **Step 1: Open seed.ts and find the bottom-level `seed()` call**

Read `src/lib/db/seed.ts`. The last line is `seed();` (auto-run on import). This must become opt-in so the desktop server can call it programmatically without side effects on import.

- [ ] **Step 2: Export the seed function; guard the auto-run**

At the top of the file, change `function seed()` to `export function seed(dbPathOverride?: string)`. Replace the hardcoded `dbPath` with the parameter:

```typescript
export function seed(dbPathOverride?: string) {
  const dbPath =
    dbPathOverride ??
    process.env.DATABASE_URL ??
    "./data/morris.db";
  // ... existing logic ...
}
```

Replace the bottom `seed();` call with:

```typescript
// Run seed only when invoked directly via `tsx src/lib/db/seed.ts`
if (import.meta.url === `file://${process.argv[1]}`) {
  seed();
}
```

- [ ] **Step 3: Verify `pnpm db:seed` still works**

```bash
rm -f data/morris.db*
pnpm db:seed
```

Expected: prints "Seed complete." and creates `data/morris.db`.

- [ ] **Step 4: Verify tests still pass**

```bash
pnpm typecheck && pnpm test && pnpm test:e2e
```

Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/lib/db/seed.ts
git commit -m "refactor: seed is now exportable; auto-runs only when invoked directly"
```

---

## Task 4: Service worker skips Tauri environment

**Files:**
- Modify: `src/lib/pwa/register-sw.tsx`

- [ ] **Step 1: Read current register-sw.tsx**

Open the file and note the SW registration logic inside `usePwa()`.

- [ ] **Step 2: Add Tauri detection and skip SW registration**

Replace the `serviceWorker` registration block with:

```typescript
// Skip SW entirely in Tauri (native app doesn't need offline caching —
// everything already runs locally)
const isTauri =
  typeof window !== "undefined" &&
  (("__TAURI__" in window) || navigator.userAgent.includes("Tauri"));

if (!isTauri && "serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("/sw.js")
    .then(() => setSwReady(true))
    .catch(() => {});
}
```

- [ ] **Step 3: Verify web build still registers SW**

```bash
pnpm typecheck && pnpm test:e2e -g "service worker registers"
```

Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/lib/pwa/register-sw.tsx
git commit -m "feat: skip service worker registration in Tauri webview"
```

---

## Task 5: Install Tauri CLI and scaffold src-tauri

**Files:**
- Modify: `package.json`
- Create: `src-tauri/` (initialized by CLI)
- Modify: `.gitignore`

- [ ] **Step 1: Install Tauri CLI**

```bash
pnpm add -D @tauri-apps/cli@^2
```

Expected: package.json now lists `@tauri-apps/cli` in devDependencies.

- [ ] **Step 2: Verify Rust toolchain is available**

```bash
cargo --version
rustc --version
```

Expected: both print versions. If not installed, install via `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh` (platform-specific).

- [ ] **Step 3: Initialize Tauri (non-interactive flags)**

```bash
pnpm tauri init \
  --app-name morris \
  --window-title Morris \
  --frontend-dist ../.next \
  --dev-url http://localhost:3000 \
  --before-dev-command "pnpm dev" \
  --before-build-command "pnpm build" \
  --ci
```

Expected: creates `src-tauri/` with `Cargo.toml`, `tauri.conf.json`, `src/main.rs`, `build.rs`, `icons/`.

- [ ] **Step 4: Add Tauri artifacts to .gitignore**

Append to `.gitignore`:

```
# Tauri
src-tauri/target/
src-tauri/gen/
```

- [ ] **Step 5: Add Tauri scripts to package.json**

In `package.json`, add to `"scripts"`:

```json
"tauri": "tauri",
"tauri:dev": "tauri dev",
"tauri:build": "tauri build"
```

- [ ] **Step 6: Verify web still works**

```bash
pnpm typecheck && pnpm build
```

Expected: both pass.

- [ ] **Step 7: Commit**

```bash
git add package.json pnpm-lock.yaml .gitignore src-tauri/
git commit -m "feat: scaffold Tauri project"
```

---

## Task 6: Node sidecar entry point

**Files:**
- Create: `server/desktop-server.ts`
- Create: `server/tsconfig.json`

- [ ] **Step 1: Create server/tsconfig.json**

```json
{
  "extends": "../tsconfig.json",
  "compilerOptions": {
    "module": "commonjs",
    "moduleResolution": "node",
    "outDir": "../.desktop-build",
    "noEmit": false
  },
  "include": ["desktop-server.ts"]
}
```

- [ ] **Step 2: Create the sidecar entry point**

Create `server/desktop-server.ts`:

```typescript
import path from "path";
import fs from "fs";
import net from "net";
import Database from "better-sqlite3";
import { seed } from "../src/lib/db/seed";

async function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

function dbIsEmpty(dbPath: string): boolean {
  if (!fs.existsSync(dbPath)) return true;
  const db = new Database(dbPath);
  try {
    const row = db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='app_user'",
      )
      .get();
    if (!row) return true;
    const user = db.prepare("SELECT id FROM app_user LIMIT 1").get();
    return !user;
  } finally {
    db.close();
  }
}

async function main() {
  const appDataDir =
    process.env.MORRIS_APP_DATA_DIR ??
    path.join(process.env.HOME ?? "/tmp", ".morris");

  fs.mkdirSync(appDataDir, { recursive: true });
  fs.mkdirSync(path.join(appDataDir, "uploads"), { recursive: true });

  const dbPath = path.join(appDataDir, "morris.db");
  const uploadsDir = path.join(appDataDir, "uploads");

  // Set env vars BEFORE importing Next.js/server code
  process.env.DATABASE_URL = dbPath;
  process.env.UPLOADS_DIR = uploadsDir;
  process.env.NODE_ENV = "production";

  // Auto-seed on first launch
  if (dbIsEmpty(dbPath)) {
    console.log("[morris] seeding new database at", dbPath);
    seed(dbPath);
  }

  const port = await findFreePort();

  // Dynamic import so env vars are honored
  const next = require("next");
  const app = next({ dev: false, dir: path.resolve(__dirname, "..") });
  await app.prepare();
  const handle = app.getRequestHandler();

  const http = require("http");
  const server = http.createServer((req: any, res: any) => handle(req, res));

  server.listen(port, "127.0.0.1", () => {
    // Rust reads this line to know which port to load
    console.log(`MORRIS_PORT=${port}`);
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((err) => {
  console.error("[morris] fatal:", err);
  process.exit(1);
});
```

- [ ] **Step 3: Verify sidecar starts against dev build**

```bash
pnpm build
MORRIS_APP_DATA_DIR=/tmp/morris-test node --experimental-transform-types -r tsx server/desktop-server.ts
```

Expected output includes `MORRIS_PORT=<number>`. In another terminal, `curl http://127.0.0.1:<port>/api/health` returns `{"status":"ok",...}`. Kill with Ctrl+C.

- [ ] **Step 4: Add desktop-server dev script**

In `package.json`, add to `"scripts"`:

```json
"desktop:server": "tsx server/desktop-server.ts"
```

- [ ] **Step 5: Commit**

```bash
git add server/ package.json pnpm-lock.yaml
git commit -m "feat: Node.js desktop sidecar server entry point"
```

---

## Task 7: Compile sidecar to single binary with pkg

**Files:**
- Modify: `package.json`
- Create: `server/pkg.config.json`

- [ ] **Step 1: Install @yao-pkg/pkg**

```bash
pnpm add -D @yao-pkg/pkg
```

- [ ] **Step 2: Create pkg.config.json**

Create `server/pkg.config.json`:

```json
{
  "name": "morris-server",
  "bin": "desktop-server.ts",
  "pkg": {
    "scripts": [
      "../.next/standalone/**/*.js",
      "../.next/server/**/*.js"
    ],
    "assets": [
      "../.next/**/*",
      "../node_modules/better-sqlite3/build/Release/*.node",
      "../node_modules/next/**/*"
    ],
    "targets": ["node22-linux-x64", "node22-macos-x64", "node22-win-x64"],
    "outputPath": "../src-tauri/binaries"
  }
}
```

- [ ] **Step 3: Add pkg build script**

In `package.json` `"scripts"`, add:

```json
"build:sidecar": "pnpm build && pkg -c server/pkg.config.json server/desktop-server.ts"
```

- [ ] **Step 4: Build for current platform and verify**

```bash
pnpm build:sidecar
ls src-tauri/binaries/
```

Expected: shows platform-specific binary (e.g. `morris-server-linux`).

- [ ] **Step 5: Smoke-test the compiled binary**

```bash
MORRIS_APP_DATA_DIR=/tmp/morris-pkg-test ./src-tauri/binaries/morris-server-linux &
sleep 3
curl http://127.0.0.1:$(grep MORRIS_PORT /tmp/morris-pkg-test-port || echo 3000)/api/health
# Or manually grep the binary's stdout for MORRIS_PORT=
kill %1
```

Expected: `/api/health` returns 200 OK. (Note: for a cleaner smoke test, add a fixed-port fallback via `MORRIS_FIXED_PORT` env, then hit that.)

- [ ] **Step 6: Commit**

```bash
git add package.json pnpm-lock.yaml server/pkg.config.json
git commit -m "feat: bundle sidecar as single binary via @yao-pkg/pkg"
```

---

## Task 8: Rust sidecar spawner

**Files:**
- Modify: `src-tauri/src/main.rs`
- Modify: `src-tauri/tauri.conf.json`
- Modify: `src-tauri/Cargo.toml`

- [ ] **Step 1: Add tauri-plugin-shell for sidecar support**

Edit `src-tauri/Cargo.toml`. Add to `[dependencies]`:

```toml
tauri-plugin-shell = "2"
```

- [ ] **Step 2: Declare the sidecar in tauri.conf.json**

Edit `src-tauri/tauri.conf.json`. Under `"bundle"` (or top level `"tauri"` depending on version), add:

```json
"externalBin": ["binaries/morris-server"]
```

Under `"app" -> "security"` add the scope permission:

```json
"assetProtocol": {
  "enable": true,
  "scope": ["**"]
}
```

- [ ] **Step 3: Rewrite src-tauri/src/main.rs**

Replace contents with:

```rust
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::io::{BufRead, BufReader};
use std::sync::mpsc;
use std::thread;

use tauri::{Manager, WindowEvent};
use tauri_plugin_shell::process::CommandEvent;
use tauri_plugin_shell::ShellExt;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("cannot resolve app data dir");
            std::fs::create_dir_all(&app_data_dir).ok();

            let sidecar = app
                .shell()
                .sidecar("morris-server")
                .expect("sidecar binary missing")
                .env("MORRIS_APP_DATA_DIR", app_data_dir.to_string_lossy().to_string());

            let (mut rx, _child) = sidecar.spawn().expect("failed to spawn sidecar");

            let (port_tx, port_rx) = mpsc::channel::<u16>();

            tauri::async_runtime::spawn(async move {
                while let Some(event) = rx.recv().await {
                    if let CommandEvent::Stdout(line_bytes) = event {
                        let line = String::from_utf8_lossy(&line_bytes);
                        if let Some(s) = line.strip_prefix("MORRIS_PORT=") {
                            if let Ok(port) = s.trim().parse::<u16>() {
                                let _ = port_tx.send(port);
                            }
                        }
                        eprintln!("[sidecar] {}", line.trim_end());
                    }
                }
            });

            // Block until port is known (with a reasonable timeout)
            let port = port_rx
                .recv_timeout(std::time::Duration::from_secs(30))
                .expect("sidecar failed to report port");

            let url = format!("http://127.0.0.1:{}", port);
            let window = app
                .get_webview_window("main")
                .expect("main window missing");
            window
                .eval(&format!("window.location.replace('{}')", url))
                .expect("failed to navigate");

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { .. } = event {
                // Sidecar is killed when the app exits (child process lifetime)
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

- [ ] **Step 4: Try `pnpm tauri:dev`**

```bash
pnpm build:sidecar
pnpm tauri:dev
```

Expected: a native window opens, loads the app, stash page renders. Check `~/.config/morris/morris.db` was created.

- [ ] **Step 5: Verify data persists**

In the Tauri window, create a test item. Close the window. Re-run `pnpm tauri:dev`. Item should still be there.

- [ ] **Step 6: Commit**

```bash
git add src-tauri/
git commit -m "feat: Rust sidecar spawner wires Node server into Tauri webview"
```

---

## Task 9: Desktop icons

**Files:**
- Replace: `src-tauri/icons/*`

- [ ] **Step 1: Generate icons from morris.png using Tauri CLI**

```bash
pnpm tauri icon public/assets/morris.png
```

Expected: regenerates `src-tauri/icons/` with all required formats (`.png`, `.ico`, `.icns`).

- [ ] **Step 2: Run `tauri:dev` and confirm window icon**

```bash
pnpm tauri:dev
```

Expected: taskbar/dock shows Morris cat icon.

- [ ] **Step 3: Commit**

```bash
git add src-tauri/icons/
git commit -m "feat: desktop app icons generated from Morris logo"
```

---

## Task 10: Desktop build produces an installer

**Files:**
- (verification only, no source changes)

- [ ] **Step 1: Produce a release build**

```bash
pnpm tauri:build
```

Expected (on Linux): `src-tauri/target/release/bundle/appimage/morris_*.AppImage` and `deb/morris_*.deb`.

- [ ] **Step 2: Smoke-test the AppImage on a fresh path**

```bash
chmod +x src-tauri/target/release/bundle/appimage/morris_*.AppImage
rm -rf /tmp/test-morris-data
MORRIS_APP_DATA_DIR=/tmp/test-morris-data ./src-tauri/target/release/bundle/appimage/morris_*.AppImage
```

Expected: app window opens, seeded data appears. Create an item, close the app, reopen — item persists.

- [ ] **Step 3: Confirm web build still clean**

```bash
rm -f data/morris-e2e.db*
pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build
```

Expected: all pass.

- [ ] **Step 4: Commit the `.tauri-verified` marker file (empty, just to track the verification commit)**

```bash
mkdir -p docs
cat > docs/DESKTOP.md <<'MARKDOWN'
# Morris Desktop Build

Morris ships as a native desktop app (Tauri) in addition to the web/PWA build.

## Prerequisites

- Node.js 22+, pnpm 10+
- Rust toolchain (install via https://rustup.rs)
- Linux: `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`
- macOS: Xcode Command Line Tools
- Windows: WebView2 runtime (pre-installed on Windows 11)

## Dev loop

```bash
pnpm build:sidecar    # compile Node sidecar binary
pnpm tauri:dev        # native window with hot-reload of Next.js
```

## Release build

```bash
pnpm build:sidecar
pnpm tauri:build
```

Installers land in `src-tauri/target/release/bundle/`:
- Linux: `.AppImage`, `.deb`
- macOS: `.dmg`, `.app`
- Windows: `.msi`, `.exe`

## Where data lives

User data is stored in the OS's per-user app-data directory:
- Linux: `~/.config/com.morris.app/`
- macOS: `~/Library/Application Support/com.morris.app/`
- Windows: `%APPDATA%\com.morris.app\`

Each contains `morris.db` plus an `uploads/` subdirectory.

## Known limitations

- First launch compiles Rust code (~1-2 minutes).
- Code signing not configured — desktop OSes will warn on first launch.
- Auto-updater not configured.
MARKDOWN
```

- [ ] **Step 5: Commit the docs**

```bash
git add docs/DESKTOP.md
git commit -m "docs: desktop build instructions"
```

---

## Task 11: README pointer

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Add desktop section to README**

Open `README.md`. After the "Getting started" section, add:

```markdown
## Desktop app

Morris also ships as a native desktop app (Linux, macOS, Windows) via Tauri. See [docs/DESKTOP.md](docs/DESKTOP.md) for build instructions.

```bash
pnpm build:sidecar    # compile Node sidecar
pnpm tauri:build      # produce platform installer
```
```

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs: README points at desktop build"
```

---

## Task 12: Verification before merge request

**Files:**
- (no source changes)

- [ ] **Step 1: Full verification sweep**

```bash
pnpm typecheck
pnpm test
rm -f data/morris-e2e.db*
pnpm test:e2e
pnpm build
pnpm build:sidecar
pnpm tauri:build
```

All must pass. Total count: 53+ unit tests, 191 E2E tests.

- [ ] **Step 2: Manual walkthrough**

Launch the AppImage. Verify:
- Stash page loads with seeded items
- Create a new item, data persists across restart
- Search works
- Upload an image, it saves and displays
- No service worker registers (DevTools → Application → Service Workers should be empty)
- Offline indicator does not appear (we're not actually offline; sidecar is local)

- [ ] **Step 3: Summarize in a final commit**

```bash
git commit --allow-empty -m "chore: tauri desktop integration complete, awaiting review"
```

- [ ] **Step 4: Push branch, do NOT merge**

```bash
git push -u origin bigfeat/tauri-desktop
```

Stop. Wait for user review.

---

## Self-Review

**Spec coverage:**
- Path abstraction (DATABASE_URL, UPLOADS_DIR) — Task 2 ✓
- Seed auto-run — Task 3 (callable) + Task 6 (invoked on first launch) ✓
- SW skipping in Tauri — Task 4 ✓
- Tauri scaffold — Task 5 ✓
- Node sidecar — Task 6 ✓
- pkg bundling — Task 7 ✓
- Rust sidecar spawner — Task 8 ✓
- Icons — Task 9 ✓
- Build + docs — Tasks 10, 11 ✓
- Verification — Task 12 ✓

**Placeholder scan:** All code blocks contain full content; no "TBD" or "handle edge cases" hand-waving.

**Type consistency:** `MORRIS_APP_DATA_DIR` used consistently between sidecar (server/desktop-server.ts) and spawner (src-tauri/src/main.rs). `MORRIS_PORT=<n>` stdout marker matches between sidecar print and Rust parser. `UPLOADS_DIR` respected in both the uploads POST route and the new `[filename]` streaming route.

**Gaps found:** None after review.

## Out of scope (explicitly)

- Code signing (certs per platform)
- Auto-updater (needs release server)
- Deep OS integrations (file associations, system tray)
- Cross-building Mac/Windows from Linux (use CI matrix later)
- Migrating existing web user data into the desktop app
