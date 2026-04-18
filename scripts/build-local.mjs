#!/usr/bin/env node
/**
 * Local build pipeline: produce Linux + Windows installers on this machine.
 *
 * Linux:   native Tauri build → .AppImage + .deb (+ .rpm)
 * Windows: cargo-xwin cross-compile + portable ZIP (no installer — NSIS/WiX
 *          aren't installed on most Linux dev boxes; user extracts + runs
 *          run-morris.bat)
 *
 * Outputs land in ./dist/<platform>/ which is gitignored.
 *
 * Usage:
 *   pnpm build:local                # both platforms
 *   pnpm build:local:linux
 *   pnpm build:local:windows
 */
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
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
    console.error(
      `[build-local] ${cmd} ${args.join(" ")} failed with status ${result.status}`,
    );
    process.exit(result.status ?? 1);
  }
}

function hasCommand(cmd) {
  const probe = spawnSync("sh", ["-c", `command -v ${cmd}`], { stdio: "ignore" });
  return probe.status === 0;
}

function readVersion() {
  const conf = JSON.parse(
    readFileSync(path.join(projectRoot, "src-tauri", "tauri.conf.json"), "utf8"),
  );
  return conf.version ?? "0.0.0";
}

function stageLinuxArtifacts(bundleDir, destDir) {
  mkdirSync(destDir, { recursive: true });
  const copied = [];
  for (const sub of readdirSync(bundleDir)) {
    const subPath = path.join(bundleDir, sub);
    if (!statSync(subPath).isDirectory()) continue;
    for (const f of readdirSync(subPath)) {
      const full = path.join(subPath, f);
      if (!statSync(full).isFile()) continue;
      if (/\.(AppImage|deb|rpm)$/.test(f)) {
        cpSync(full, path.join(destDir, f));
        copied.push(`${sub}/${f}`);
      }
    }
  }
  return copied;
}

function buildLinux() {
  console.log("\n=== [build-local] Linux x64 ===\n");
  rmSync(path.join(projectRoot, "src-tauri", "bundled-server"), {
    recursive: true,
    force: true,
  });
  rmSync(path.join(projectRoot, "src-tauri", "target", "release", "bundle"), {
    recursive: true,
    force: true,
  });
  run("pnpm", ["tauri:build"], {
    APPIMAGE_EXTRACT_AND_RUN: "1",
    NO_STRIP: "1",
    MORRIS_TARGET_PLATFORM: "linux",
  });
  const bundleDir = path.join(
    projectRoot,
    "src-tauri",
    "target",
    "release",
    "bundle",
  );
  const destDir = path.join(projectRoot, "dist", "linux");
  rmSync(destDir, { recursive: true, force: true });
  const copied = stageLinuxArtifacts(bundleDir, destDir);
  console.log(
    `[build-local] staged ${copied.length} Linux artifacts to dist/linux/`,
  );
  for (const c of copied) console.log(`  ${c}`);
}

function buildWindowsPortable() {
  console.log("\n=== [build-local] Windows x64 (portable ZIP) ===\n");

  // Platform-aware install for Windows addons
  rmSync(path.join(projectRoot, "src-tauri", "bundled-server"), {
    recursive: true,
    force: true,
  });
  rmSync(
    path.join(
      projectRoot,
      "src-tauri",
      "target",
      "x86_64-pc-windows-msvc",
      "release",
    ),
    { recursive: true, force: true },
  );

  // Build with --no-bundle (NSIS/WiX bundlers unavailable on Linux)
  run(
    "pnpm",
    [
      "tauri",
      "build",
      "--runner",
      "cargo-xwin",
      "--target",
      "x86_64-pc-windows-msvc",
      "--no-bundle",
    ],
    {
      MORRIS_TARGET_PLATFORM: "win32",
      XWIN_ACCEPT_LICENSE: "1",
    },
  );

  const appExe = path.join(
    projectRoot,
    "src-tauri",
    "target",
    "x86_64-pc-windows-msvc",
    "release",
    "app.exe",
  );
  const bundledServerDir = path.join(projectRoot, "src-tauri", "bundled-server");
  const nodeBin = path.join(
    projectRoot,
    "src-tauri",
    "binaries",
    "node-x86_64-pc-windows-msvc.exe",
  );

  for (const p of [appExe, bundledServerDir, nodeBin]) {
    if (!existsSync(p)) {
      console.error(`[build-local] expected artifact missing: ${p}`);
      process.exit(1);
    }
  }

  const portableDir = path.join(
    projectRoot,
    "dist",
    "windows",
    "morris-portable",
  );
  rmSync(portableDir, { recursive: true, force: true });
  mkdirSync(portableDir, { recursive: true });

  cpSync(appExe, path.join(portableDir, "morris.exe"));
  cpSync(nodeBin, path.join(portableDir, "node.exe"));
  cpSync(bundledServerDir, path.join(portableDir, "bundled-server"), {
    recursive: true,
  });

  writeFileSync(
    path.join(portableDir, "run-morris.bat"),
    [
      "@echo off",
      "rem Launch Morris with the bundled Node pinned via MORRIS_NODE_BIN.",
      "set MORRIS_NODE_BIN=%~dp0node.exe",
      '"%~dp0morris.exe"',
      "",
    ].join("\r\n"),
  );

  writeFileSync(
    path.join(portableDir, "README.txt"),
    [
      "Morris — portable Windows build",
      "",
      "1. Extract this archive anywhere.",
      "2. Double-click run-morris.bat.",
      "",
      "If WebView2 is not installed on this machine, download it from",
      "https://developer.microsoft.com/microsoft-edge/webview2/",
      "(Pre-installed on Windows 11.)",
      "",
    ].join("\r\n"),
  );

  // Zip it
  if (!hasCommand("zip")) {
    console.error(
      "[build-local] 'zip' command not found. Install zip to create the portable archive.",
    );
    process.exit(1);
  }
  const version = readVersion();
  const zipName = `morris-${version}-win-x64-portable.zip`;
  const zipPath = path.join(projectRoot, "dist", "windows", zipName);
  rmSync(zipPath, { force: true });
  const zipResult = spawnSync(
    "zip",
    ["-r", "-q", zipName, "morris-portable"],
    {
      cwd: path.join(projectRoot, "dist", "windows"),
      stdio: "inherit",
    },
  );
  if (zipResult.status !== 0) {
    console.error("[build-local] zip failed");
    process.exit(zipResult.status ?? 1);
  }

  console.log(`[build-local] staged Windows portable at dist/windows/${zipName}`);
  console.log(
    `[build-local] (unzipped tree also at dist/windows/morris-portable/ for inspection)`,
  );
}

if (onlyWindows) {
  buildWindowsPortable();
} else if (onlyLinux) {
  buildLinux();
} else {
  buildLinux();
  buildWindowsPortable();
}

console.log("\n[build-local] done — artifacts in ./dist/");
