# CSV Import: Data URI Images Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the CSV import `image` column accept **data URIs** (`data:image/<type>;base64,<payload>`) as an alternative to HTTP URLs. Agent pipelines that already have image bytes in hand can embed them in the CSV directly instead of pre-uploading or serving them. Same column, same content-type allowlist, same 5 MB cap.

**Architecture:**

```
importItemsFromCsv(csv)
  per row, if `image` column supplied:
    ├─ starts with "http://" or "https://" → fetchImageToUploads(url)   [existing]
    ├─ starts with "data:"                → decodeDataUriToUploads(str) [NEW]
    └─ anything else                       → per-row error, item imports
         both helpers end with saveImageBuffer(mime, buf) [extracted shared tail]
```

The shared `saveImageBuffer(mime, buf)` helper factors out the final steps (ext lookup, random filename, `fs.writeFileSync`, `/uploads/…` path return) so both the URL-fetch path and the data-URI-decode path share identical save behaviour.

**Tech Stack:** no new dependencies. `Buffer.from(x, "base64")`, regex parse for the data URI prefix, existing `ALLOWED_IMAGE_TYPES` + `MAX_IMAGE_SIZE` constants from Task 1 of the image-column work.

**Branch:** `feat/import-data-uri-images` (already cut off `main`).

---

## Scope

**In scope:**
- New exported `decodeDataUriToUploads(dataUri): FetchImageResult` in `src/server/uploads.ts`
- Refactor the save-to-disk tail of `fetchImageToUploads` into a shared `saveImageBuffer(mime, buffer)` helper so the two flows end identically
- Dispatch in `src/server/import-export.ts`: prefix-sniff to route URLs vs data URIs
- Unit tests for the data-URI decoder covering: happy path / invalid-format / unsupported content type / oversize payload
- Update `docs/IMPORT.md` "Image column" section with a data-URI subsection (format, tradeoffs, "don't edit in Excel")
- E2E test: CSV with a tiny inline PNG data URI → item imports → GET on the resulting `/uploads/…` returns the decoded bytes

**Out of scope:**
- Non-base64 data URIs (`data:image/png;<raw>`) — base64 is the universal encoding; rejecting non-base64 data URIs is fine
- URL-encoded data URIs (`data:image/png,%89PNG…`) — rare, not worth parsing
- Data URI size limits beyond the shared 5 MB cap — same limit applies
- Special editor-friendly support (huge-cell chunking, multi-line cells) — agent-authored CSVs only; documented
- Pre-uploaded `/uploads/...` path pass-through — separate follow-up if needed, not required by the user's ask

---

## File Structure

Files created:
- `tests/server/uploads.test.ts` — unit tests for `decodeDataUriToUploads` (happy path + 3 error cases)
- `e2e/import-image-data-uri.spec.ts` — e2e test with an inline PNG data URI

Files modified:
- `src/server/uploads.ts` — factor out `saveImageBuffer`, add `decodeDataUriToUploads`, `fetchImageToUploads` now calls `saveImageBuffer` for the tail
- `src/server/import-export.ts` — dispatch on prefix: data URI → new path, URL → existing path
- `docs/IMPORT.md` — add data URI subsection to "Image column" section

---

## Task 1: Extract `saveImageBuffer` + add `decodeDataUriToUploads`

**Files:**
- Modify: `src/server/uploads.ts`
- Create: `tests/server/uploads.test.ts`

### Step 1: Refactor `fetchImageToUploads` to share a save tail

In the existing `src/server/uploads.ts`, the body of `fetchImageToUploads` currently ends with:

```typescript
const ext = EXT_FOR_TYPE[type] ?? ".jpg";
const filename = randFilename(ext);
const dir = getUploadsDir();
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, filename), buf);
return { ok: true, path: `/uploads/${filename}` };
```

Extract that into a module-private helper:

```typescript
function saveImageBuffer(mime: string, buf: Buffer): FetchImageResult {
  const ext = EXT_FOR_TYPE[mime] ?? ".jpg";
  const filename = randFilename(ext);
  const dir = getUploadsDir();
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, filename), buf);
  return { ok: true, path: `/uploads/${filename}` };
}
```

Replace the inline tail in `fetchImageToUploads` with `return saveImageBuffer(type, buf);`. No behaviour change — the buffer size check and content-type check both still happen before the save.

### Step 2: Add `decodeDataUriToUploads`

Add a new exported function:

