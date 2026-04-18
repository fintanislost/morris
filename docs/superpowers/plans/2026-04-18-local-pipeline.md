# Local Linux + Windows Build Pipeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One local command (`pnpm build:local`) produces both Linux (`.AppImage` + `.deb`) and Windows (`.exe`, ideally `.msi`) installers from this Arch Linux machine, with all output landing in gitignored `dist/linux/` and `dist/windows/` directories inside the repo.

**Architecture:**

```
┌───────────────── pnpm build:local ─────────────────┐
│                                                     │
│  1. Build Linux natively                            │
│     • fetch-node-sidecar --target ...linux-gnu      │
│     • build-desktop (npm install, normal)           │
│     • pnpm tauri build                              │
│     → copy src-tauri/target/release/bundle/*        │
│       to dist/linux/                                │
│                                                     │
│  2. Build Windows via cargo-xwin cross-compile      │
│     • fetch-node-sidecar --target ...windows-msvc   │
│     • build-desktop (npm install with              │
│       npm_config_target_platform=win32 so          │
│       better-sqlite3 fetches the Windows prebuild) │
│     • pnpm tauri build --runner cargo-xwin         │
│       --target x86_64-pc-windows-msvc              │
│     → copy src-tauri/target/.../bundle/*           │
│       to dist/windows/                             │
│                                                     │
└─────────────────────────────────────────────────────┘
```

The already-working GitHub Actions pipeline stays as-is; this plan is additive for the "I just want binaries on my desk" workflow.

**Tech Stack:** `cargo-xwin` (MSVC cross-compile from Linux using Microsoft's redistributable toolchain bits via the `xwin` helper), existing Tauri 2 + Node 22 sidecar setup, `npm_config_target_platform` / `npm_config_target_arch` to coax `prebuild-install` into fetching Windows-flavoured native addons.

**Branch:** `feat/local-pipeline` (already cut off `main`).

---

## Scope

**In scope:**
- `cargo-xwin`-based Windows x64 cross-compile from Linux
- Linux x64 native build (already working today)
- `scripts/build-local.mjs` orchestrator that runs both sequentially and stages outputs under gitignored `dist/`
- Minor refactor of `scripts/build-desktop.mjs` to accept a `--target-platform` arg so `npm install` in `bundled-server/` fetches the right platform's prebuilt native addons (currently hardcoded to host platform)
- `.gitignore` entry for `dist/`
- `docs/LOCAL-BUILD.md` walkthrough: prereqs, one-command invocation, troubleshooting, fallback path

**Out of scope:**
- macOS builds — require Apple hardware, documented elsewhere
- Windows Authenticode / code signing — same "buy a cert" problem as the CI path
- Auto-updater
- Windows ARM64 (`aarch64-pc-windows-msvc`) — possible later; x64 only for now
- Replacing the existing GitHub Actions pipeline — this is additive, not a replacement
- Producing a `.msi` if the cross-compile path can't — a Windows-native `.exe` installer (NSIS) is acceptable as MVP; `.msi` is a nice-to-have

**Risk call-outs:**
- `cargo-xwin` + Tauri 2 is a community-supported path, not officially blessed by Tauri. Task 1 is a timeboxed spike: if it doesn't work with our specific stack (tauri-plugin-shell, webkit2gtk ecosystem's Windows mirror `wry`), we fall back to "document a Windows VM setup" in LOCAL-BUILD.md and ship a Linux-only local pipeline with a Windows section for the VM workflow.
- `better-sqlite3` prebuilts for Windows x64 Node 22 exist on the official prebuild-install mirror — this is a known-working path but worth confirming in Task 1 alongside the xwin spike.

---

## File Structure

Files created:
- `scripts/build-local.mjs` — orchestrator
- `docs/LOCAL-BUILD.md` — human-facing walkthrough
- `dist/` (runtime, gitignored) — output root with `linux/` and `windows/` subdirs

