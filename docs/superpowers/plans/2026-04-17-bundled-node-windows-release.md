# Bundled Node.js Sidecar + Multi-Platform Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a self-contained Windows `.msi` installer (plus macOS `.dmg` and Linux `.AppImage`/`.deb`) with Node.js bundled as a Tauri external binary, produced automatically by a GitHub Actions release workflow on tag push. End-user installs Morris on a fresh Windows machine with zero prerequisites.

**Architecture:**

```
┌─────────────── build time (per platform) ───────────────┐
│  fetch-node-sidecar.mjs                                  │
│      ↓ downloads Node 22 LTS for <target-triple>         │
│  src-tauri/binaries/node-<target-triple>[.exe]           │
│      ↓ referenced by tauri.conf.json's externalBin       │
│  Tauri bundler → .msi / .dmg / .AppImage / .deb          │
│    (Node binary embedded inside)                         │
└──────────────────────────────────────────────────────────┘

┌─────────────── runtime (end-user machine) ──────────────┐
│  Installer extracts app + bundled Node                   │
│      ↓                                                   │
│  Tauri Rust shell launches the sidecar via              │
│      app.shell().sidecar("node")                         │
│      ↓ auto-resolves to the bundled binary              │
│  Node serves .next/standalone/server.js on free port    │
│      ↓                                                   │
│  WebKit/WebView2 loads 127.0.0.1:<port>                  │
└──────────────────────────────────────────────────────────┘
```

The `MORRIS_NODE_BIN` override stays (useful for dev / troubleshooting) but the default path uses the bundled Node — so a fresh machine with no Node installed works.

**Tech Stack:** Tauri 2.10 + `tauri-plugin-shell`, Node 22 LTS (pinned), GitHub Actions with `tauri-apps/tauri-action@v0`, matrix across `windows-latest` / `macos-latest` (arm64) / `macos-13` (x64) / `ubuntu-22.04` (x64).

**Branch:** `bigfeat/bundled-node-windows-release` (already cut off `main`). Do **not** merge without explicit user permission.

---

## Scope

**In scope:**
- Download Node 22 LTS during build for the active target triple
- Declare Node as a Tauri external binary (`bundle.externalBin`)
- Switch the Rust sidecar spawn from `std::process::Command::new(node_bin)` to `app.shell().sidecar("node")`
- Capabilities file update so the shell plugin accepts the sidecar
- Retain `MORRIS_NODE_BIN` env override for dev/troubleshooting (skipping the bundled binary path)
- GitHub Actions release workflow — tag-driven + `workflow_dispatch` manual trigger
- Release artifacts: `.msi` (Windows x64), `.dmg` (mac arm64 + x64), `.AppImage` and `.deb` (Linux x64) attached to the GitHub Release
- Update `docs/DESKTOP.md` and `README.md`

**Out of scope (documented; revisit later):**
- Code signing (Apple notarisation, Windows Authenticode) — requires certs + org setup; first-launch warnings on end-user machines are expected until this lands
- Auto-updater — Tauri has an updater plugin but needs a signed update feed
- Linux ARM64 — `ubuntu-22.04` matrix entry is x64 only; adding arm64 is another CI entry + tested hardware
- Shrinking the bundled sidecar (`.next/standalone` + Node together are ~70 MB per platform pre-compression); optimisations like `--cpu`/`--os` filtering on the npm install and pruning `@next/swc-*` unused platforms are a separate perf task
- Auto-publishing release notes / CHANGELOG — plan just drops the artifacts into a tag release; release notes are hand-written

---

## File Structure

Files created:
- `scripts/fetch-node-sidecar.mjs` — fetches and extracts Node for a given target triple
- `.github/workflows/release.yml` — multi-platform release pipeline
- `docs/RELEASING.md` — short human runbook (how to cut a release)

Files modified:
- `src-tauri/Cargo.toml` — add `tauri-plugin-shell`
- `src-tauri/src/lib.rs` — initialise the shell plugin; replace `Command::new(node_bin)` path with `app.shell().sidecar("node")`; keep `MORRIS_NODE_BIN` escape hatch
- `src-tauri/tauri.conf.json` — add `bundle.externalBin: ["binaries/node"]`
- `src-tauri/capabilities/default.json` — allow the `node` sidecar
- `scripts/build-desktop.mjs` — call `fetch-node-sidecar.mjs` for the current platform as a pre-step
- `.gitignore` — ignore `src-tauri/binaries/` (fetched, never committed)
- `docs/DESKTOP.md` — drop the "host Node required" caveat; add "triggering a release" pointer
- `README.md` — update the Desktop section with the new story
- `package.json` — add `fetch:node-sidecar` script for manual invocation

