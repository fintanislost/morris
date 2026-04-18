# Morris Desktop Build

Morris ships as a native desktop app (Tauri 2) in addition to the web/PWA build. The same Next.js app powers both — the desktop build wraps it in a Tauri webview and runs a Node.js sidecar locally.

## Architecture

```
┌───────────────────────────────┐      ┌────────────────────────────┐
│  Tauri shell (Rust + WebKit)  │──▶── │  Node sidecar (Next.js     │
│  Loads loading page, then     │◀──── │  standalone/server.js at   │
│  navigates to 127.0.0.1:<p>   │      │  a random free port <p>)   │
└───────────────────────────────┘      └────────────────────────────┘
                                                  │
                                                  ▼
                                       ┌────────────────────────┐
                                       │  SQLite + uploads/ in  │
                                       │  the OS app-data dir   │
                                       └────────────────────────┘
```

On first launch the sidecar auto-seeds a fresh SQLite database (guarded by `MORRIS_AUTO_SEED=1` in `src/lib/db/index.ts`). Subsequent launches skip the seed because the `app_user` table already exists.

## Prerequisites

- Node.js 22+, pnpm 10+
- Rust toolchain (install via <https://rustup.rs>)
- **No host Node required.** Morris bundles its own Node.js (22 LTS) via Tauri's external-binary mechanism — end users install one `.msi` / `.dmg` / `.AppImage` and the runtime ships inside. For local development or troubleshooting, set `MORRIS_NODE_BIN=/path/to/node` to bypass the bundled binary.
- Linux build deps: `webkit2gtk-4.1`, `gtk3`, `libayatana-appindicator`, `librsvg` (Arch names; Debian/Ubuntu names are `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`)
- macOS: Xcode Command Line Tools
- Windows: WebView2 runtime (pre-installed on Windows 11)

## Dev loop

```bash
pnpm tauri:dev
```

In dev mode Tauri points the webview at `http://localhost:3000` (the Next.js dev server spawned by `beforeDevCommand`). The Rust sidecar-spawn path is skipped — edit normally, hot reload works.

## Release build

```bash
pnpm tauri:build
```

Runs `pnpm build:desktop` first:
1. `next build` with `output: "standalone"`
2. Copies `.next/static` and `public/` into `.next/standalone/` (Next deliberately skips these)
3. Mirrors the tree to `src-tauri/bundled-server/`, then runs `npm install --omit=dev` there to produce a flat hoisted `node_modules/` (pnpm's symlinked layout doesn't survive Tauri's resource packaging)

Installers land in `src-tauri/target/release/bundle/`:
- Linux: `.AppImage`, `.deb`, `.rpm`
- macOS: `.dmg`, `.app`
- Windows: `.msi`, `.exe`

### Arch Linux / modern glibc

The AppImage bundler's embedded `strip` crashes on libraries built with `DT_RELR` (newer ELF sections on Arch). FUSE-mount of AppImages inside the builder also sometimes fails. Set these when invoking `tauri:build` on Arch:

```bash
APPIMAGE_EXTRACT_AND_RUN=1 NO_STRIP=1 pnpm tauri:build
```

`.deb` and `.rpm` builds are unaffected.

## Where data lives

User data is stored in the OS's per-user app-data directory under `com.morris.app/`:
- Linux: `$XDG_DATA_HOME/com.morris.app/` (typically `~/.local/share/com.morris.app/`)
- macOS: `~/Library/Application Support/com.morris.app/`
- Windows: `%APPDATA%\com.morris.app\`

Each contains `morris.db` (SQLite) plus `uploads/` for user images.

Override the whole root for a portable / test instance:

```bash
XDG_DATA_HOME=/tmp/morris-test ./morris_0.1.0_amd64.AppImage
```

### Backups

While Morris is running, a background task checks every hour and, at most
once every 24h, writes a fresh copy of the SQLite database alongside the
main `morris.db`:

- Linux: `$XDG_DATA_HOME/com.morris.app/backups/morris-<timestamp>.db`
- macOS: `~/Library/Application Support/com.morris.app/backups/morris-<timestamp>.db`
- Windows: `%APPDATA%\com.morris.app\backups\morris-<timestamp>.db`

The 14 most recent backups are retained; older ones are pruned
automatically.

**Important:** the scheduler only runs while the app is open. If you open
Morris once a week, you'll get weekly backups, not daily. For heavier
users this is effectively daily.

**Restoring from a backup** (manual today — a UI button is a follow-up):

1. Quit Morris.
2. Rename `morris.db` → `morris.db.broken` inside the app-data dir.
3. Copy `backups/morris-<timestamp>.db` → `morris.db`.
4. Relaunch Morris.

You can override the backup location with the `MORRIS_BACKUP_DIR` env
var or disable backups entirely with `MORRIS_DISABLE_BACKUPS=1`.

### Resetting the database

To wipe Morris and start fresh (seed data will be regenerated on next
launch):

1. **Quit Morris.** SQLite holds a lock on the DB files while the app
   is running; deleting them mid-flight can leave a stale WAL.
2. **Delete the database files** from the app-data dir:
   - Windows: `%APPDATA%\com.morris.app\morris.db`, `morris.db-shm`,
     `morris.db-wal` (use File Explorer or
     `del "%APPDATA%\com.morris.app\morris.db*"` in Command Prompt)
   - Linux: `rm ~/.local/share/com.morris.app/morris.db*`
   - macOS: `rm ~/Library/Application\ Support/com.morris.app/morris.db*`
3. **Optionally delete `uploads/`** in the same dir to clear orphaned
   images. Skip this step if you want to keep previously imported
   images available for re-use.
4. **Relaunch Morris.** The sidecar detects an empty DB and re-runs the
   seed, giving you the sample stash and a default user.

The `backups/` subdirectory is left untouched — if you change your
mind, copy a recent `backups/morris-<timestamp>.db` back to `morris.db`
before relaunching (see "Restoring from a backup" above).

## Size

Current AppImage is ~220 MB. Biggest contributors:
- `@next/swc-*` platform binaries (npm installs all platforms)
- `tesseract.js-core` WASM (OCR)
- `lucide-react` untree-shaken icon set
- WebKit shared libraries

Follow-up optimization work: `--cpu/--os` filters on the sidecar `npm install`, prune unused `@next/swc-*` platforms, tree-shake `lucide-react`.

## Known limitations

- First launch pause (~2 minutes) on a clean machine compiles Rust code the first time.
- Code signing not configured — desktop OSes warn on first launch.
- Auto-updater not configured.
- On Linux the app defaults `WEBKIT_DISABLE_DMABUF_RENDERER=1` because WebKitGTK's DMA-BUF renderer fails to allocate GBM buffers on several Wayland + GPU-driver combinations, leaving the window blank. Override by exporting `WEBKIT_DISABLE_DMABUF_RENDERER=0` if you want the accelerated path.

## Releases

Pushing a `v*` tag triggers `.github/workflows/release.yml`, which builds Windows / macOS / Linux installers and attaches them to a **draft** GitHub release. Review the draft before publishing.

For a local build without CI (Linux installers + Windows portable ZIP),
see [docs/LOCAL-BUILD.md](LOCAL-BUILD.md). Local Windows output is a
portable ZIP rather than a `.msi` — the CI pipeline on a real Windows
runner is the way to produce true installers.

See [docs/RELEASING.md](RELEASING.md) for the cut-a-release runbook.
