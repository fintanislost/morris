import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3", "tesseract.js"],
  // Standalone output produces a minimal .next/standalone/ directory
  // containing server.js + only the node_modules actually used.
  // This is what gets shipped inside the Tauri desktop bundle.
  output: "standalone",
};

export default nextConfig;