```typescript
const DATA_URI_RE = /^data:([^;,]+);base64,(.+)$/i;

/**
 * Decode a base64 data URI into the uploads directory. Returns the public
 * path to use in `primary_image_url` on success, or an error string on
 * failure. Same allow-list + size cap as `fetchImageToUploads`.
 *
 * Format: `data:<mime>;base64,<payload>`.
 * Non-base64 data URIs and URL-encoded data URIs are rejected (base64 is
 * the overwhelmingly-common encoding; the other forms aren't worth the
 * parser cost).
 */
export function decodeDataUriToUploads(dataUri: string): FetchImageResult {
  if (typeof dataUri !== "string" || !dataUri.startsWith("data:")) {
    return { ok: false, error: "not a data URI" };
  }
  const match = DATA_URI_RE.exec(dataUri);
  if (!match) {
    return {
      ok: false,
      error: "invalid data URI (expected data:<mime>;base64,<payload>)",
    };
  }
  const type = match[1].trim().toLowerCase();
  const payload = match[2];
  if (!ALLOWED_IMAGE_TYPES.has(type)) {
    return { ok: false, error: `unsupported content type: ${type}` };
  }
  let buf: Buffer;
  try {
    buf = Buffer.from(payload, "base64");
  } catch {
    return { ok: false, error: "failed to decode base64 payload" };
  }
  // Node's Buffer.from is lenient — invalid base64 returns a (likely empty)
  // buffer rather than throwing. Treat zero-length as an explicit failure.
  if (buf.length === 0) {
    return { ok: false, error: "decoded payload is empty" };
  }
  if (buf.length > MAX_IMAGE_SIZE) {
    return { ok: false, error: `image exceeds ${MAX_IMAGE_SIZE} bytes` };
  }
  return saveImageBuffer(type, buf);
}
```

Export alongside `fetchImageToUploads`.

### Step 3: Write `tests/server/uploads.test.ts`

```typescript
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { decodeDataUriToUploads } from "@/server/uploads";

// A 1×1 transparent PNG (smallest valid PNG we can feed the decoder).
const TINY_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

describe("decodeDataUriToUploads", () => {
  let tmpUploads: string;

  beforeEach(() => {
    tmpUploads = fs.mkdtempSync(path.join(os.tmpdir(), "morris-uploads-"));
    process.env.UPLOADS_DIR = tmpUploads;
  });

  afterEach(() => {
    delete process.env.UPLOADS_DIR;
    fs.rmSync(tmpUploads, { recursive: true, force: true });
  });

  it("decodes a valid PNG data URI and writes it to uploads/", () => {
    const dataUri = `data:image/png;base64,${TINY_PNG_B64}`;
    const result = decodeDataUriToUploads(dataUri);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("unreachable");
    expect(result.path).toMatch(/^\/uploads\/img_[a-f0-9]{16}\.png$/);
    const saved = fs.readFileSync(
      path.join(tmpUploads, path.basename(result.path)),
    );
    expect(saved.length).toBeGreaterThan(0);
    // PNG signature
    expect(saved.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
  });

  it("rejects a non-data-URI string", () => {
    const result = decodeDataUriToUploads("https://example.com/x.png");
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.error).toMatch(/not a data URI/);
  });

  it("rejects a malformed data URI", () => {
    const result = decodeDataUriToUploads("data:image/png;WHAT,abc");
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.error).toMatch(/invalid data URI/);
  });

  it("rejects an unsupported content type", () => {
    const result = decodeDataUriToUploads(
      `data:application/pdf;base64,${TINY_PNG_B64}`,
    );
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.error).toMatch(/unsupported content type/);
  });

  it("rejects an oversize payload", () => {
    // 6 MB of base64 '=' padding = decodes to ~4.5 MB, not enough. Build
    // a payload of 6 MB decoded bytes: base64 expands 3 → 4, so 8 MB of
    // base64 chars → ~6 MB decoded. Use 'A' (decodes to 0x00).
    const oversize = "A".repeat(8 * 1024 * 1024);
    const result = decodeDataUriToUploads(
      `data:image/png;base64,${oversize}`,
    );
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.error).toMatch(/exceeds/);
  });
});
```

### Step 4: Run tests

```bash
pnpm test tests/server/uploads.test.ts
```

Expected: 5 passing.

Also run the full unit suite to confirm the `fetchImageToUploads` refactor didn't regress anything:

```bash
pnpm typecheck
pnpm test
```

Expected: typecheck clean; 77 prior + 5 new = 82 passing.

### Step 5: Commit

```bash
git add src/server/uploads.ts tests/server/uploads.test.ts
git commit -m "feat(uploads): decodeDataUriToUploads + share save tail with fetcher"
```

