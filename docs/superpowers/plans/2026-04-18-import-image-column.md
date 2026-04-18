# CSV Import: Image Column Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a single `image` column (with common aliases) to the CSV importer. Values are URLs — the importer fetches each one during import, saves the image to the uploads dir, and records the resulting `/uploads/<name>` path in the item's `primary_image_url`. Failures per-row degrade gracefully: the item still imports without an image, the failure is surfaced in the import result's errors list.

**Architecture:**

```
POST /api/import/csv  (multipart, CSV)
     │
     ▼
src/server/import-export.ts  importItemsFromCsv(csv, mapping)
     │
     │ for each row with an image column:
     │   → fetchImageToUploads(url)  [extracted helper]
     │       1. timeout=10s
     │       2. validate content-type (jpeg/png/webp/gif)
     │       3. reject if >5MB
     │       4. write to <uploads>/img_<rand>.<ext>
     │       5. return "/uploads/<filename>" OR null+error
     │
     ▼
item row saved with primary_image_url = returned path (or null)
```

`fetchImageToUploads` is the same download flow already used by the `POST /api/uploads` route for the item-form's "paste a URL" box. Extracting it from the route into a reusable helper is Task 1.

**Tech Stack:** no new dependencies. Node's built-in `fetch` + `AbortController`, `fs.writeFileSync`, `crypto.randomUUID`. E2E uses the test server's own static assets AND one real external URL (`upload.wikimedia.org`) as image sources — the latter is gated so CI without egress can skip it.

**Branch:** `feat/import-image-column` (already cut off `main`).

---

## Scope

**In scope:**
- `image` column (aliases: `image`, `image url`, `image_url`, `imageurl`, `photo`, `picture`) recognised by `autoDetectMapping`
- HTTP / HTTPS URLs fetched server-side during import
- Failures (bad URL, timeout, wrong content type, too large) reported in the import result's `errors[]` — item is still created, just without an image
- Shared `fetchImageToUploads(url)` helper used by both the import path and the existing single-image `POST /api/uploads` route (refactor with no behaviour change for the existing callers)
- **Expand the shared allow-list to include `image/svg+xml`** (safe because Morris renders images via `<img src>`, which disables embedded `<script>` in SVG). Extension mapping: `.svg`. This widens support for the POST /api/uploads single-image path too.
- Update `docs/IMPORT.md` — drop the "not importable via CSV today" line for `primaryImageUrl`, add a dedicated section describing the `image` column and per-row error semantics
- E2E tests:
  1. CSV referencing a local-server asset URL (`/assets/morris.png`) → happy path with no network dependency
  2. CSV referencing a bad hostname → graceful degradation asserted (item imports with null image, error surfaced)
  3. **CSV referencing a real external URL (`https://upload.wikimedia.org/wikipedia/commons/b/b0/Claude_AI_symbol.svg`)** → proves the full outbound fetch path. Gated by `MORRIS_E2E_SKIP_EXTERNAL=1` env so CI runners without egress can skip it without hiding the test from local runs.

**Out of scope:**
- Local-file-path column (`imagePath` pointing at a server-side file) — nobody's asked for it; importer is a web POST so server-side paths have no meaning for most users. Revisit if asked.
- Concurrent / parallel image fetching — keep the import serial for now. Noted as a potential optimisation once someone actually imports hundreds of items.
- Resuming a partial import if the user cancels mid-run — current importer is already atomic-per-row (each item commits on its own); no change.
- Image format conversion, thumbnailing, compression — just save what the server returns.
- Signed-URL / auth headers for protected images — unauthenticated fetches only. Private image hosts would need a follow-up.

---

## File Structure

Files created:
- `src/server/uploads.ts` — new shared helper `fetchImageToUploads(url)`, returns `{ path } | { error }`.
- `tests/server/uploads.test.ts` — unit test for the helper (uses `fetch` mock or a small in-process HTTP server).
- `e2e/import-image-column.spec.ts` — e2e test that posts a CSV referencing `http://127.0.0.1:<port>/assets/morris.png` and verifies the imported item has a `/uploads/...` URL.

Files modified:
- `src/app/api/uploads/route.ts` — refactor to use the new helper; delete the inlined fetch+save block.
- `src/server/import-export.ts` — add `image` to `COLUMN_ALIASES`; handle the column in `importItemsFromCsv`, calling `fetchImageToUploads` per row.
- `docs/IMPORT.md` — remove the "not importable via CSV today" caveat for `primaryImageUrl`; add a new top-level "Images" section + include `image` in the header-aliases table.