---

## Task 1: Node-fetch script

**Files:**
- Create: `scripts/fetch-node-sidecar.mjs`
- Modify: `.gitignore`
- Modify: `package.json`

Goal: a Node script that takes a Rust target triple (or auto-detects the host) and places the correct Node binary at `src-tauri/binaries/node-<triple>[.exe]`. Idempotent; skips when the file already exists with the expected version (tracked via a sidecar `.version` file).

- [ ] **Step 1: Design the version + triple table**

Pin Node 22 LTS. The constant lives at the top of the script and is what we bump when we want a newer Node:

```javascript
const NODE_VERSION = "v22.14.0";
```

Rust target triples → Node download URL + archive member to extract:

| Target triple | URL | Member |
|---|---|---|
| `x86_64-unknown-linux-gnu` | `node-v22.14.0-linux-x64.tar.xz` | `node-v22.14.0-linux-x64/bin/node` |
| `aarch64-unknown-linux-gnu` | `node-v22.14.0-linux-arm64.tar.xz` | `node-v22.14.0-linux-arm64/bin/node` |
| `x86_64-apple-darwin` | `node-v22.14.0-darwin-x64.tar.xz` | `node-v22.14.0-darwin-x64/bin/node` |
| `aarch64-apple-darwin` | `node-v22.14.0-darwin-arm64.tar.xz` | `node-v22.14.0-darwin-arm64/bin/node` |
| `x86_64-pc-windows-msvc` | `node-v22.14.0-win-x64.zip` | `node-v22.14.0-win-x64/node.exe` |

All URLs are under `https://nodejs.org/dist/v22.14.0/`.

- [ ] **Step 2: Create the script**

Create `scripts/fetch-node-sidecar.mjs`:

```javascript
#!/usr/bin/env node
/**
 * Fetch Node.js for a given Rust target triple and place it at
 * src-tauri/binaries/node-<triple>[.exe] for Tauri's externalBin.
 *
 * Usage:
 *   node scripts/fetch-node-sidecar.mjs                   # auto-detect host target
 *   node scripts/fetch-node-sidecar.mjs --target <triple> # explicit
 *
 * Idempotent: a sidecar ".version" file records what's installed.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const NODE_VERSION = "v22.14.0";

const TARGETS = {
  "x86_64-unknown-linux-gnu":   { archive: "node-v22.14.0-linux-x64.tar.xz",    member: "node-v22.14.0-linux-x64/bin/node",    out: "node",     sidecarExt: "" },
  "aarch64-unknown-linux-gnu":  { archive: "node-v22.14.0-linux-arm64.tar.xz",  member: "node-v22.14.0-linux-arm64/bin/node",  out: "node",     sidecarExt: "" },
  "x86_64-apple-darwin":        { archive: "node-v22.14.0-darwin-x64.tar.xz",   member: "node-v22.14.0-darwin-x64/bin/node",   out: "node",     sidecarExt: "" },
  "aarch64-apple-darwin":       { archive: "node-v22.14.0-darwin-arm64.tar.xz", member: "node-v22.14.0-darwin-arm64/bin/node", out: "node",     sidecarExt: "" },
  "x86_64-pc-windows-msvc":     { archive: "node-v22.14.0-win-x64.zip",         member: "node-v22.14.0-win-x64/node.exe",      out: "node.exe", sidecarExt: ".exe" },
};

function hostTriple() {
  const plat = process.platform;
  const arch = process.arch;
  if (plat === "linux" && arch === "x64") return "x86_64-unknown-linux-gnu";
  if (plat === "linux" && arch === "arm64") return "aarch64-unknown-linux-gnu";
  if (plat === "darwin" && arch === "arm64") return "aarch64-apple-darwin";
  if (plat === "darwin" && arch === "x64") return "x86_64-apple-darwin";
  if (plat === "win32" && arch === "x64") return "x86_64-pc-windows-msvc";
  throw new Error(`Unsupported host platform: ${plat}/${arch}`);
}

async function download(url, dest) {
  console.log(`[fetch-node] GET ${url}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed ${res.status}: ${url}`);
  const out = createWriteStream(dest);
  const reader = res.body.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    out.write(value);
  }
  await new Promise((resolve) => out.end(resolve));
}

function extractTarXz(archive, member, outPath) {
  // tar -xf handles .tar.xz on Linux / macOS; on modern Windows (10+) tar.exe is bundled.
  const tmp = path.join(tmpdir(), `morris-node-${Date.now()}`);
  mkdirSync(tmp, { recursive: true });
  const res = spawnSync("tar", ["-xf", archive, "-C", tmp, member], { stdio: "inherit" });
  if (res.status !== 0) throw new Error("tar extraction failed");
  const extracted = path.join(tmp, member);
  if (!existsSync(extracted)) throw new Error(`tar output missing: ${extracted}`);
  // chmod so the bundler preserves exec bits
  spawnSync("chmod", ["+x", extracted]);
  // Move into place
  mkdirSync(path.dirname(outPath), { recursive: true });
  spawnSync("mv", [extracted, outPath]);
  rmSync(tmp, { recursive: true, force: true });
}

function extractZip(archive, member, outPath) {
  // unzip works cross-platform (PowerShell has Expand-Archive; Windows runners have unzip via Git Bash).
  // Safer: use Node built-in stream — but no std lib. Shell out to `tar` which on Win 10+ handles zips.
  const tmp = path.join(tmpdir(), `morris-node-${Date.now()}`);
  mkdirSync(tmp, { recursive: true });
  const res = spawnSync("tar", ["-xf", archive, "-C", tmp, member], { stdio: "inherit" });
  if (res.status !== 0) throw new Error("zip extraction via tar failed");
  const extracted = path.join(tmp, member);
  if (!existsSync(extracted)) throw new Error(`zip output missing: ${extracted}`);
  mkdirSync(path.dirname(outPath), { recursive: true });
  spawnSync(process.platform === "win32" ? "move" : "mv", [extracted, outPath]);
  rmSync(tmp, { recursive: true, force: true });
}

async function main() {
  const argv = process.argv.slice(2);
  const targetFlagIdx = argv.indexOf("--target");
  const target = targetFlagIdx >= 0 ? argv[targetFlagIdx + 1] : hostTriple();
  const config = TARGETS[target];
  if (!config) throw new Error(`Unknown target: ${target}`);

  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const repoRoot = path.resolve(__dirname, "..");
  const binDir = path.join(repoRoot, "src-tauri", "binaries");
  const sidecarPath = path.join(binDir, `node-${target}${config.sidecarExt}`);
  const versionFile = `${sidecarPath}.version`;

  // Idempotency check
  const installed = existsSync(versionFile) ? readFileSync(versionFile, "utf8").trim() : null;
  if (installed === NODE_VERSION && existsSync(sidecarPath)) {
    console.log(`[fetch-node] ${target}: already ${NODE_VERSION} at ${sidecarPath}`);
    return;
  }

  mkdirSync(binDir, { recursive: true });
  const archivePath = path.join(binDir, config.archive);
  const url = `https://nodejs.org/dist/${NODE_VERSION}/${config.archive}`;
  await download(url, archivePath);

  if (config.archive.endsWith(".tar.xz")) {
    extractTarXz(archivePath, config.member, sidecarPath);
  } else {
    extractZip(archivePath, config.member, sidecarPath);
  }

  // Leave a checksum for future integrity checks (not yet verified against nodejs.org's SHASUMS256.txt).
  const hash = createHash("sha256").update(readFileSync(sidecarPath)).digest("hex");
  writeFileSync(versionFile, NODE_VERSION);
  writeFileSync(`${sidecarPath}.sha256`, hash);

  // Cleanup archive
  rmSync(archivePath, { force: true });

  console.log(`[fetch-node] ${target}: Node ${NODE_VERSION} installed at ${sidecarPath} (sha256 ${hash.slice(0, 12)}…)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
```

- [ ] **Step 3: Run the script for the host platform**

```bash
node scripts/fetch-node-sidecar.mjs
ls -la src-tauri/binaries/
src-tauri/binaries/node-x86_64-unknown-linux-gnu --version
```

Expected: file exists, `--version` prints `v22.14.0`.

- [ ] **Step 4: Verify idempotency**

```bash
node scripts/fetch-node-sidecar.mjs
```

Expected: prints `already v22.14.0`, no download.

- [ ] **Step 5: Add package.json script + update .gitignore**

In `package.json`'s `"scripts"`:

```json
"fetch:node-sidecar": "node scripts/fetch-node-sidecar.mjs"
```

In `.gitignore` (next to the existing Tauri ignores):

```
# Bundled Node sidecar — fetched at build time, never committed
src-tauri/binaries/
```

If a prior `src-tauri/binaries/` ignore already exists, confirm it still matches.

- [ ] **Step 6: Commit**

```bash
git add scripts/fetch-node-sidecar.mjs package.json .gitignore
git commit -m "feat(desktop): fetch-node-sidecar script pins Node 22 per target triple"
```

---

## Task 2: Wire the fetch into the desktop build pipeline

**Files:**
- Modify: `scripts/build-desktop.mjs`

Goal: `pnpm tauri:build` automatically fetches the right Node binary for the active target before invoking the bundler. Developers never think about it.

- [ ] **Step 1: Read the existing `scripts/build-desktop.mjs`**

Confirm its flow: `pnpm build` → copy static/public → mirror standalone → npm install in bundled-server. We're adding one step at the start: `node scripts/fetch-node-sidecar.mjs`.

- [ ] **Step 2: Prepend the fetch step**

Near the top of `main()` (after `const skipSidecarInstall = …` but before the first real work), call the fetch synchronously:

```javascript
// Fetch the Node sidecar binary for the host platform before Tauri bundles.
// A CI job targeting a different triple should invoke fetch-node-sidecar.mjs
// itself before `pnpm tauri:build`, passing --target explicitly.
const fetchResult = spawnSync(
  "node",
  [path.join(__dirname, "fetch-node-sidecar.mjs")],
  { stdio: "inherit", cwd: projectRoot, env: process.env },
);
if (fetchResult.status !== 0) {
  console.error("[build-desktop] fetch-node-sidecar.mjs failed");
  process.exit(fetchResult.status ?? 1);
}
```

Note the existing `spawnSync` is already imported; no new imports needed.

- [ ] **Step 3: Verify**

```bash
rm -rf src-tauri/binaries/
pnpm build:desktop
ls src-tauri/binaries/
```

Expected: `node-<host-triple>` present. The rest of `build:desktop` runs as before.

- [ ] **Step 4: Commit**

```bash
git add scripts/build-desktop.mjs
git commit -m "feat(desktop): build:desktop fetches the Node sidecar for the host platform"
```

---

## Task 3: Declare the external binary to Tauri

**Files:**
- Modify: `src-tauri/tauri.conf.json`
- Modify: `src-tauri/capabilities/default.json`

- [ ] **Step 1: Add `externalBin` to the bundle config**

Edit `src-tauri/tauri.conf.json`. In the `"bundle"` object, next to `"resources"`, add:

```json
"externalBin": ["binaries/node"]
```

Tauri expects the path prefix without the triple suffix; the bundler finds `binaries/node-<triple>[.exe]` at build time based on the active Rust target.

- [ ] **Step 2: Allow the node sidecar in the capabilities file**

Open `src-tauri/capabilities/default.json`. Extend `"permissions"` with an explicit shell-execute scope for the node sidecar. The current file is likely:

```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "...",
  "windows": ["main"],
  "permissions": ["core:default"]
}
```

Add `tauri-plugin-shell`'s sidecar permission — the exact identifier depends on the plugin version. For `tauri-plugin-shell = "2"`:

```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "enables the default permissions plus the bundled Node sidecar",
  "windows": ["main"],
  "permissions": [
    "core:default",
    {
      "identifier": "shell:allow-execute",
      "allow": [
        { "name": "node", "sidecar": true, "args": true }
      ]
    }
  ]
}
```

If that identifier name doesn't match your installed plugin version (Tauri schema JSON will error), check `node_modules/@tauri-apps/cli/config.schema.json` or the plugin's README for the current scope name. Common alternatives: `shell:allow-spawn`, `shell:default`. Pick whichever the plugin's README says governs `app.shell().sidecar(...).spawn()`.

- [ ] **Step 3: Verify `tauri:build` still parses the config**

The Rust build side of this task is Task 4 — but we can at least confirm the schema validates:

```bash
pnpm tauri info
```

Expected: no schema errors about `externalBin` or `capabilities`. Actual bundling is tested after Task 4.

- [ ] **Step 4: Commit**

```bash
git add src-tauri/tauri.conf.json src-tauri/capabilities/default.json
git commit -m "feat(desktop): declare Node sidecar as an external binary"
```

---

## Task 4: Switch Rust to the sidecar API

**Files:**
- Modify: `src-tauri/Cargo.toml`
- Modify: `src-tauri/src/lib.rs`

- [ ] **Step 1: Add the shell plugin dependency**

Edit `src-tauri/Cargo.toml`. Under `[dependencies]`:

```toml
tauri-plugin-shell = "2"
```

- [ ] **Step 2: Initialise the plugin**

In `src-tauri/src/lib.rs`, find the `tauri::Builder::default()` chain. Before the existing `.setup(...)` call, add:

```rust
.plugin(tauri_plugin_shell::init())
```

Pick a position that makes sense — e.g., immediately after `Builder::default()`. The existing `tauri_plugin_log::Builder` block stays exactly as-is (it's invoked inside the dev-only branch; don't touch that).

- [ ] **Step 3: Replace the spawn path**

Change the sidecar spawn inside `start_sidecar` (currently `Command::new(node_bin).arg(...).env(...).spawn()?`) to use the shell plugin.

Before:

```rust
let node_bin = locate_node()?;
let child = Command::new(node_bin)
    .arg(&server_js)
    .env("DATABASE_URL", &db_path)
    ...
    .spawn()?;
app.manage(SidecarGuard {
    child: Mutex::new(Some(child)),
});
```

After:

```rust
use tauri_plugin_shell::ShellExt;

// $MORRIS_NODE_BIN still wins — useful for dev / troubleshooting.
if let Ok(override_path) = std::env::var("MORRIS_NODE_BIN") {
    let override_bin = PathBuf::from(override_path);
    if override_bin.exists() {
        // ... existing Command::new path, as before ...
        return spawn_via_process_command(app, override_bin, server_js, db_path, uploads_dir, port);
    }
}

let sidecar_cmd = app
    .shell()
    .sidecar("node")
    .map_err(|e| format!("sidecar resolution failed: {}", e))?
    .arg(&server_js)
    .env("DATABASE_URL", &db_path)
    .env("UPLOADS_DIR", &uploads_dir)
    .env("MORRIS_AUTO_SEED", "1")
    .env("PORT", port.to_string())
    .env("HOSTNAME", "127.0.0.1");

let (_rx, child) = sidecar_cmd
    .spawn()
    .map_err(|e| format!("sidecar spawn failed: {}", e))?;

// The shell plugin returns its own `CommandChild` type — store it so we kill
// the process on app exit. Match the existing SidecarGuard pattern.
app.manage(SidecarGuard {
    child: Mutex::new(Some(child)),
});
```

The `CommandChild` type from `tauri_plugin_shell::process` has `.kill()` — update `SidecarGuard` to store `Option<CommandChild>` instead of `Option<std::process::Child>`. The Drop impl calls `.kill()` and drops the rx channel.

Here is the full replacement shape for `SidecarGuard` (release-mode only; debug-mode guard stays as-is):

```rust
#[cfg(not(debug_assertions))]
struct SidecarGuard {
    child: Mutex<Option<tauri_plugin_shell::process::CommandChild>>,
}

#[cfg(not(debug_assertions))]
impl Drop for SidecarGuard {
    fn drop(&mut self) {
        if let Ok(mut guard) = self.child.lock() {
            if let Some(child) = guard.take() {
                let _ = child.kill();
            }
        }
    }
}
```

And keep `MORRIS_NODE_BIN` as the escape hatch. If the env var is set AND the path exists, fall back to the old `std::process::Command::new(path).spawn()` flow. Extract that flow into a private helper (`spawn_via_process_command`) so both paths stay side-by-side.

Remove the now-unused `locate_node` fn (there is no "find system node" step in the normal path any more).

- [ ] **Step 4: Run `cargo check --release` in src-tauri**

```bash
cd src-tauri && cargo check --release 2>&1 | tail -20
```

Expected: clean compile. If the shell plugin version mismatch shows up, bump the `tauri-plugin-shell` version to match the installed Tauri.

- [ ] **Step 5: Full release build + smoke test (Linux)**

```bash
cd /home/fintan/repos/morris
rm -rf src-tauri/binaries/ src-tauri/target/release/bundle/
APPIMAGE_EXTRACT_AND_RUN=1 NO_STRIP=1 pnpm tauri:build
```

Expected: AppImage produced. The bundle should contain the Node binary at the platform's app-resources location (verify with `find src-tauri/target/release/bundle/appimage/morris.AppDir/ -name 'node*'`).

Launch the AppImage **after temporarily masking system Node** to prove the bundled binary is what's being used:

```bash
rm -rf /tmp/morris-bundled-node-test && mkdir -p /tmp/morris-bundled-node-test
env -i HOME=$HOME PATH=/usr/bin:/bin DISPLAY=$DISPLAY WAYLAND_DISPLAY=$WAYLAND_DISPLAY XDG_RUNTIME_DIR=$XDG_RUNTIME_DIR XDG_DATA_HOME=/tmp/morris-bundled-node-test XDG_CONFIG_HOME=/tmp/morris-bundled-node-test APPIMAGE_EXTRACT_AND_RUN=1 src-tauri/target/release/bundle/appimage/morris_0.1.0_amd64.AppImage > /tmp/morris-bundled.log 2>&1 &
APP_PID=$!
sleep 10
head -30 /tmp/morris-bundled.log
grep "\[morris\]" /tmp/morris-bundled.log
PORT=$(grep -oP 'http://127\.0\.0\.1:\K\d+' /tmp/morris-bundled.log | head -1)
curl -s "http://127.0.0.1:$PORT/api/health"
kill $APP_PID 2>/dev/null
```

`PATH=/usr/bin:/bin` without a system Node would have caused the previous version to fail; now the bundled node should work. If `/usr/bin/node` exists on your machine, also run the test with `PATH=/tmp` (empty dir) to be rigorous.

Expected: `/api/health` returns 200; log shows `[morris] webview navigated to …`; DB is seeded in the test data dir.

- [ ] **Step 6: Commit**

```bash
git add src-tauri/Cargo.toml src-tauri/Cargo.lock src-tauri/src/lib.rs
git commit -m "feat(desktop): spawn the bundled Node sidecar via tauri-plugin-shell"
```

---

## Task 5: GitHub Actions release workflow

**Files:**
- Create: `.github/workflows/release.yml`

- [ ] **Step 1: Create the workflow**

Write `.github/workflows/release.yml`:

```yaml
name: Release

on:
  push:
    tags:
      - 'v*'
  workflow_dispatch:

jobs:
  build:
    strategy:
      fail-fast: false
      matrix:
        include:
          - platform: macos-latest
            target: aarch64-apple-darwin
            args: '--target aarch64-apple-darwin'
          - platform: macos-13
            target: x86_64-apple-darwin
            args: '--target x86_64-apple-darwin'
          - platform: ubuntu-22.04
            target: x86_64-unknown-linux-gnu
            args: ''
          - platform: windows-latest
            target: x86_64-pc-windows-msvc
            args: ''

    runs-on: ${{ matrix.platform }}
    timeout-minutes: 45

    steps:
      - uses: actions/checkout@v4

      - name: Install Linux build deps
        if: matrix.platform == 'ubuntu-22.04'
        run: |
          sudo apt-get update
          sudo apt-get install -y \
            libwebkit2gtk-4.1-dev \
            libgtk-3-dev \
            libayatana-appindicator3-dev \
            librsvg2-dev \
            libsoup-3.0-dev \
            libjavascriptcoregtk-4.1-dev

      - uses: pnpm/action-setup@v4
        with:
          version: 10

      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm

      - uses: dtolnay/rust-toolchain@stable
        with:
          targets: ${{ matrix.target }}

      - name: Cache Rust build
        uses: swatinem/rust-cache@v2
        with:
          workspaces: src-tauri

      - name: Install JS deps
        run: pnpm install --frozen-lockfile

      - name: Fetch the Node sidecar for this target
        run: node scripts/fetch-node-sidecar.mjs --target ${{ matrix.target }}

      - name: Build Tauri bundle
        uses: tauri-apps/tauri-action@v0
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          # Arch AppImage workarounds (no-op on other runners but harmless).
          APPIMAGE_EXTRACT_AND_RUN: '1'
          NO_STRIP: '1'
        with:
          tagName: ${{ github.ref_name }}
          releaseName: 'Morris ${{ github.ref_name }}'
          releaseBody: 'See docs/RELEASING.md for artifact notes. Signed builds are a planned follow-up; first launch will show an unidentified-developer warning on macOS and Windows.'
          releaseDraft: true
          prerelease: false
          args: ${{ matrix.args }}
```

Notes:
- `tauri-action@v0` uploads the produced installers as release assets automatically.
- `releaseDraft: true` means the workflow creates a DRAFT release — you publish manually once you've inspected the artifacts.
- The job runs `pnpm install` + `fetch-node-sidecar` + `pnpm tauri:build` (which itself runs `pnpm build:desktop`). The latter internally runs `fetch-node-sidecar` for the *host* target — that's a no-op on second invocation (idempotent) and fetches the correct triple the first time.
- Mac x64 is `macos-13` (GitHub no longer provides x64 Mac runners on `-latest` post-M1 transition).

- [ ] **Step 2: Validate locally with `act` or by pushing a test tag**

Option A (quick, no external service): use `act` if installed to dry-run the workflow locally — verify syntax only. `act --list` should show the `build` job.

Option B (real run): push a throwaway tag.

```bash
git commit --allow-empty -m "chore: trigger release test"
git tag v0.0.0-test-1
git push origin v0.0.0-test-1
```

Watch the run at `https://github.com/<owner>/morris/actions`. The release created will be a draft — delete it after inspecting.

**Stop** before publishing. This task only verifies the pipeline runs green. Actual release cut is Task 8.

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/release.yml
git commit -m "ci(release): multi-platform Tauri bundle on tag push"
```

---

## Task 6: Docs — DESKTOP.md, README, RELEASING.md

**Files:**
- Modify: `docs/DESKTOP.md`
- Modify: `README.md`
- Create: `docs/RELEASING.md`

- [ ] **Step 1: Update `docs/DESKTOP.md`**

Strip the "Node.js required on PATH" caveat. Replace the relevant paragraph in "Prerequisites":

Old (roughly):
> `node` on the end user's `PATH` — the Rust spawner calls `node <bundled-server>/server.js`. Future work: bundle Node.js. Override location with `MORRIS_NODE_BIN=/path/to/node`.

New:
> **No host Node required.** Morris bundles its own Node.js (22 LTS) via Tauri's external-binary mechanism — end users install one `.msi` / `.dmg` / `.AppImage` and the runtime ships inside. For local development or troubleshooting, set `MORRIS_NODE_BIN=/path/to/node` to bypass the bundled binary.

Also strip the "Known limitations" bullet about `node` being required.

Add a short section on releasing:

```markdown
## Releases

Pushing a `v*` tag triggers `.github/workflows/release.yml`, which builds Windows / macOS / Linux installers and attaches them to a **draft** GitHub release. Review the draft before publishing.

See [docs/RELEASING.md](RELEASING.md) for the cut-a-release runbook.
```

- [ ] **Step 2: Update `README.md`**

In the "Desktop app" section, replace the Linux/Arch caveats with:

```markdown
## Desktop app

Morris also ships as a native desktop app (Linux, macOS, Windows) via Tauri 2. Node.js is bundled — end users do not need Node or any other runtime installed. See [docs/DESKTOP.md](docs/DESKTOP.md) for architecture notes and [docs/RELEASING.md](docs/RELEASING.md) for how to cut a release.

```bash
pnpm tauri:dev      # run Morris in a native window with hot reload
pnpm tauri:build    # build a self-contained installer for the host platform
```
```

- [ ] **Step 3: Create `docs/RELEASING.md`**

```markdown
# Releasing Morris Desktop

Morris releases are cut by pushing a `v*` git tag. GitHub Actions
(`.github/workflows/release.yml`) builds native installers for Windows,
macOS (arm64 + x64), and Linux, then uploads them to a **draft** release.

## Cutting a release

```bash
git checkout main
git pull --ff-only
git tag v0.2.0     # semver
git push origin v0.2.0
```

Watch the workflow at `https://github.com/<owner>/morris/actions`. When
it finishes (~15–25 min):

1. Open the draft release under the GitHub "Releases" tab.
2. Verify all expected artifacts are attached:
   - `morris_X.Y.Z_x64-setup.exe` and `morris_X.Y.Z_x64_en-US.msi` (Windows)
   - `Morris_X.Y.Z_aarch64.dmg`, `Morris_X.Y.Z_x64.dmg` (macOS)
   - `morris_X.Y.Z_amd64.AppImage`, `morris_X.Y.Z_amd64.deb` (Linux)
3. Smoke-test at least the Windows `.msi` on a clean VM or test machine.
4. Edit the release notes (the workflow seeds a stub — replace with
   real notes from `CHANGELOG.md` or from `git log`).
5. Click **Publish release**.

## Known caveats

- **Code signing is not wired.** Windows will show "Unknown Publisher" and
  SmartScreen warning on first launch. macOS will show "unidentified developer".
  Users can bypass via right-click → Open. Fixing this requires buying certs
  and wiring them into the workflow — tracked as follow-up.
- **No auto-updater.** End users have to download new installers manually
  for now.
- The Node sidecar version is pinned in `scripts/fetch-node-sidecar.mjs`
  (`NODE_VERSION`). Bumping it is a separate PR.

## Manually re-running a failed release

If one platform fails, you can re-run just that job from the Actions page
("Re-run failed jobs"). The other platforms' artifacts stay on the draft
release untouched.

To cut a completely new release, bump the tag (`v0.2.1`) rather than
force-pushing the old one.
```

- [ ] **Step 4: Commit**

```bash
git add docs/DESKTOP.md docs/RELEASING.md README.md
git commit -m "docs: bundled-Node story + release runbook"
```

---

## Task 7: Verification sweep + push (no merge)

- [ ] **Step 1: Clean local build from scratch**

```bash
rm -rf src-tauri/binaries/ src-tauri/target/release/bundle/ src-tauri/bundled-server/ .next/
pnpm typecheck
pnpm test
rm -f data/morris-e2e.db*
pnpm test:e2e
pnpm build
APPIMAGE_EXTRACT_AND_RUN=1 NO_STRIP=1 pnpm tauri:build
```

Expected: everything green. The final `tauri:build` produces a fresh AppImage + .deb + .rpm.

- [ ] **Step 2: Smoke-test the AppImage without host Node**

```bash
rm -rf /tmp/morris-prod-test && mkdir -p /tmp/morris-prod-test
env -i HOME=$HOME PATH=/usr/bin:/bin DISPLAY=$DISPLAY WAYLAND_DISPLAY=$WAYLAND_DISPLAY XDG_RUNTIME_DIR=$XDG_RUNTIME_DIR XDG_DATA_HOME=/tmp/morris-prod-test XDG_CONFIG_HOME=/tmp/morris-prod-test APPIMAGE_EXTRACT_AND_RUN=1 src-tauri/target/release/bundle/appimage/morris_0.1.0_amd64.AppImage > /tmp/morris-prod.log 2>&1 &
APP_PID=$!
sleep 12
# Confirm bundled-node is what's running:
grep -E "node.*server.js|\[morris\]" /tmp/morris-prod.log
PORT=$(grep -oP 'http://127\.0\.0\.1:\K\d+' /tmp/morris-prod.log | head -1)
curl -s "http://127.0.0.1:$PORT/api/health"
kill $APP_PID 2>/dev/null
```

Expected: `/api/health` returns 200; no "command not found: node" errors; the spawned node process resolves from within the AppImage.

- [ ] **Step 3: Push branch — do NOT merge**

```bash
git push -u origin bigfeat/bundled-node-windows-release
```

Stop. Surface to the user:
- "Branch pushed, all verifications green, ready for review"
- "Consider cutting a test tag (`v0.0.0-rc1`) so the Actions workflow exercises the real pipeline"
- "Do NOT merge until user confirms"

---

## Task 8: Cut the first real Windows release (user-driven)

**Note:** This task is executed by the user, not by a subagent. The controller documents the intended sequence but doesn't perform it.

- [ ] **Step 1: User merges `bigfeat/bundled-node-windows-release` to main**

Only after user explicit permission. Standard fast-forward merge + push.

- [ ] **Step 2: User tags and pushes**

```bash
git tag v0.1.0
git push origin v0.1.0
```

- [ ] **Step 3: Workflow builds + drops artifacts in a draft release**

User watches the run, downloads the Windows `.msi`, installs it on a Windows machine, verifies:
- App launches to the Morris UI (no white screen, no "Node not found")
- Items from seed data appear
- Creating an item persists across restart
- Data directory is at `%APPDATA%\com.morris.app\`

If all green: user edits release notes, publishes the release.

---

## Self-Review

**Spec coverage:**
- Bundled Node per platform → Tasks 1–4 ✓
- GitHub Actions release workflow → Task 5 ✓
- Windows target specifically → matrix entry in Task 5, Task 8 for end-to-end proof
- Docs → Task 6 ✓
- Verification → Task 7 + Task 8 ✓

**Placeholder scan:** No "TODO" / "handle appropriately" / "similar to above" — every code block is full content or explicit shell command. The one hand-wavy bit is the capabilities permission identifier (may need a lookup against the installed plugin version); that's called out explicitly as a thing to confirm against `@tauri-apps/cli`'s schema, not left as "figure it out."

**Type consistency:**
- `NODE_VERSION` is a single constant in `fetch-node-sidecar.mjs`; all URLs derive from it.
- Rust target triples are literal strings matching Rust's canonical form (`cargo --print-cfg` / `rustc --print target-list` verification is implicit — if a triple is wrong, Task 4 Step 5 fails loudly).
- `SidecarGuard.child` type changes from `std::process::Child` to `tauri_plugin_shell::process::CommandChild` — Task 4 Step 3 spells this out.

**Gaps found during review:**
- The `MORRIS_NODE_BIN` override was going to be removed entirely; walked that back because it's useful for dev/troubleshooting. The plan now keeps it as an explicit escape hatch.
- `tauri-plugin-shell` permission identifier may vary by version — Task 3 Step 2 now documents how to confirm against the installed schema rather than asserting one name.
- Windows x64 runner for macOS builds is `macos-13`, not `macos-latest` (which is arm64). Matrix corrected.

## Out of scope (explicitly)

- Apple notarisation / Windows Authenticode signing
- Auto-updater feed + signing key infrastructure
- Linux ARM64 builds
- Shrinking the bundled `.next/standalone` + Node combined footprint
- End-user marketing site / download page
- Linux .rpm / Snap / Flatpak variants (Tauri produces .rpm by default on Fedora-like runners; we're only running Ubuntu, so just .deb + .AppImage)