Files modified:
- `scripts/build-desktop.mjs` — accept `--target-platform=linux|win32`, pipe into `npm install` env so prebuild-install fetches the right platform's `better-sqlite3`
- `.gitignore` — ignore `dist/`
- `package.json` — add `build:local` and `build:local:linux` / `build:local:windows` scripts
- `docs/DESKTOP.md` — cross-link to the new LOCAL-BUILD.md
- `README.md` — single-line mention of `pnpm build:local` alongside `pnpm tauri:build`

---

## Task 1: cargo-xwin viability spike (timeboxed, ≤1h)

**Why first:** the whole Windows half of this plan assumes `cargo-xwin` works with our Tauri + tauri-plugin-shell + wry stack. Prove it before investing in orchestration.

- [ ] **Step 1: Install prerequisites**

```bash
rustup target add x86_64-pc-windows-msvc
cargo install cargo-xwin --locked
```

`cargo install` may take 5 min. `cargo-xwin` itself is small; the big download (Microsoft's MSVC redistributable bits, ~2 GB) happens on first build invocation and is cached under `~/.cache/cargo-xwin/`.

- [ ] **Step 2: Fetch the Windows Node sidecar**

```bash
node scripts/fetch-node-sidecar.mjs --target x86_64-pc-windows-msvc
ls src-tauri/binaries/node-x86_64-pc-windows-msvc.exe
```

Expected: `node-x86_64-pc-windows-msvc.exe` present (~28 MB on disk, downloaded as ~25 MB `.zip`). Existing fetch-node-sidecar.mjs already supports this target, so this should just work.

- [ ] **Step 3: Attempt a Rust-only cross-compile to confirm the toolchain is installed**

```bash
cd src-tauri
cargo xwin build --release --target x86_64-pc-windows-msvc 2>&1 | tail -40
```

This skips Tauri bundler but exercises the xwin toolchain against our full Rust dep tree (`tauri`, `tauri-plugin-shell`, `tauri-plugin-log`, `wry`, `webview2-com`, `windows` crate). Expected outcome: either `Finished release profile` or a specific link error that tells us what's broken.

**Likely-failure modes and what to do:**
- `wry` wants a `webview2-loader.dll` — xwin fetches this; if it complains, add `--cross-compiler clang` to the cargo-xwin invocation.
- Missing Windows SDK header — xwin cache is incomplete; `cargo xwin --accept-license` on first run.
- Linker errors about `winres` or `embed-resource` — these crates invoke Windows binaries at build time. Solutions exist (mingw replacements); document the failure and attempt the fix.

If none of the fixes work, STOP HERE and jump to Task 8 ("Fallback: document the Windows VM path"). Reuse any successful Rust parts.

- [ ] **Step 4: Attempt the full Tauri build via cargo-xwin**

```bash
cd /home/fintan/repos/morris
rm -rf src-tauri/bundled-server/ src-tauri/target/x86_64-pc-windows-msvc/
# Tell build-desktop to install Windows-flavoured native addons:
MORRIS_TARGET_PLATFORM=win32 pnpm build:desktop
# Then run Tauri's bundler under cargo-xwin:
pnpm tauri build --runner cargo-xwin --target x86_64-pc-windows-msvc 2>&1 | tail -40
```

`MORRIS_TARGET_PLATFORM=win32` is a new env var we'll plumb through in Task 3. For this step, it's OK if it's unrecognised yet — the spike is about the Tauri build itself, not the perfect install. If the existing Linux `bundled-server/` is what's present at this stage, the `.node` file inside it will be wrong-platform but the Tauri BUILD step doesn't actually EXECUTE it, so the build can still succeed and produce an artifact that would be broken at launch time. That's acceptable for the spike — we'll fix the native-addon platform targeting in Task 3.

Expected output (on success): `src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/morris_0.1.0_x64-setup.exe` and possibly `bundle/msi/morris_0.1.0_x64_en-US.msi`. `.msi` requires WiX; if the Tauri bundler errors about missing WiX, note it — `.exe` via NSIS is sufficient for MVP.

- [ ] **Step 5: Decide path**

Three possible outcomes:

1. **Full success** — both `.exe` and `.msi` produced. Proceed to Task 2.
2. **Partial success** — `.exe` produced, `.msi` fails on WiX. Proceed to Task 2, document `.msi` as a follow-up in LOCAL-BUILD.md's "Known gaps".
3. **Failure** — the build can't get past Rust link errors. Jump to Task 8 (document Windows VM alternative in LOCAL-BUILD.md); cap this branch at Linux-only local pipeline + VM docs.

- [ ] **Step 6: Commit (regardless of outcome)**

```bash
git add .  # may be no-op if only cached xwin files changed
git commit --allow-empty -m "spike: cargo-xwin viability confirmed / failed [see plan Task 1]"
```

The empty commit records the decision point; next tasks branch on it.

---

## Task 2: Platform-aware `build-desktop.mjs`

**Assumes Task 1 Step 5 chose path 1 or 2.**

**Files:**
- Modify: `scripts/build-desktop.mjs`

**Goal:** accept `--target-platform linux|win32` (or env var `MORRIS_TARGET_PLATFORM`) so the `npm install` step in `bundled-server/` fetches the right platform's prebuilt native addons. Default remains host platform so existing flows don't change.

- [ ] **Step 1: Parse the new arg**

Alongside existing `skipBuild` / `skipSidecarInstall` parsing, add:

```javascript
const targetPlatformIdx = process.argv.indexOf("--target-platform");
const targetPlatform = targetPlatformIdx >= 0
  ? process.argv[targetPlatformIdx + 1]
  : process.env.MORRIS_TARGET_PLATFORM ?? process.platform; // "linux" | "win32" | "darwin"

if (!["linux", "win32", "darwin"].includes(targetPlatform)) {
  console.error(`[build-desktop] --target-platform must be linux|win32|darwin, got "${targetPlatform}"`);
  process.exit(1);
}
```

- [ ] **Step 2: Thread the target into the `npm install` env**

In the `npmResult = spawnSync("npm", [...], { env: { ... } })` block, extend the env:

```javascript
env: {
  ...process.env,
  npm_config_target: BUNDLED_NODE_VERSION,
  npm_config_runtime: "node",
  npm_config_build_from_source: "false",
  npm_config_target_platform: targetPlatform,
  npm_config_target_arch: "x64",   // we only target x64 today
},
```

`npm_config_target_platform` is the exact knob `prebuild-install` reads to choose which platform's `.node` binary to fetch.

- [ ] **Step 3: Log the target**

Add one line near the existing install-log:

```javascript
console.log(
  `[build-desktop] installed production deps (flat layout, native addons targeting Node ${BUNDLED_NODE_VERSION} / ${targetPlatform}-x64)`,
);
```

- [ ] **Step 4: Verify default behaviour is unchanged**

```bash
rm -rf src-tauri/bundled-server/
pnpm build:desktop
file src-tauri/bundled-server/node_modules/better-sqlite3/build/Release/better_sqlite3.node
```

Expected: file is an ELF 64-bit Linux shared object (default is host platform, same as before).

- [ ] **Step 5: Verify `--target-platform win32` produces a Windows addon**

```bash
rm -rf src-tauri/bundled-server/
MORRIS_TARGET_PLATFORM=win32 pnpm build:desktop
file src-tauri/bundled-server/node_modules/better-sqlite3/build/Release/better_sqlite3.node
```

Expected: file is a PE32+ executable (DLL) — the Windows `.node` binary. If `prebuild-install` complains it can't find a matching prebuild, `better-sqlite3` may need `--prefer-offline` removed or additional knobs; troubleshoot per their docs.

- [ ] **Step 6: Commit**

```bash
git add scripts/build-desktop.mjs
git commit -m "feat(build-desktop): --target-platform arg for cross-platform native addons"
```

---

## Task 3: `build-local.mjs` orchestrator

**Files:**
- Create: `scripts/build-local.mjs`
- Modify: `package.json` (new scripts)
- Modify: `.gitignore`

**Goal:** one command, `pnpm build:local`, runs both platform builds sequentially, stages artifacts under `dist/`.

- [ ] **Step 1: Ignore `dist/`**

In `.gitignore`, alongside existing Tauri ignores:

```
# Local build outputs
dist/
```

- [ ] **Step 2: Write `scripts/build-local.mjs`**

```javascript
#!/usr/bin/env node
/**
 * Local build pipeline: produce Linux + Windows installers on this machine.
 *
 * Linux: native Tauri build.
 * Windows: cargo-xwin cross-compile + tauri-action-compatible flags.
 *
 * Outputs land in ./dist/<platform>/, which is gitignored.
 *
 * Usage:
 *   pnpm build:local            # both platforms
 *   pnpm build:local --only-linux
 *   pnpm build:local --only-windows
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

const onlyLinux = process.argv.includes("--only-linux");
const onlyWindows = process.argv.includes("--only-windows");

function run(cmd, args, extraEnv = {}) {
  const result = spawnSync(cmd, args, {
    cwd: projectRoot,
    stdio: "inherit",
    env: { ...process.env, ...extraEnv },
  });
  if (result.status !== 0) {
    console.error(`[build-local] ${cmd} ${args.join(" ")} failed with status ${result.status}`);
    process.exit(result.status ?? 1);
  }
}

function stageArtifacts(sourceBundleDir, destDir) {
  if (!existsSync(sourceBundleDir)) {
    console.error(`[build-local] expected bundle dir missing: ${sourceBundleDir}`);
    process.exit(1);
  }
  mkdirSync(destDir, { recursive: true });
  // Walk first-level subdirs (appimage/, deb/, nsis/, msi/, …) and copy the
  // final installer files (the largest file in each subdir is the artifact).
  for (const sub of readdirSync(sourceBundleDir)) {
    const subPath = path.join(sourceBundleDir, sub);
    if (!statSync(subPath).isDirectory()) continue;
    for (const f of readdirSync(subPath)) {
      const full = path.join(subPath, f);
      if (!statSync(full).isFile()) continue;
      // Filter to actual installer extensions.
      if (/\.(AppImage|deb|rpm|exe|msi)$/.test(f)) {
        cpSync(full, path.join(destDir, f));
        console.log(`[build-local] staged ${sub}/${f} → ${destDir}/`);
      }
    }
  }
}

function buildLinux() {
  console.log("\n=== [build-local] Linux x64 ===\n");
  // Fresh bundled-server so Linux-flavoured native addons are in place.
  rmSync(path.join(projectRoot, "src-tauri", "bundled-server"), { recursive: true, force: true });
  rmSync(path.join(projectRoot, "src-tauri", "target", "release", "bundle"), { recursive: true, force: true });
  run("pnpm", ["tauri:build"], {
    APPIMAGE_EXTRACT_AND_RUN: "1",
    NO_STRIP: "1",
    MORRIS_TARGET_PLATFORM: "linux",
  });
  const bundleDir = path.join(projectRoot, "src-tauri", "target", "release", "bundle");
  const destDir = path.join(projectRoot, "dist", "linux");
  rmSync(destDir, { recursive: true, force: true });
  stageArtifacts(bundleDir, destDir);
}

function buildWindows() {
  console.log("\n=== [build-local] Windows x64 ===\n");
  // Fresh bundled-server so Windows-flavoured native addons are in place.
  rmSync(path.join(projectRoot, "src-tauri", "bundled-server"), { recursive: true, force: true });
  rmSync(
    path.join(projectRoot, "src-tauri", "target", "x86_64-pc-windows-msvc", "release", "bundle"),
    { recursive: true, force: true },
  );
  run(
    "pnpm",
    [
      "tauri",
      "build",
      "--runner", "cargo-xwin",
      "--target", "x86_64-pc-windows-msvc",
    ],
    { MORRIS_TARGET_PLATFORM: "win32" },
  );
  const bundleDir = path.join(
    projectRoot,
    "src-tauri",
    "target",
    "x86_64-pc-windows-msvc",
    "release",
    "bundle",
  );
  const destDir = path.join(projectRoot, "dist", "windows");
  rmSync(destDir, { recursive: true, force: true });
  stageArtifacts(bundleDir, destDir);
}

// Sequence
if (onlyWindows) {
  buildWindows();
} else if (onlyLinux) {
  buildLinux();
} else {
  buildLinux();
  buildWindows();
}

console.log("\n[build-local] done — artifacts in ./dist/");
```

- [ ] **Step 3: package.json scripts**

In `"scripts"`:

```json
"build:local": "node scripts/build-local.mjs",
"build:local:linux": "node scripts/build-local.mjs --only-linux",
"build:local:windows": "node scripts/build-local.mjs --only-windows"
```

- [ ] **Step 4: First-run smoke test (Linux half)**

```bash
pnpm build:local:linux
ls dist/linux/
```

Expected: `dist/linux/morris_0.1.0_amd64.AppImage`, `dist/linux/morris_0.1.0_amd64.deb`, maybe `.rpm`.

Verify the AppImage still works end-to-end (same smoke test as the bigfeat's Task 7 verification — `/api/health`, `/api/items`, `/api/locations` all return seeded data).

- [ ] **Step 5: First-run smoke test (Windows half)**

```bash
pnpm build:local:windows
ls dist/windows/
```

Expected: at minimum `dist/windows/morris_0.1.0_x64-setup.exe`. `.msi` too if Task 1 proved WiX works under cargo-xwin.

The actual Windows binary can't be smoke-tested on Linux. Copy it to a Windows machine (physical or VM) via USB / scp / network share and run it there. Document this step in LOCAL-BUILD.md.

- [ ] **Step 6: Commit**

```bash
git add scripts/build-local.mjs package.json .gitignore
git commit -m "feat: local pipeline producing Linux + Windows installers via cargo-xwin"
```

---

## Task 4: Documentation — `docs/LOCAL-BUILD.md`

**Files:**
- Create: `docs/LOCAL-BUILD.md`
- Modify: `docs/DESKTOP.md` (add cross-link)
- Modify: `README.md` (one-line mention)

- [ ] **Step 1: Create `docs/LOCAL-BUILD.md`**

Contents:

```markdown
# Local Desktop Build Pipeline

For when you want Linux + Windows installers without waiting on CI.
macOS is not covered by this pipeline — see [docs/DESKTOP.md](DESKTOP.md)
for the CI-based release flow.

Output lands in gitignored `dist/linux/` and `dist/windows/` under the
repo root.

## One-time setup

```bash
# Rust toolchain + Windows cross-target
rustup target add x86_64-pc-windows-msvc

# cargo-xwin — MSVC cross-compile tooling
cargo install cargo-xwin --locked
# First build invocation downloads ~2 GB of Microsoft redistributable
# toolchain bits into ~/.cache/cargo-xwin/ (one-time).
```

Prerequisites already covered by the regular dev setup:
- Node.js 22+ (for the build scripts)
- pnpm 10+
- Linux build deps (`webkit2gtk-4.1`, `gtk3`, etc. — Arch names)

## Build

```bash
pnpm build:local               # Linux + Windows (sequential, ~10 min)
pnpm build:local:linux         # Linux only (~3 min)
pnpm build:local:windows       # Windows only via cargo-xwin (~7 min)
```

Artifacts produced:

**Linux:**
- `dist/linux/morris_0.1.0_amd64.AppImage` — portable, no install
- `dist/linux/morris_0.1.0_amd64.deb` — Debian/Ubuntu
- `dist/linux/morris-0.1.0-1.x86_64.rpm` — Fedora/openSUSE

**Windows:**
- `dist/windows/morris_0.1.0_x64-setup.exe` — NSIS installer
- `dist/windows/morris_0.1.0_x64_en-US.msi` — WiX installer (if available)

## Testing the Windows binary

Cross-compiled binaries cannot be run on the Linux host. Options:

1. **USB / file transfer** — copy the `.exe` to a Windows machine, double-click.
2. **QEMU/KVM Windows VM** — if you maintain one for other reasons.
3. **WINE** — `wine dist/windows/morris_*-setup.exe`. Works for the NSIS
   installer part but the app's WebView2 runtime won't boot correctly
   under WINE; smoke test is indicative of installer correctness only.

## Known limitations

- Code signing is not applied. Windows SmartScreen shows "Unknown
  Publisher" on first launch.
- Auto-updater is not wired.
- macOS builds are not produced by this pipeline. Contributors with a
  Mac can run `pnpm tauri:build` there directly, or rely on CI (once
  macOS matrix entries are re-enabled in `.github/workflows/release.yml`).
- WiX `.msi` may or may not produce on Linux depending on `cargo-xwin`
  + bundler interop; NSIS `.exe` is the guaranteed output.

## Troubleshooting

**`cargo-xwin` complains about Microsoft license acceptance on first run:**
Add `--accept-license` the first time, or set `XWIN_ACCEPT_LICENSE=1`.

**`prebuild-install` errors about missing Windows binary for better-sqlite3:**
The `scripts/build-desktop.mjs` script already sets
`npm_config_target_platform=win32` for Windows builds. If this still
fails, `better-sqlite3` may not publish a prebuild for your pinned Node
version; bump `NODE_VERSION` in `scripts/fetch-node-sidecar.mjs` to a
version with an available prebuild.

**Linker errors about `windres` or `embed-resource` during Windows build:**
These Rust crates call Windows binaries during `build.rs`. cargo-xwin
usually handles them, but if it doesn't, `apt install llvm` /
`pacman -S llvm` often provides the missing `lld-link` invocation.

## Fallback: Windows VM

If `cargo-xwin` breaks irrecoverably after a toolchain update, the
guaranteed-working alternative is a local Windows VM (QEMU/KVM,
VirtualBox, or Hyper-V on a Windows host):

1. Install Windows 10/11 + Visual Studio Build Tools + Node 22.14.0 + pnpm 10
2. Clone this repo, run `pnpm install`, then `pnpm tauri:build`
3. Copy the produced `.exe` / `.msi` from
   `src-tauri/target/release/bundle/` to the Linux host via the VM's
   shared folder, SCP, or the host-guest clipboard.

VM takes ~2 hr of one-time setup but matches end-user runtime exactly.
```

- [ ] **Step 2: Cross-link from DESKTOP.md**

In `docs/DESKTOP.md`'s "Releases" section, add:

```markdown
For a local build (no CI), see [docs/LOCAL-BUILD.md](LOCAL-BUILD.md).
```

- [ ] **Step 3: README pointer**

In `README.md`'s "Desktop app" section, next to the `pnpm tauri:build` line:

```bash
pnpm build:local    # local Linux + Windows pipeline (see docs/LOCAL-BUILD.md)
```

- [ ] **Step 4: Commit**

```bash
git add docs/LOCAL-BUILD.md docs/DESKTOP.md README.md
git commit -m "docs: local build pipeline walkthrough"
```

---

## Task 5: Verification sweep + push (no merge)

- [ ] **Step 1: Typecheck + unit tests + e2e + web build** (no change from current baseline)

```bash
pnpm typecheck
pnpm test
rm -f data/morris-e2e.db*
pnpm test:e2e
pnpm build
```

Expected: same 68/194/green baseline. (These don't exercise the new scripts; the scripts are infra.)

- [ ] **Step 2: Full local-pipeline run**

```bash
rm -rf dist/ src-tauri/bundled-server/ src-tauri/target/
time pnpm build:local
ls dist/linux/ dist/windows/
```

Expected: both directories populated. Time roughly 10–15 min cold cache (Rust compile dominates; cargo-xwin first run adds ~2 min). Subsequent runs with warm caches drop to ~3 min.

- [ ] **Step 3: Linux smoke test**

```bash
rm -rf /tmp/morris-local-test && mkdir -p /tmp/morris-local-test
env -i HOME=$HOME PATH=/usr/bin:/bin DISPLAY=$DISPLAY WAYLAND_DISPLAY=$WAYLAND_DISPLAY XDG_RUNTIME_DIR=$XDG_RUNTIME_DIR XAUTHORITY=$XAUTHORITY XDG_DATA_HOME=/tmp/morris-local-test XDG_CONFIG_HOME=/tmp/morris-local-test APPIMAGE_EXTRACT_AND_RUN=1 dist/linux/morris_0.1.0_amd64.AppImage > /tmp/morris-local.log 2>&1 &
APP_PID=$!
sleep 15
grep "\[morris\]" /tmp/morris-local.log
PORT=$(grep -oP 'http://127\.0\.0\.1:\K\d+' /tmp/morris-local.log | head -1)
curl -s "http://127.0.0.1:$PORT/api/items" | head -c 400
kill $APP_PID 2>/dev/null; pkill -9 -f bundled-server 2>/dev/null
```

Expected: items endpoint returns seeded data (proves Linux native addons work).

- [ ] **Step 4: Windows binary sanity check (file-level only)**

```bash
file dist/windows/morris_*-setup.exe
```

Expected: `PE32+ executable (GUI) x86-64`. Actual runtime testing is a manual step on a real Windows machine — document in LOCAL-BUILD.md.

- [ ] **Step 5: Push branch — do NOT merge**

```bash
git push -u origin feat/local-pipeline
```

Surface to user:
- Branch pushed, Linux half fully verified
- Windows half produces a binary but needs manual smoke test on Windows hardware
- Do NOT merge until user confirms

---

## Task 8 (fallback): Windows VM documentation only

**Invoked only if Task 1 Step 5 chose "failure" path.**

**Files:**
- Create: `docs/LOCAL-BUILD.md` (VM-only version)
- Modify: `scripts/build-local.mjs` (skip Windows, only build Linux)
- Modify: `package.json` (script exists but produces Linux only; warn on `--only-windows`)

- [ ] **Step 1: Replace Windows section of LOCAL-BUILD.md with the "Fallback" VM walkthrough as the primary path**

Use the "Fallback: Windows VM" section from Task 4 Step 1 as the main Windows-build flow. Remove the cargo-xwin sections.

- [ ] **Step 2: Make `build-local.mjs --only-windows` print an error pointing at the VM instructions**

```javascript
if (onlyWindows) {
  console.error("[build-local] Windows cross-compile is not available on this setup.");
  console.error("See docs/LOCAL-BUILD.md for the Windows VM walkthrough.");
  process.exit(1);
}
```

- [ ] **Step 3: Commit + push**

Same branch, same push, same "no merge" gate.

---

## Self-Review

**Spec coverage:**
- Local pipeline producing Linux artifacts → Tasks 2, 3, 5 ✓
- Local pipeline producing Windows artifacts → Tasks 1, 2, 3, 5 ✓ (with fallback in Task 8 if cross-compile fails)
- Gitignored output directories → Task 3 Step 1 ✓
- One-command invocation → Task 3 Step 3 ✓
- Documentation → Task 4 ✓

**Placeholder scan:** No "TBD" / "handle edge cases". Each task has concrete shell commands, specific file paths, expected outputs. The conditional branch in Task 1 Step 5 is an explicit decision gate, not hand-waving.

**Type consistency:**
- `MORRIS_TARGET_PLATFORM` env var used consistently in Tasks 2 and 3 with the three values `linux` / `win32` / `darwin` (`darwin` supported but not exercised locally).
- `--target-platform` CLI arg maps one-to-one with the env var.
- Output paths are stable: `dist/linux/` and `dist/windows/` — no drift.

**Gaps during review:**
- Added the "risk call-outs" section up-front so a reader knows why Task 1 is a timeboxed spike vs. a linear first step.
- Task 8 (fallback) is explicitly labelled "only if Task 1 failed" — prevents confusion about whether both paths run.

## Out of scope (explicitly)

- macOS builds from Linux
- Windows ARM64 (`aarch64-pc-windows-msvc`)
- Code signing for either platform
- Auto-updater
- Reproducible builds (SOURCE_DATE_EPOCH, locked toolchain hashes)
- Replacing / modifying the existing GitHub Actions CI pipeline
- Test automation for the local pipeline (it's infra glue; Task 5 does manual verification)