---

## Task 1: Extract `fetchImageToUploads` helper

**Files:**
- Create: `src/server/uploads.ts`
- Modify: `src/app/api/uploads/route.ts`

### Step 1: Read the existing URL-fetch flow

The current inlined logic in `src/app/api/uploads/route.ts` (roughly lines 40–100) handles:
- 10s AbortController timeout
- Validates `content-type` against `ALLOWED_TYPES` (`image/jpeg`, `image/png`, `image/webp`, `image/gif`)
- Rejects payloads > 5MB
- Writes to `<uploads-dir>/img_<rand>.<ext>` with the extension derived from the content type
- Returns `/uploads/<filename>`

Extract that whole block verbatim into a helper so import can reuse it.

### Step 2: Write `src/server/uploads.ts`

```typescript
import fs from "fs";
import path from "path";
import { getUploadsDir } from "@/app/api/uploads/_lib";

export const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB
const FETCH_TIMEOUT_MS = 10_000;

const EXT_FOR_TYPE: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
};

function randFilename(ext: string): string {
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  return `img_${id}${ext}`;
}

export type FetchImageResult =
  | { ok: true; path: string }
  | { ok: false; error: string };

/**
 * Download an HTTP(S) image URL into the uploads directory. Returns the
 * public path to use in `primary_image_url` on success, or an error
 * string on failure (timeout, non-ok response, unsupported content type,
 * size cap). Never throws for operational failures — the caller decides
 * how to surface them.
 */
export async function fetchImageToUploads(url: string): Promise<FetchImageResult> {
  if (!url || typeof url !== "string") {
    return { ok: false, error: "URL is required" };
  }
  if (!/^https?:\/\//i.test(url)) {
    return { ok: false, error: "URL must be http:// or https://" };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };

    const type = res.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
    if (!ALLOWED_IMAGE_TYPES.has(type)) {
      return { ok: false, error: `unsupported content type: ${type || "(missing)"}` };
    }

    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_IMAGE_SIZE) {
      return { ok: false, error: `image exceeds ${MAX_IMAGE_SIZE} bytes` };
    }

    const ext = EXT_FOR_TYPE[type] ?? ".jpg";
    const filename = randFilename(ext);
    const dir = getUploadsDir();
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, filename), buf);
    return { ok: true, path: `/uploads/${filename}` };
  } catch (err) {
    const e = err as { name?: string };
    if (e?.name === "AbortError") {
      return { ok: false, error: "timeout (10s)" };
    }
    return { ok: false, error: (err as Error).message || "fetch failed" };
  } finally {
    clearTimeout(timeout);
  }
}
```

### Step 3: Refactor `src/app/api/uploads/route.ts` to use the helper

In the `application/json` branch (the "URL download" path), replace the inlined fetch block with:

```typescript
const result = await fetchImageToUploads(url);
if (!result.ok) {
  return NextResponse.json(
    { error: result.error === "URL is required"
        ? result.error
        : `Failed to download image: ${result.error}` },
    { status: 400 },
  );
}
return NextResponse.json({ url: result.path }, { status: 201 });
```

Add `import { fetchImageToUploads } from "@/server/uploads";` at the top.