---

## Task 2: Dispatch URL vs data URI in the importer

**File:** Modify `src/server/import-export.ts`

### Step 1: Update the image-column fetch block

The existing block (shipped in the image-column feature) looks like:

```typescript
const rawImage = mapped.primaryImageUrl;
if (typeof rawImage === "string" && rawImage.trim().length > 0) {
  const trimmed = rawImage.trim();
  const result = await fetchImageToUploads(trimmed);
  if (result.ok) {
    mapped.primaryImageUrl = result.path;
  } else {
    mapped.primaryImageUrl = undefined;
    errors.push({
      row: rowNum,
      message: `image download failed (${trimmed}): ${result.error}`,
    });
  }
}
```

Change the dispatch:

```typescript
const rawImage = mapped.primaryImageUrl;
if (typeof rawImage === "string" && rawImage.trim().length > 0) {
  const trimmed = rawImage.trim();
  const result = trimmed.startsWith("data:")
    ? decodeDataUriToUploads(trimmed)
    : await fetchImageToUploads(trimmed);
  if (result.ok) {
    mapped.primaryImageUrl = result.path;
  } else {
    mapped.primaryImageUrl = undefined;
    // Truncate the raw value in the error message — a data URI can be
    // megabytes of base64; the first 60 chars are enough to identify
    // the row without blowing up the errors[] payload.
    const display = trimmed.length > 60 ? `${trimmed.slice(0, 60)}…` : trimmed;
    errors.push({
      row: rowNum,
      message: `image import failed (${display}): ${result.error}`,
    });
  }
}
```

Two changes:
- Prefix-sniff routes to either decoder or fetcher
- Error message truncates the source string (a data URI in full would be huge)

Update the import at the top of the file:

```typescript
import {
  decodeDataUriToUploads,
  fetchImageToUploads,
} from "./uploads";
```

### Step 2: Run tests

```bash
pnpm typecheck
pnpm test
```

Expected: 82 passing (no new tests in this task — Task 4 covers the e2e).

### Step 3: Commit

```bash
git add src/server/import-export.ts
git commit -m "feat(import): accept data URI images in the CSV image column"
```

---

## Task 3: Update `docs/IMPORT.md`

**File:** Modify `docs/IMPORT.md`

### Step 1: Extend the "Image column" section

The existing section has a "Rules:" bullet list. Keep the bullets but find the line about URL scheme:

```
- URL must be `http://` or `https://`. File paths on the server are not accepted — ...
```

Extend with:

```
- URL must be `http://` or `https://`, **or** a base64 data URI of the form
  `data:image/<type>;base64,<payload>`. File paths on the server are not
  accepted — the importer runs behind a web POST, so server-local paths
  would be meaningless.
```

Then after the existing "Example:" block, add a second subsection:

```markdown
### Data URIs for inline image bytes

When an agent already has image bytes in hand (from a scrape, a document
extraction, etc.), embedding them directly in the CSV is simpler than
pre-uploading. Format:

```csv
name,item type,image
"Inline Image","stamp_set","data:image/png;base64,iVBORw0KGgoAAAANSUhEUg..."
```

The importer recognises the `data:` prefix, decodes the base64 payload,
and writes the bytes to the uploads directory with the appropriate
extension for the content type.

**Tradeoffs:**

- **CSV file size grows.** Base64 expands bytes by ~33%. A batch of 100
  items with 1 MB images each produces a ~130 MB CSV. Fine for agent
  pipelines, not fine for Excel or Google Sheets — those will truncate
  or choke on cells longer than ~32k characters. Data-URI CSVs are
  agent-authored, not human-edited.
- **Memory during import.** `papaparse` loads the whole CSV into memory
  during parse; very large data-URI-heavy CSVs (200 MB+) will push
  Node's heap. Split into batches if that matters.
- **Per-row failure semantics unchanged.** Malformed data URI, unsupported
  content type, or oversize payload produce the same `errors[]` entry
  shape; the item still imports with `primary_image_url = null`.
```

### Step 2: Commit

```bash
git add docs/IMPORT.md
git commit -m "docs(import): document data URI image support + tradeoffs"
```

---

## Task 4: E2E test with an inline PNG data URI

**File:** Create `e2e/import-image-data-uri.spec.ts`

### Step 1: Write the spec

```typescript
import { test, expect } from "@playwright/test";

// Same tiny 1×1 transparent PNG used in the unit tests.
const TINY_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

