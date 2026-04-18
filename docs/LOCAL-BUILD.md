# Local Desktop Build Pipeline

For when you want Linux + Windows binaries without waiting on CI.
macOS is not covered — see [docs/DESKTOP.md](DESKTOP.md) and
[docs/RELEASING.md](RELEASING.md) for the CI-based release flow.

Output lands in gitignored `dist/linux/` and `dist/windows/` under the
repo root.

## One-time setup

```bash
# Rust toolchain + Windows cross-target.
rustup target add x86_64-pc-windows-msvc

# cargo-xwin — MSVC cross-compile tooling. Small install; first build
# downloads ~2 GB of Microsoft redistributable SDK bits into
# ~/.cache/cargo-xwin/ (one-time, accept the license with
# XWIN_ACCEPT_LICENSE=1).
cargo install cargo-xwin --locked

# NSIS — for the Windows .exe installer. Arch: install from AUR.
yay -S nsis   # or `paru -S nsis` / manual AUR build
# Tauri's bundler specifically looks for `makensis.exe`; symlink it:
ln -sf /usr/bin/makensis ~/.local/bin/makensis.exe
# (requires ~/.local/bin on PATH)
```

If you'd rather skip NSIS and only produce the portable ZIP, set
`MORRIS_SKIP_NSIS=1` — the Windows build falls back to `--no-bundle`.

System packages assumed present:
- Linux build deps (already required for `pnpm tauri:build`): `webkit2gtk-4.1`,
  `gtk3`, `libayatana-appindicator`, `librsvg` (Arch names).
- Archive tools: `bsdtar` (usually preinstalled) or `unzip` — used by
  `scripts/fetch-node-sidecar.mjs` to extract the Windows Node binary.
- `zip` — used by `scripts/build-local.mjs` to package the Windows portable ZIP.

Also baseline: Node.js 22+, pnpm 10+.

## Build

```bash
pnpm build:local           # Linux + Windows
pnpm build:local:linux
pnpm build:local:windows
```

Typical timings on a warm cache: ~2 min Linux, ~1 min Windows. Cold
cache (first Rust cross-compile, xwin SDK download) adds ~10 min to the
first Windows run.

## Artifacts produced

**Linux** (`dist/linux/`):
- `morris_X.Y.Z_amd64.AppImage` — portable, no install required
- `morris_X.Y.Z_amd64.deb` — Debian / Ubuntu / Pop!_OS
- `morris-X.Y.Z-1.x86_64.rpm` — Fedora / openSUSE

**Windows** (`dist/windows/`):
- `morris_X.Y.Z_x64-setup.exe` — NSIS installer (if NSIS is on PATH)
- `morris-X.Y.Z-win-x64-portable.zip` — extract-and-run archive
- `morris-portable/` — the unzipped tree (for inspection only; the ZIP
  is the thing you distribute)

## Using the Windows output

### NSIS installer (`morris_X.Y.Z_x64-setup.exe`)

1. Copy to a Windows x64 machine.
2. Double-click the `.exe`. Windows SmartScreen will warn ("Unknown
   Publisher") since it isn't code-signed — click "More info" → "Run
   anyway".
3. Installer lands the app in `%ProgramFiles%\Morris\` (or wherever the
   user points it), creates a Start Menu shortcut.

### Portable ZIP (`morris-X.Y.Z-win-x64-portable.zip`)

1. Copy to a Windows x64 machine.
2. Extract anywhere (e.g., `C:\Users\<you>\Desktop\morris\`).
3. Double-click `run-morris.bat` inside the extracted folder.

The `.bat` sets `MORRIS_NODE_BIN` to the bundled `node.exe` next to it
and then launches `morris.exe`. The main Tauri binary picks that up via
its existing env-var escape hatch in `src-tauri/src/lib.rs`. The
installed NSIS version doesn't need this — Tauri's sidecar API finds
`node.exe` alongside `morris.exe` in the install directory by
convention.

### WebView2 requirement

Windows 11 ships with WebView2. Windows 10 users without WebView2 must
install the runtime once from
https://developer.microsoft.com/microsoft-edge/webview2/. The portable
build does NOT bundle the WebView2 runtime.

### Data location

First launch creates the user's data under `%APPDATA%\com.morris.app\`:
- `morris.db` (SQLite)
- `uploads/` (user images)

## Known limitations

- **No `.msi` installer.** Tauri's WiX bundler needs the `wix` .NET
  tool (`dotnet tool install --global wix`) which in turn needs the
  .NET SDK. We ship the NSIS `.exe` installer instead; it's the
  Windows default for unsigned apps anyway. The CI release pipeline
  (`.github/workflows/release.yml`) produces `.msi` when run on a real
  Windows runner — cut a tag per [docs/RELEASING.md](RELEASING.md) if
  you need it.
- **No code signing.** Windows SmartScreen shows "Unknown Publisher"
  on first launch of either the installer or `morris.exe` from the
  portable ZIP. Users click "More info" → "Run anyway".
- **No auto-updater.** Ship a new installer / ZIP per version.
- **macOS not supported.** Cross-compiling to Apple SDKs from Linux
  isn't legal; use a Mac directly, or CI.

## Troubleshooting

**`cargo-xwin` asks about a Microsoft license on first run.**
Set `XWIN_ACCEPT_LICENSE=1` in your shell (the orchestrator sets it
automatically per invocation, so this only matters if you call
`cargo-xwin` directly).

**`fetch-node-sidecar.mjs` fails to extract the Windows `.zip`.**
GNU `tar` on Linux can't read zip archives — the script uses `bsdtar`
or `unzip` as a fallback. Install one of them:
- Arch: `bsdtar` ships with `libarchive`; `unzip` is a standalone package.
- Debian/Ubuntu: `sudo apt install libarchive-tools unzip`.

**`prebuild-install` errors about a missing Windows `better-sqlite3` binary.**
Bump `NODE_VERSION` in `scripts/fetch-node-sidecar.mjs` to a version
with an available prebuild — the pinned version must have a matching
Windows x64 prebuild on the better-sqlite3 npm tarball's
`@mapbox/node-pre-gyp` mirror.

**Linker errors from `cargo-xwin` about Windows SDK headers.**
Re-run the build with `--accept-license` once, or set
`XWIN_ACCEPT_LICENSE=1` and delete `~/.cache/cargo-xwin/` to force a
fresh SDK download.

**Tauri bundler errors `failed to run command makensis.exe`.**
NSIS isn't on PATH or the `.exe`-suffixed symlink is missing. Install
NSIS from AUR (`yay -S nsis`) and then:
`ln -sf /usr/bin/makensis ~/.local/bin/makensis.exe`. Alternately
set `MORRIS_SKIP_NSIS=1` to skip the installer step and ship only the
portable ZIP.

## Fallback: Windows VM (if cargo-xwin ever breaks irrecoverably)

If a Rust toolchain update breaks `cargo-xwin` and the fix isn't
obvious, the guaranteed-working alternative is a local Windows VM:

1. Install Windows 10 or 11 in QEMU/KVM, VirtualBox, or Hyper-V.
2. Inside the VM: Visual Studio Build Tools + Node 22.14.0 + pnpm 10.
3. Clone the repo, `pnpm install`, `pnpm tauri:build`.
4. Copy the produced `.msi` / `.exe` from
   `src-tauri/target/release/bundle/` via the VM's shared folder, SCP,
   or host-guest clipboard.

VM takes ~2 hr of one-time setup but matches end-user runtime exactly
and gives real installers.