Delete the now-unused `ALLOWED_TYPES`, `generateFilename`, `extensionForType` constants/helpers from the route file — they live in `src/server/uploads.ts` now. If any are still referenced by the multipart-form branch, keep them; otherwise prune. (Multipart branch uses `extensionForType` — keep it local; everything else can go. Or re-import from the shared module; don't duplicate.)

### Step 4: Verify existing uploads behaviour

The existing `e2e/item-create.spec.ts` and `e2e/item-edit.spec.ts` already exercise the URL upload path. Run them:

```bash
rm -f data/morris-e2e.db*
pnpm test:e2e item-create item-edit
```

Expected: same pass count as before — no regressions.

Also run the unit tests:

```bash
pnpm typecheck
pnpm test
```

### Step 5: Commit

```bash
git add src/server/uploads.ts src/app/api/uploads/route.ts
git commit -m "refactor(uploads): extract fetchImageToUploads helper for reuse"
```

---

## Task 2: Wire the `image` column into the importer

**Files:**
- Modify: `src/server/import-export.ts`

### Step 1: Add the column alias

In `src/server/import-export.ts`'s `COLUMN_ALIASES` table, add a `primaryImageUrl` entry:

```typescript
primaryImageUrl: [
  "image",
  "image url",
  "image_url",
  "imageurl",
  "photo",
  "picture",
],
```

(Canonical field name is `primaryImageUrl` to match the schema — that's how the Zod schema expects it.)

### Step 2: Handle the column in `importItemsFromCsv`

The current loop validates rows against `createItemSchema` and then inserts. Image fetching has to happen per-row BEFORE the insert so we can write the fetched path into `primaryImageUrl`. The function is synchronous today; converting to `async` is fine — callers `await` its result already via the route handler.

Change signature + add the fetch step:

```typescript
export async function importItemsFromCsv(
  csvText: string,
  fieldMapping: Record<string, string>,
): Promise<ImportResult> {
  // ... existing parse logic ...

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 2;

    // ... existing column-mapping loop ...

    // If an image URL was supplied in the CSV, attempt to download it.
    // Failures don't block the item — we record a row-level warning
    // and keep primaryImageUrl null.
    const rawImage = mapped.primaryImageUrl;
    if (typeof rawImage === "string" && rawImage.trim().length > 0) {
      const result = await fetchImageToUploads(rawImage.trim());
      if (result.ok) {
        mapped.primaryImageUrl = result.path;
      } else {
        mapped.primaryImageUrl = undefined;
        errors.push({
          row: rowNum,
          message: `image download failed (${rawImage.trim()}): ${result.error}`,
        });
      }
    }

    // ... existing createItemSchema validation + DB insert unchanged ...
  }
  return { total: rows.length, imported, errors };
}
```

Add `import { fetchImageToUploads } from "./uploads";` at the top of the file.

Note: because `importItemsFromCsv` is now `async`, the caller (`src/app/api/import/csv/route.ts`) needs `await`. Check — it may already use `await` since the handler is `async`. If not, update the single call site.

### Step 3: Update the import-export unit tests (if any exist)

Check if `tests/server/import-export.test.ts` or similar exists:

```bash
ls tests/server/import-export* 2>/dev/null
ls tests/ -R | grep -i import
```

If tests exist that test `importItemsFromCsv` synchronously, they need to become `async` and `await` the result. If no such tests exist, skip — the e2e test in Task 4 covers the scenario.

### Step 4: Quick type/test run

```bash
pnpm typecheck
pnpm test
```

Expected: clean. If `async` conversion broke the route handler's await, fix it.

### Step 5: Commit

```bash
git add src/server/import-export.ts src/app/api/import/csv/route.ts
git commit -m "feat(import): accept an image column, fetch URLs into uploads dir"
```

---

## Task 3: Update `docs/IMPORT.md`

**Files:**
- Modify: `docs/IMPORT.md`

### Step 1: Remove the "not importable via CSV today" exception for primaryImageUrl

Find the line (around line 34):

```
Not importable via CSV today (use the app UI instead): `primaryImageUrl`, `storageLocationId`, `cardFormatTags`, coordinating-product relationships, `quantityMode`.
```

Change `primaryImageUrl, ` → just remove that one entry. The sentence now reads:

```
Not importable via CSV today (use the app UI instead): `storageLocationId`, `cardFormatTags`, coordinating-product relationships, `quantityMode`.
```

Similarly, near line 97 ("Don't include `primaryImageUrl`..."), rewrite to drop the `primaryImageUrl` mention:

```
- **Don't include `storageLocationId`, `cardFormatTags`, or relationships** in the CSV — the importer will ignore them. Locations are attached in the UI after import.
```

### Step 2: Add the `image` row to the canonical schema table

The schema table currently has rows like:

```
| `notes` | no | string, ≤2000 | `null` | `notes`, `note`, `description`, `comments` |
```

Insert (in a sensible place, e.g., after `notes`):

```
| `image` (URL) | no | HTTP/HTTPS URL; downloaded at import time | `null` | `image`, `image url`, `image_url`, `imageurl`, `photo`, `picture` |
```

### Step 3: Add a dedicated "Images" section

After the canonical schema table but before the "`itemType` enum" section, add:

```markdown
## Image column

The `image` column accepts an HTTP or HTTPS URL per row. During import,
Morris downloads each image, saves it into the server's uploads
directory, and records the local path in the item's `primary_image_url`.

**Rules:**
- URL must be `http://` or `https://`. File paths on the server are not accepted — the importer runs behind a web POST, so server-local paths would be meaningless.
- Supported content types: `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `image/svg+xml`. Anything else is rejected.
- 5 MB size cap per image.
- 10-second timeout per request.
- Private / signed-URL hosts are not handled — fetches are unauthenticated.

**Failures are per-row, not whole-import.** If a single image URL is
broken, times out, or violates a rule, that row's item is still
imported, just with `primary_image_url = null`. The error shows up in
the import response's `errors[]` array with the row number and reason.
For agents: log these back to the user so they can re-run with fixed
URLs, or attach images manually via the item-detail UI.

**Example:**

```csv
name,item type,brand,image
"Birthday Blooms","stamp_set","Stampin' Up!","https://cdn.example.com/birthday-blooms.jpg"
"Basic Black",ink_pad,"Stampin' Up!","https://cdn.example.com/basic-black.png"
```
```

### Step 4: Commit

```bash
git add docs/IMPORT.md
git commit -m "docs(import): document the new image column + per-row failure semantics"
```

---

## Task 4: E2E test

**Files:**
- Create: `e2e/import-image-column.spec.ts`
- Create: small fixture CSV in the test (inline string, no fixture file needed)

### Strategy

The test server (Next.js running during e2e) serves `public/assets/morris.png` at `/assets/morris.png`. We can reference that URL from the CSV so the import reaches out to its own server — no external network dependency, fast, deterministic.

### Step 1: Write `e2e/import-image-column.spec.ts`

```typescript
import { test, expect } from "@playwright/test";

test.describe("Import — image column", () => {
  test("imports items with image URLs and writes to uploads/", async ({
    page,
    request,
  }) => {
    // Build the CSV body. The image URL points at the test server itself
    // so the fetch is deterministic and fully local.
    const baseURL = (page.context() as any)._options.baseURL
      ?? "http://127.0.0.1:3000";
    const imageUrl = `${baseURL}/assets/morris.png`;

    const csv =
      "name,item type,image\n"
      + `"E2E Image Item","stamp_set","${imageUrl}"\n`;

    const form = new FormData();
    form.append(
      "file",
      new Blob([csv], { type: "text/csv" }),
      "image-import.csv",
    );

    const res = await request.post("/api/import/csv", {
      multipart: {
        file: {
          name: "image-import.csv",
          mimeType: "text/csv",
          buffer: Buffer.from(csv),
        },
      },
    });
    expect(res.ok()).toBe(true);

    const result = await res.json();
    expect(result.imported).toBe(1);
    expect(result.errors).toEqual([]);

    // The imported item should now have a local /uploads/ URL, not the
    // source URL we passed in.
    const items = await (await request.get("/api/items")).json();
    const item = (items.items as Array<{ name: string; primaryImageUrl: string | null }>)
      .find((i) => i.name === "E2E Image Item");
    expect(item).toBeDefined();
    expect(item!.primaryImageUrl).toMatch(/^\/uploads\/img_[a-f0-9]{16}\.(jpg|png|webp|gif)$/);
  });

  test("invalid image URL does not block the row — item still imports, error surfaced", async ({
    request,
  }) => {
    const csv =
      "name,item type,image\n"
      + `"E2E Bad Image","stamp_set","https://definitely-not-a-real-host.invalid/x.jpg"\n`;

    const res = await request.post("/api/import/csv", {
      multipart: {
        file: {
          name: "bad-image.csv",
          mimeType: "text/csv",
          buffer: Buffer.from(csv),
        },
      },
    });
    expect(res.ok()).toBe(true);
    const result = await res.json();
    expect(result.imported).toBe(1);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0].message).toMatch(/image download failed/);

    const items = await (await request.get("/api/items")).json();
    const item = (items.items as Array<{ name: string; primaryImageUrl: string | null }>)
      .find((i) => i.name === "E2E Bad Image");
    expect(item).toBeDefined();
    expect(item!.primaryImageUrl).toBeNull();
  });

  // Real external URL — proves the full outbound fetch path works end-to-end.
  // Gate with MORRIS_E2E_SKIP_EXTERNAL=1 for CI runners / environments
  // without outbound network access.
  const skipExternal = process.env.MORRIS_E2E_SKIP_EXTERNAL === "1";
  test.skip(skipExternal, "external-network test skipped via MORRIS_E2E_SKIP_EXTERNAL=1");

  test("imports from a real external URL (Wikimedia SVG)", async ({ request }) => {
    const externalUrl =
      "https://upload.wikimedia.org/wikipedia/commons/b/b0/Claude_AI_symbol.svg";
    const csv =
      "name,item type,image\n"
      + `"E2E External Image","stamp_set","${externalUrl}"\n`;

    const res = await request.post("/api/import/csv", {
      multipart: {
        file: {
          name: "external-image.csv",
          mimeType: "text/csv",
          buffer: Buffer.from(csv),
        },
      },
    });
    expect(res.ok()).toBe(true);
    const result = await res.json();
    expect(result.imported).toBe(1);
    expect(result.errors).toEqual([]);

    const items = await (await request.get("/api/items")).json();
    const item = (items.items as Array<{ name: string; primaryImageUrl: string | null }>)
      .find((i) => i.name === "E2E External Image");
    expect(item).toBeDefined();
    // Wikimedia serves image/svg+xml; we map that to .svg.
    expect(item!.primaryImageUrl).toMatch(/^\/uploads\/img_[a-f0-9]{16}\.svg$/);

    // Issue a GET through the uploads streaming route to prove the fetched
    // bytes land somewhere the browser can retrieve.
    const fetched = await request.get(item!.primaryImageUrl!);
    expect(fetched.ok()).toBe(true);
    expect(fetched.headers()["content-type"]).toMatch(/svg/);
    const body = await fetched.text();
    expect(body).toContain("<svg");
  });
});
```

The first test is the happy path — good URL → `/uploads/...` path. The second test is the degradation — bad URL → item imports, error surfaced, no primary image.

### Step 2: Run the new spec

```bash
rm -f data/morris-e2e.db*
pnpm test:e2e import-image-column
```

Expected: 3 passing when network-connected; 2 passing + 1 skipped when running with `MORRIS_E2E_SKIP_EXTERNAL=1`.

If the test spec's `baseURL` lookup breaks (private Playwright API), replace with a hardcoded `"http://127.0.0.1:3000"` — the e2e config runs the dev server there.

**Verify the GET-through-uploads leg works.** The third test issues a GET against `/uploads/<filename>` after import and asserts the bytes come back with `image/svg+xml`. That rounds out the import: it proves the fetched image is servable, not just stored.

### Step 3: Full e2e regression check

```bash
rm -f data/morris-e2e.db*
pnpm test:e2e
```

Expected (with network): prior 194 + 3 new = **197 passing**.
Expected (with `MORRIS_E2E_SKIP_EXTERNAL=1`): 194 + 2 new + 1 skipped = **196 passing, 1 skipped**.

### Step 4: Commit

```bash
git add e2e/import-image-column.spec.ts
git commit -m "test(e2e): CSV import handles image URLs + degrades gracefully on bad ones"
```

---

## Task 5: Small hand-test + push

- [ ] **Step 1: Hand-test a small CSV through the UI**

Boot the dev server:

```bash
pnpm dev
```

Open `http://localhost:3000/import`. Prepare a 2-row CSV with a real public image URL you trust (e.g., a Stampin' Up! product image, or your own test asset). Upload. Confirm:
- Both rows imported
- Items show up on the stash page with the image thumbnail
- `data/morris.db` has a `primary_image_url` of `/uploads/img_...` for each (sqlite3 CLI check)

This step isn't required for merge — the e2e test covers the critical path — but it's the quickest way to catch a visual-layer bug (wrong extension, broken cache headers, etc.).

- [ ] **Step 2: Full verification**

```bash
pnpm typecheck
pnpm test
rm -f data/morris-e2e.db*
pnpm test:e2e
pnpm build
```

Expected: clean, 68+ unit, 196 e2e, build green.

- [ ] **Step 3: Push branch — do NOT merge**

```bash
git push -u origin feat/import-image-column
```

Stop. Wait for user review.

---

## Self-Review

**Spec coverage:**
- `image` column recognised → Task 2 ✓
- URL validation + timeout + size + content-type → Task 1 ✓
- Per-row failure (item imports, error surfaced) → Task 2 + Task 4 test ✓
- Docs updated → Task 3 ✓
- E2E test exists → Task 4 ✓

**Placeholder scan:** every step has explicit code or a specific shell command. The one area with mild hand-wave is the e2e's `baseURL` lookup via a private Playwright API — fallback to hardcoded URL is called out.

**Type consistency:** `FetchImageResult` discriminated-union shape is used identically in Tasks 1 + 2 + 4. `primaryImageUrl` is the canonical field name matching the Zod schema's existing definition; the column alias resolves into it.

**Out of scope (explicit):**
- Local-file-path columns (`imagePath`)
- Parallel / concurrent image fetch
- Authenticated / signed URL support
- Format conversion / thumbnailing / compression