test.describe("Import — image column (data URI)", () => {
  test("imports an inline data URI and serves the decoded bytes", async ({
    request,
  }) => {
    const dataUri = `data:image/png;base64,${TINY_PNG_B64}`;
    const csv =
      "name,item type,image\n" +
      `"E2E Data URI Item","stamp_set","${dataUri}"\n`;

    const res = await request.post("/api/import/csv", {
      multipart: {
        file: {
          name: "data-uri.csv",
          mimeType: "text/csv",
          buffer: Buffer.from(csv),
        },
      },
    });
    expect(res.ok()).toBe(true);

    const result = (await res.json()) as {
      imported: number;
      errors: Array<{ row: number; message: string }>;
    };
    expect(result.imported).toBe(1);
    expect(result.errors).toEqual([]);

    const items = (await (await request.get("/api/items")).json()) as {
      items: Array<{ name: string; primaryImageUrl: string | null }>;
    };
    const item = items.items.find((i) => i.name === "E2E Data URI Item");
    expect(item).toBeDefined();
    expect(item!.primaryImageUrl).toMatch(
      /^\/uploads\/img_[a-f0-9]{16}\.png$/,
    );

    // Prove the decoded bytes round-trip through the uploads route.
    const fetched = await request.get(item!.primaryImageUrl!);
    expect(fetched.ok()).toBe(true);
    const bytes = await fetched.body();
    // PNG signature.
    expect(bytes.subarray(0, 8).toString("hex")).toBe(
      "89504e470d0a1a0a",
    );
  });

  test("malformed data URI does not block the row", async ({ request }) => {
    const csv =
      "name,item type,image\n" +
      `"E2E Broken Data URI","stamp_set","data:image/png;garbage,aaa"\n`;

    const res = await request.post("/api/import/csv", {
      multipart: {
        file: {
          name: "broken-data-uri.csv",
          mimeType: "text/csv",
          buffer: Buffer.from(csv),
        },
      },
    });
    expect(res.ok()).toBe(true);
    const result = (await res.json()) as {
      imported: number;
      errors: Array<{ row: number; message: string }>;
    };
    expect(result.imported).toBe(1);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0].message).toMatch(/image import failed/);

    const items = (await (await request.get("/api/items")).json()) as {
      items: Array<{ name: string; primaryImageUrl: string | null }>;
    };
    const item = items.items.find((i) => i.name === "E2E Broken Data URI");
    expect(item).toBeDefined();
    expect(item!.primaryImageUrl).toBeNull();
  });
});
```

### Step 2: Run the spec

```bash
rm -f data/morris-e2e.db*
pnpm test:e2e import-image-data-uri
```

Expected: 2 passing.

### Step 3: Full e2e sweep

```bash
rm -f data/morris-e2e.db*
pnpm test:e2e
```

Expected: prior 197 + 2 new = **199 passing** (or 196 + 2 = 198 with `MORRIS_E2E_SKIP_EXTERNAL=1`).

### Step 4: Commit

```bash
git add e2e/import-image-data-uri.spec.ts
git commit -m "test(e2e): CSV import accepts inline base64 PNG data URIs"
```

---

## Task 5: Verification sweep + push (no merge)

- [ ] **Step 1: Full sweep**

```bash
pnpm typecheck
pnpm test
rm -f data/morris-e2e.db*
pnpm test:e2e
pnpm build
```

Expected: clean typecheck, 82 unit tests, 199 e2e tests (or 198 + 1 skipped), web build green.

- [ ] **Step 2: Push — DO NOT merge**

```bash
git push -u origin feat/import-data-uri-images
```

Stop. Wait for user review.

---

## Self-Review

**Spec coverage:**
- Data URI decoder → Task 1 ✓
- Shared save tail → Task 1 ✓
- Dispatch in importer → Task 2 ✓
- Docs → Task 3 ✓
- Unit tests (5 cases) → Task 1 ✓
- E2E tests (2 cases) → Task 4 ✓

**Placeholder scan:** every step has concrete code / commands / expected outputs. The tiny-PNG base64 constant is the same across the unit test and e2e test — swap once if needed, and it'll match.

**Type consistency:** `FetchImageResult` reused unchanged (the name is slightly misleading for the data URI path, but renaming it is scope creep — the discriminated union means the caller doesn't care).

**Out of scope (explicit):**
- Non-base64 data URIs (URL-encoded payloads)
- Data URI size caps beyond the shared 5 MB image limit
- Special editor-support for chunked / multi-line CSV cells
- Pass-through of pre-uploaded `/uploads/...` paths
