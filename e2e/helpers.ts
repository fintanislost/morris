import type { Page } from "@playwright/test";
import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** Known seed item IDs and names */
export const SEED_ITEMS = {
  birthdayBlooms: {
    id: "itm_birthday_blooms",
    name: "Birthday Blooms",
    brand: "Stampin' Up!",
    type: "Stamp Set",
  },
  bloomsDie: {
    id: "itm_blooms_die",
    name: "Blooms Dies",
    brand: "Stampin' Up!",
    type: "Coordinating Die",
  },
  lovelyLattice: {
    id: "itm_lovely_lattice",
    name: "Lovely Lattice",
    brand: "Stampin' Up!",
    type: "Stamp Set",
  },
  mementoBlack: {
    id: "itm_memento_black",
    name: "Memento Tuxedo Black",
    brand: "Tsukineko",
    type: "Ink Pad",
  },
  whisperWhite: {
    id: "itm_whisper_white",
    name: "Whisper White Cardstock",
    brand: "Stampin' Up!",
    type: "Cardstock",
  },
  roseStencil: {
    id: "itm_rose_stencil",
    name: "Rose Garden Stencil",
    brand: "Hero Arts",
    type: "Stencil",
  },
  linenFolder: {
    id: "itm_linen_folder",
    name: "Linen Texture Folder",
    brand: "Sizzix",
    type: "Embossing Folder",
  },
  rhinestones: {
    id: "itm_rhinestones",
    name: "Self-Adhesive Rhinestones",
    brand: "Hero Arts",
    type: "Embellishment",
  },
  trimmer: {
    id: "itm_trimmer",
    name: "Paper Trimmer 12 inch",
    brand: "Fiskars",
    type: "Tool / Machine",
  },
} as const;

export const ALL_SEED_NAMES = Object.values(SEED_ITEMS).map((i) => i.name);

export const SEED_LOCATIONS = [
  "Craft Room",
  "Stamp Binder 1",
  "Stamp Binder 2",
  "Die Storage Drawer",
  "Ink Shelf",
  "Paper Cart",
] as const;

/** Known seed barcodes/SKUs for shopping mode tests */
export const SEED_BARCODES = {
  birthdayBlooms: "4007885159678",
  mementoBlack: "712353310001",
} as const;

export const SEED_SKUS = {
  birthdayBlooms: "SU-159678",
  mementoBlack: "ME-900",
} as const;

/** Known seed project */
export const SEED_PROJECT = {
  id: "prj_birthday_mom",
  title: "Birthday Card for Mom",
  status: "In Progress",
  occasion: "Birthday",
} as const;

/** Wait for the item grid to finish loading (skeletons gone, cards visible) */
export async function waitForItemGrid(page: Page) {
  await page.waitForSelector("a[href^='/items/']", { timeout: 10000 });
}

/** Type into search and wait for the API response */
export async function searchAndWait(page: Page, query: string) {
  const input = page.getByRole("textbox");
  await input.fill(query);
  await page.waitForResponse(
    (r) => r.url().includes("/api/search") && r.status() === 200,
    { timeout: 5000 },
  );
  // Small extra wait for React to render
  await page.waitForTimeout(100);
}

/** Reseed the test database (for destructive test files) */
export function reseedDatabase() {
  const root = path.resolve(__dirname, "..");
  const dbPath = path.join(root, "data", "morris-e2e.db");

  for (const suffix of ["", "-wal", "-shm", "-journal"]) {
    const file = dbPath + suffix;
    try {
      fs.unlinkSync(file);
    } catch {}
  }

  execSync("tsx src/lib/db/seed.ts", {
    cwd: root,
    env: { ...process.env, DATABASE_URL: dbPath },
    stdio: "inherit",
  });
}
