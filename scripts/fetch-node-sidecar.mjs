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
 * Throws if neither --target nor the host platform is recognised.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const NODE_VERSION = "v22.14.0";

// Derived so that bumping NODE_VERSION is the only change required.
const v = NODE_VERSION;
const TARGETS = {
  "x86_64-unknown-linux-gnu":  { archive: `node-${v}-linux-x64.tar.xz`,    member: `node-${v}-linux-x64/bin/node`,    sidecarExt: "" },
  "aarch64-unknown-linux-gnu": { archive: `node-${v}-linux-arm64.tar.xz`,  member: `node-${v}-linux-arm64/bin/node`,  sidecarExt: "" },
  "x86_64-apple-darwin":       { archive: `node-${v}-darwin-x64.tar.xz`,   member: `node-${v}-darwin-x64/bin/node`,   sidecarExt: "" },
  "aarch64-apple-darwin":      { archive: `node-${v}-darwin-arm64.tar.xz`, member: `node-${v}-darwin-arm64/bin/node`, sidecarExt: "" },
  "x86_64-pc-windows-msvc":    { archive: `node-${v}-win-x64.zip`,         member: `node-${v}-win-x64/node.exe`,      sidecarExt: ".exe" },
};

function moveFile(src, dest) {
  try {
    renameSync(src, dest);
  } catch (err) {
    if (err && err.code === "EXDEV") {
      copyFileSync(src, dest);
      unlinkSync(src);
    } else {
      throw err;
    }
  }
}

/**
 * @returns {string} Rust target triple for the current host.
 * @throws {Error} If the host platform / arch combination is not in TARGETS.
 */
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
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dest));
}

function extractArchive(archive, member, outPath) {
  const tmp = path.join(tmpdir(), `morris-node-${Date.now()}`);
  mkdirSync(tmp, { recursive: true });

  const isZip = archive.toLowerCase().endsWith(".zip");
  let res;
  if (isZip) {
    // Prefer bsdtar (handles both .tar.xz and .zip; present as `tar` on Windows
    // and on macOS — but on Linux GNU tar can't read zip). Fall back to unzip.
    if (hasCommand("bsdtar")) {
      res = spawnSync("bsdtar", ["-xf", archive, "-C", tmp, member], { stdio: "inherit" });
    } else if (hasCommand("unzip")) {
      res = spawnSync("unzip", ["-q", archive, member, "-d", tmp], { stdio: "inherit" });
    } else {
      throw new Error(
        `No zip extraction tool found. Install bsdtar or unzip.`,
      );
    }
  } else {
    // .tar.xz — GNU tar handles this on Linux; bsdtar handles it elsewhere.
    res = spawnSync("tar", ["-xf", archive, "-C", tmp, member], { stdio: "inherit" });
  }
  if (res.status !== 0) throw new Error(`extraction failed: ${archive}`);

  const extracted = path.join(tmp, member);
  if (!existsSync(extracted)) throw new Error(`Archive member missing: ${extracted}`);
  // Preserve exec bits — tar usually does, but be explicit.
  if (process.platform !== "win32") spawnSync("chmod", ["+x", extracted]);
  mkdirSync(path.dirname(outPath), { recursive: true });
  // Cross-platform move with EXDEV fallback (cross-device on Windows CI).
  moveFile(extracted, outPath);
  rmSync(tmp, { recursive: true, force: true });
}

function hasCommand(cmd) {
  // `command -v` is POSIX; `where` is Windows.
  const probe = process.platform === "win32"
    ? spawnSync("where", [cmd], { stdio: "ignore" })
    : spawnSync("sh", ["-c", `command -v ${cmd}`], { stdio: "ignore" });
  return probe.status === 0;
}

async function main() {
  const argv = process.argv.slice(2);
  const targetFlagIdx = argv.indexOf("--target");
  const target = targetFlagIdx >= 0 ? argv[targetFlagIdx + 1] : hostTriple();
  const config = TARGETS[target];
  if (!config) throw new Error(`Unknown target: ${target}. Known: ${Object.keys(TARGETS).join(", ")}`);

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

  extractArchive(archivePath, config.member, sidecarPath);

  // Record version + a local sha256 fingerprint (useful for later integrity checks).
  const hash = createHash("sha256").update(readFileSync(sidecarPath)).digest("hex");
  writeFileSync(versionFile, NODE_VERSION);
  writeFileSync(`${sidecarPath}.sha256`, hash);

  rmSync(archivePath, { force: true });

  console.log(`[fetch-node] ${target}: Node ${NODE_VERSION} installed at ${sidecarPath} (sha256 ${hash.slice(0, 12)}…)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
