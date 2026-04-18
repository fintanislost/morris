import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3", "tesseract.js"],
  // Standalone output produces a minimal .next/standalone/ directory
  // containing server.js + only the node_modules actually used.
  // This is what gets shipped inside the Tauri desktop bundle.
  output: "standalone",
  // Route /uploads/<filename> to the streaming API handler so uploads
  // served from a non-public directory (e.g. the desktop build, where
  // UPLOADS_DIR points at %APPDATA%\com.morris.app\uploads\) resolve
  // correctly. `beforeFiles` runs before Next's static-file check on
  // public/, so this is consistent across web (UPLOADS_DIR unset →
  // streams from public/uploads/) and desktop.
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/uploads/:filename",
          destination: "/api/uploads/:filename",
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
