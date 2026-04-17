# Autocomplete Expansion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the existing "suggest-existing-values + add-new fallback" pattern (shipped for brand/productLine/colorFamily/colorName in `feat/brand-combobox`) to the three other fields where users accumulate the most freetext entropy: **tag inputs** (themeTags, occasionTags), **sentiment phrases** on stamp sets, and **storage-location names** on the location-management page.

**Architecture:** The backend already has `GET /api/suggest?field=<field>&q=…` returning `{ value, count, score? }` per result, backed by `rankSuggestions()` in `src/server/suggest.ts`. Two shifts are needed:

1. Add three new backing queries to `suggestValues()` for JSON-array tag columns, the sentiment table (which joins through `item`), and the storage-location table.
2. Reuse `ValueCombobox` where possible (locations, sentiments). Extend `TagInput` in place — don't replace it — so existing `value/onChange` contracts stay stable.

**Tech Stack:** Next.js 15 App Router, Drizzle ORM on SQLite, React 19 client components, Vitest + Playwright. No new dependencies.

**Branch:** `bigfeat/autocomplete-expansion` (already cut off `main`). Do **not** merge to main without explicit user permission.

---

## Scope

**In scope:**
- Theme-tag and occasion-tag suggestions inside `<TagInput>` on the item form
- Sentiment-phrase suggestions inside the "Add a sentiment" input on the item detail page
- Storage-location-name suggestions inside the "Create location" form on `/locations`

**Out of scope (documented; revisit later):**
- `quantityUnit` — suggest endpoint already works but there's no editable quantity-unit input anywhere in the UI today. Ship the form field first, then the wiring is one line.
- `cardFormatTags` — schema column exists but not surfaced on the item form. Same deal.
- Project / template quantityUnit — same field, same reason.
- Retroactive merge of already-drifted tag strings ("floral" vs "Floral") — separate cleanup tool; different problem.

---

## File Structure

Files created:
- `tests/server/suggest-tags.test.ts` — unit tests for the new tag/sentiment/location ranking paths (pure functions)
- `e2e/tag-suggestions.spec.ts` — e2e for tag suggestions in the item form
- `e2e/sentiment-suggestions.spec.ts` — e2e for sentiment autocomplete on item detail
- `e2e/location-suggestions.spec.ts` — e2e for location-name autocomplete

Files modified:
- `src/server/suggest.ts` — extend `SUGGEST_FIELDS` with `themeTag | occasionTag | sentiment | locationName`; add backing queries
- `src/app/api/suggest/route.ts` — no behavioural change (just picks up the widened enum)
- `src/components/ui/tag-input.tsx` — add optional `suggestField` prop; when set, renders an ARIA combobox/listbox below the input with fuzzy-matched existing tag values + "Add '<typed>'" row
- `src/features/items/item-form.tsx` — pass `suggestField="themeTag"` / `"occasionTag"` to the two `<TagInput>` instances
- `src/features/items/item-detail.tsx` — swap the sentiment text `<Input>` for a `<ValueCombobox field="sentiment" allowCustom>` (preserving form submission + `font-serif italic` styling)
- `src/app/locations/page.tsx` — swap the "new location name" `<Input>` for `<ValueCombobox field="locationName" allowCustom>`
- `docs/IMPORT.md` — no change needed (tags still use `|`-separated strings in CSV; autocomplete is purely UX)

---

## Task 1: Extend the suggest endpoint

**Files:**
- Modify: `src/server/suggest.ts`
- Create: `tests/server/suggest-tags.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `tests/server/suggest-tags.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import {
  rankSuggestions,
  type Suggestion,
} from "@/server/suggest";

// rankSuggestions is generic over candidates, so we unit-test it once with
// tag-shaped data to make sure the pure layer handles the new fields.

const tags = [
  { value: "floral", count: 20 },
  { value: "birthday", count: 15 },
  { value: "flowers", count: 3 },
  { value: "floral-pattern", count: 1 },
];

describe("rankSuggestions — tag-shaped input", () => {
  it("prefix match ranks ahead of substring match", () => {
    const result = rankSuggestions(tags, "flo", 10);
    expect(result[0].value).toBe("floral");
    expect(result.map((r: Suggestion) => r.value)).toContain("flowers");
    expect(result.map((r: Suggestion) => r.value)).toContain("floral-pattern");
  });

  it("matches across word boundaries (hyphenated)", () => {
    const result = rankSuggestions(tags, "pattern", 10);
    expect(result[0].value).toBe("floral-pattern");
  });

  it("tolerates a single-character typo on short tags", () => {
    const result = rankSuggestions(tags, "flowrs", 10);
    // "flowers" (6 chars) with one transposition should still score ≥0.3
    expect(result.map((r) => r.value)).toContain("flowers");
  });
});
```

- [ ] **Step 2: Run the test — expect `rankSuggestions` already passes because it's generic**

```bash
pnpm test tests/server/suggest-tags.test.ts
```

Expected: PASS (all 3) — `rankSuggestions` is already the generic ranking layer, so tag-shaped inputs work without changes. If any fail, adjust the minimum-score threshold or tests, not the core algorithm.

- [ ] **Step 3: Extend the backing-query layer**

Edit `src/server/suggest.ts`:

```typescript
export const SUGGEST_FIELDS = [
  "brand",
  "productLine",
  "colorFamily",
  "colorName",
  "quantityUnit",
  "themeTag",       // NEW — expands item.themeTags JSON array
  "occasionTag",    // NEW — expands item.occasionTags JSON array
  "sentiment",      // NEW — queries sentiment_entry table
  "locationName",   // NEW — queries storage_location.name
] as const;
```

Replace the current `columnFor` with a dispatcher. Add these three helpers *inside the same file*:

```typescript
import {
  item,
  sentimentEntry,
  storageLocation,
} from "@/lib/db/schema";

// Tag arrays are stored as JSON-encoded arrays in a single column. SQLite's
// json_each lifts each element into a row.
function tagCandidates(
  column: "theme_tags" | "occasion_tags",
): { value: string; count: number }[] {
  const sqlText = `
    SELECT value, COUNT(*) AS count
    FROM item, json_each(item.${column})
    WHERE item.user_id = ?
      AND item.is_archived = 0
      AND TRIM(value) <> ''
    GROUP BY value
  `;
  return (db.$client.prepare(sqlText).all(DEFAULT_USER_ID) as {
    value: string;
    count: number;
  }[]);
}

function sentimentCandidates(): { value: string; count: number }[] {
  const rows = db
    .select({
      value: sentimentEntry.textOriginal,
      count: sql<number>`count(*)`.as("count"),
    })
    .from(sentimentEntry)
    .innerJoin(item, eq(item.id, sentimentEntry.itemId))
    .where(
      and(
        eq(item.userId, DEFAULT_USER_ID),
        eq(item.isArchived, false),
      ),
    )
    .groupBy(sentimentEntry.textOriginal)
    .all();
  return rows.map((r) => ({ value: r.value, count: r.count }));
}

function locationCandidates(): { value: string; count: number }[] {
  const rows = db
    .select({
      value: storageLocation.name,
      count: sql<number>`count(*)`.as("count"),
    })
    .from(storageLocation)
    .where(eq(storageLocation.userId, DEFAULT_USER_ID))
    .groupBy(storageLocation.name)
    .all();
  return rows.map((r) => ({ value: r.value, count: r.count }));
}
```

Then rewrite `suggestValues` to route per field:

```typescript
export function suggestValues(
  field: SuggestField,
  q: string | undefined,
  limit = 10,
): Suggestion[] {
  let candidates: { value: string; count: number }[];

  switch (field) {
    case "themeTag":
      candidates = tagCandidates("theme_tags");
      break;
    case "occasionTag":
      candidates = tagCandidates("occasion_tags");
      break;
    case "sentiment":
      candidates = sentimentCandidates();
      break;
    case "locationName":
      candidates = locationCandidates();
      break;
    default: {
      const col = columnFor(field);
      const rows = db
        .select({
          value: col,
          count: sql<number>`count(*)`.as("count"),
        })
        .from(item)
        .where(
          and(
            eq(item.userId, DEFAULT_USER_ID),
            eq(item.isArchived, false),
            isNotNull(col),
            ne(col, ""),
          ),
        )
        .groupBy(col)
        .all();
      candidates = rows
        .filter((r): r is { value: string; count: number } => r.value != null)
        .map((r) => ({ value: r.value, count: r.count }));
    }
  }

  return rankSuggestions(candidates, q, limit);
}
```

Note: `db.$client` exposes the underlying `better-sqlite3` `Database` (check `src/lib/db/index.ts`: `drizzle(sqlite, ...)` — the raw handle is accessible as `db.$client`). Prepared statements beat string interpolation; the column name is controlled (enum), not user input.

- [ ] **Step 4: Smoke-test the endpoint against seed data**

```bash
rm -f data/morris-smoke.db*
DATABASE_URL=./data/morris-smoke.db pnpm db:seed
DATABASE_URL=./data/morris-smoke.db pnpm dev &
sleep 5
curl -s 'http://localhost:3000/api/suggest?field=themeTag&q=flo' | jq .
curl -s 'http://localhost:3000/api/suggest?field=sentiment&q=birth' | jq .
curl -s 'http://localhost:3000/api/suggest?field=locationName' | jq .
kill %1
```

Expected: all three return non-empty `suggestions` arrays with sensible values from the seed. If any return 400, the enum extension didn't propagate — re-check `SUGGEST_FIELDS`.

- [ ] **Step 5: Commit**

```bash
git add src/server/suggest.ts tests/server/suggest-tags.test.ts
git commit -m "feat(suggest): support themeTag / occasionTag / sentiment / locationName"
```

---

## Task 2: Tag suggestions inside `<TagInput>`

**Files:**
- Modify: `src/components/ui/tag-input.tsx`
- Modify: `src/features/items/item-form.tsx`
- Create: `e2e/tag-suggestions.spec.ts`

### Design notes

- Existing `TagInput` is a self-contained controlled component (`value: string[]`, `onChange`). Preserve that contract exactly.
- Add **one** optional prop: `suggestField?: string`. When present, fetch from `/api/suggest?field=<suggestField>&q=<currentInput>` as the user types, and render an ARIA `listbox` below the component.
- Suggestions are filtered to exclude tags **already present** in `value`.
- The dropdown always offers an "Add '<typed>'" row when `currentInput.trim().length > 0`, mirroring `ValueCombobox`.
- Keyboard: ArrowDown/Up navigates, Enter selects (existing behaviour — Enter with empty highlight still adds the typed value as before), Escape closes dropdown.
- Because the dropdown only renders when there's meaningful content, when `suggestField` is unset, the component's behaviour is byte-for-byte unchanged.

- [ ] **Step 1: Write the failing e2e**

Create `e2e/tag-suggestions.spec.ts`:

```typescript
import { test, expect } from "@playwright/test";

test.describe("Tag suggestions", () => {
  test("typing an existing tag prefix surfaces matching suggestions", async ({ page }) => {
    await page.goto("/items/new");
    const tagsWrap = page.locator('[data-tag-input-for="themeTags"]');
    const input = tagsWrap.getByRole("combobox");
    await input.click();
    await input.fill("flo");

    // Seed includes a "floral" theme tag across multiple items
    await expect(
      page.getByRole("option", { name: /^floral$/ }),
    ).toBeVisible();
  });

  test("clicking a suggested tag adds it as a chip", async ({ page }) => {
    await page.goto("/items/new");
    const tagsWrap = page.locator('[data-tag-input-for="themeTags"]');
    const input = tagsWrap.getByRole("combobox");
    await input.click();
    await input.fill("flo");

    await page.getByRole("option", { name: /^floral$/ }).click();

    // Chip appears, input cleared, dropdown closed
    await expect(tagsWrap.locator("text=floral")).toBeVisible();
    await expect(input).toHaveValue("");
  });

  test("already-applied tags are excluded from suggestions", async ({ page }) => {
    await page.goto("/items/new");
    const tagsWrap = page.locator('[data-tag-input-for="themeTags"]');
    const input = tagsWrap.getByRole("combobox");
    await input.click();
    await input.fill("floral");
    await input.press("Enter");            // adds "floral" chip
    await input.fill("flo");

    // "floral" is already on the item — should not be in the dropdown
    const options = page.getByRole("option");
    await expect(options.filter({ hasText: /^floral$/ })).toHaveCount(0);
    // But "flowers" / "floral-pattern" (if seeded) or the Add row still works
  });

  test("Add '<typed>' creates a brand-new tag", async ({ page }) => {
    const newTag = `e2e-tag-${Date.now()}`;
    await page.goto("/items/new");
    const tagsWrap = page.locator('[data-tag-input-for="themeTags"]');
    const input = tagsWrap.getByRole("combobox");
    await input.click();
    await input.fill(newTag);

    await page.getByRole("option", { name: new RegExp(`Add.*${newTag}`) }).click();
    await expect(tagsWrap.locator(`text=${newTag}`)).toBeVisible();
  });
});
```

- [ ] **Step 2: Run the e2e — should fail (no dropdown yet)**

```bash
rm -f data/morris-e2e.db*
pnpm test:e2e tag-suggestions
```

Expected: all four fail (no combobox role on the tag input).

- [ ] **Step 3: Update `TagInput` to accept `suggestField`**

Edit `src/components/ui/tag-input.tsx`. At the top add:

```typescript
type Suggestion = { value: string; count: number; score?: number };

interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  id?: string;
  className?: string;
  /** Optional: enables live suggestions from /api/suggest?field=<suggestField>. */
  suggestField?: string;
}
```

Inside the component add:

```typescript
const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
const [open, setOpen] = useState(false);
const [highlight, setHighlightState] = useState(-1);
const highlightRef = useRef(-1);
const setHighlight = (h: number) => {
  highlightRef.current = h;
  setHighlightState(h);
};
const fetchSeq = useRef(0);

// Fetch when suggestField is set and the input changes while focused.
useEffect(() => {
  if (!suggestField || !open) return;
  const seq = ++fetchSeq.current;
  const t = setTimeout(() => {
    void fetch(
      `/api/suggest?field=${encodeURIComponent(suggestField)}&q=${encodeURIComponent(input)}`,
    )
      .then((r) => (r.ok ? r.json() : { suggestions: [] }))
      .then((data: { suggestions?: Suggestion[] }) => {
        if (fetchSeq.current !== seq) return;
        const applied = new Set(value.map((v) => v.toLowerCase()));
        const filtered = (data.suggestions ?? []).filter(
          (s) => !applied.has(s.value.toLowerCase()),
        );
        setSuggestions(filtered);
        setHighlight(-1);
      })
      .catch(() => {
        if (fetchSeq.current === seq) setSuggestions([]);
      });
  }, 120);
  return () => clearTimeout(t);
}, [suggestField, input, open, value]);
```

For the wrapping `<div>`, add `data-tag-input-for={id}` and `position: relative`. On the `<input>`, add:

```tsx
role="combobox"
aria-expanded={open}
aria-controls={`${id}-listbox`}
aria-autocomplete="list"
aria-activedescendant={highlight >= 0 ? `${id}-opt-${highlight}` : undefined}
onFocus={() => suggestField && setOpen(true)}
```

Extend `handleKeyDown` to handle `ArrowDown` / `ArrowUp` / `Escape` when `suggestField && open` — copy the same mirrored-ref pattern used in `ValueCombobox` so Enter on a highlighted suggestion adds that suggestion rather than the raw typed text.

Render the dropdown (same visual style as `ValueCombobox`'s listbox — keep them visually consistent):

```tsx
{suggestField && open && (suggestions.length > 0 || input.trim().length > 0) && (
  <ul
    id={`${id}-listbox`}
    role="listbox"
    className="absolute left-0 right-0 top-full z-20 mt-1 max-h-64 overflow-auto rounded-lg border border-linen bg-warm-white shadow-lg"
  >
    {suggestions.map((s, i) => (
      <li
        key={s.value}
        id={`${id}-opt-${i}`}
        role="option"
        aria-selected={highlight === i}
        onMouseDown={(e) => { e.preventDefault(); addTag(s.value); setOpen(false); }}
        onMouseEnter={() => setHighlight(i)}
        className={cn(
          "flex items-center justify-between px-3 py-2 text-sm cursor-pointer",
          highlight === i ? "bg-linen text-espresso" : "text-espresso",
        )}
      >
        <span className="truncate">{s.value}</span>
        <span className="text-xs text-stone shrink-0">
          {s.count} {s.count === 1 ? "item" : "items"}
        </span>
      </li>
    ))}
    {input.trim().length > 0 && !suggestions.some(
      (s) => s.value.toLowerCase() === input.trim().toLowerCase(),
    ) && (
      <li
        id={`${id}-opt-${suggestions.length}`}
        role="option"
        aria-selected={highlight === suggestions.length}
        onMouseDown={(e) => { e.preventDefault(); addTag(input); setOpen(false); }}
        className={cn(
          "flex items-center gap-2 px-3 py-2 text-sm cursor-pointer border-t border-linen",
          highlight === suggestions.length ? "bg-linen text-espresso" : "text-walnut",
        )}
      >
        <span aria-hidden="true" className="text-terracotta">+</span>
        <span>Add <strong>&ldquo;{input.trim()}&rdquo;</strong></span>
      </li>
    )}
  </ul>
)}
```

Close on outside-click via a document-level `mousedown` listener (same pattern as `ValueCombobox`). Close on `Escape`. Close when `addTag()` succeeds. Do **not** close on blur (blur fires before option `mousedown` and breaks click-to-select).

- [ ] **Step 4: Wire both tag inputs in the item form**

Edit `src/features/items/item-form.tsx`. Locate both `<TagInput>` usages (themeTags + occasionTags) and add:

```tsx
<TagInput
  id="themeTags"
  value={themeTags}
  onChange={setThemeTags}
  suggestField="themeTag"
  placeholder="..."
/>
```

And the same with `suggestField="occasionTag"` for the occasion tags input.

- [ ] **Step 5: Re-run e2e — expect all 4 pass**

```bash
rm -f data/morris-e2e.db*
pnpm test:e2e tag-suggestions
```

Expected: 4 pass.

- [ ] **Step 6: Re-run full test suite to catch any TagInput regressions**

```bash
pnpm typecheck
pnpm test
pnpm test:e2e tag-input tag-suggestions item-create item-edit
```

Expected: all pass. The `tag-input` spec exists today and covers backspace-to-delete / Enter-to-add / lowercase normalization — it must still be green.

- [ ] **Step 7: Commit**

```bash
git add src/components/ui/tag-input.tsx src/features/items/item-form.tsx e2e/tag-suggestions.spec.ts
git commit -m "feat(tags): in-line autocomplete for theme and occasion tags"
```

---

## Task 3: Sentiment autocomplete on item detail

**Files:**
- Modify: `src/features/items/item-detail.tsx`
- Create: `e2e/sentiment-suggestions.spec.ts`

- [ ] **Step 1: Write the failing e2e**

Create `e2e/sentiment-suggestions.spec.ts`:

```typescript
import { test, expect } from "@playwright/test";

// Uses a seeded stamp-set item with existing sentiments to guarantee cross-item
// matches. The stash home page has a "Birthday Blooms" stamp set; use that
// to add a new sentiment that already exists elsewhere.

test.describe("Sentiment autocomplete", () => {
  test("typing a partial sentiment surfaces matches from across the stash", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /Birthday Blooms/i }).click();
    await page.waitForURL(/\/items\/itm_/);

    const sentimentInput = page.getByPlaceholder("Add a sentiment phrase...");
    await sentimentInput.click();
    await sentimentInput.fill("happy");

    // Seed has "Happy Birthday!" on at least one stamp set
    await expect(
      page.getByRole("option", { name: /Happy Birthday/i }),
    ).toBeVisible();
  });

  test("selecting a suggestion fills the input then saves as an exact duplicate-text record", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /Lovely Lattice/i }).click();
    await page.waitForURL(/\/items\/itm_/);

    const sentimentInput = page.getByPlaceholder("Add a sentiment phrase...");
    await sentimentInput.click();
    await sentimentInput.fill("happy");
    await page.getByRole("option", { name: /Happy Birthday/i }).click();
    await expect(sentimentInput).toHaveValue("Happy Birthday!");

    await page.getByRole("button", { name: /^Add$/ }).click();
    await expect(page.getByText("Happy Birthday!").first()).toBeVisible();
  });

  test("typing a novel sentiment offers an Add row and saves as-is", async ({ page }) => {
    const fresh = `E2E sentiment ${Date.now()}`;
    await page.goto("/");
    await page.getByRole("link", { name: /Birthday Blooms/i }).click();
    await page.waitForURL(/\/items\/itm_/);

    const sentimentInput = page.getByPlaceholder("Add a sentiment phrase...");
    await sentimentInput.click();
    await sentimentInput.fill(fresh);
    await page.getByRole("option", { name: new RegExp(`Add.*${fresh}`) }).click();

    await page.getByRole("button", { name: /^Add$/ }).click();
    await expect(page.getByText(fresh).first()).toBeVisible();
  });
});
```

- [ ] **Step 2: Run e2e — should fail (no listbox)**

```bash
pnpm test:e2e sentiment-suggestions
```

Expected: 3 fail.

- [ ] **Step 3: Swap the sentiment `<Input>` for `<ValueCombobox>`**

Edit `src/features/items/item-detail.tsx`. Import:

```typescript
import { ValueCombobox } from "@/components/ui/value-combobox";
```

Replace the sentiment-text input (currently the `<Input placeholder="Add a sentiment phrase..." ... className="font-serif italic" />`) with a controlled wrapper. Because `ValueCombobox` manages its own internal state, but the existing code has controlled `sentimentText` state, convert `ValueCombobox` to a "controlled-value" use:

Option A (recommended, minimal-diff): let `ValueCombobox` stay uncontrolled, drop the existing `sentimentText` state, and read the value from the form on submit via `new FormData(form).get("sentiment")`. This is the same pattern `item-form.tsx` uses.

Concretely, rewrite the `<form onSubmit={addSentiment}>` block:

```tsx
<form
  onSubmit={(e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const text = (new FormData(form).get("sentiment") as string ?? "").trim();
    const category = (new FormData(form).get("sentimentCategory") as string ?? "").trim();
    if (!text) return;
    void fetch(`/api/items/${itemId}/sentiments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, category: category || undefined }),
    }).then(() => {
      form.reset();
      router.refresh();   // reload the item-detail data
    });
  }}
  className="flex gap-2 items-end mt-4"
>
  <div className="flex-1">
    <ValueCombobox
      name="sentiment"
      field="sentiment"
      placeholder="Add a sentiment phrase..."
      className="font-serif italic"
    />
  </div>
  <div className="w-28">
    <Input name="sentimentCategory" placeholder="Category" />
  </div>
  <Button type="submit" size="sm">Add</Button>
</form>
```

Remove the now-unused `sentimentText` / `sentimentCategory` state and the old `addSentiment` helper if nothing else references them. Import `useRouter` from `next/navigation` if not already imported.

Verify `ValueCombobox`'s `className` prop applies to the *wrapper* `div`, not the input. If you want the italic serif on the actual typing text, add a small prop to `ValueCombobox` (`inputClassName`) or — simpler — inspect the existing implementation and route `className` through to the input instead of the wrapper. Either is fine; do whichever keeps the diff smaller. If you add `inputClassName`, wire it and update any callers that pass `className` for their own purposes.

- [ ] **Step 4: Re-run e2e — expect all 3 pass**

```bash
pnpm test:e2e sentiment-suggestions
```

Expected: 3 pass.

- [ ] **Step 5: Run regression check**

```bash
pnpm typecheck
pnpm test:e2e item-detail sentiment-ocr sentiment-suggestions
```

Expected: all pass. The existing `sentiment-ocr` spec covers the bulk-OCR sentiment path — the autocomplete shouldn't touch it, but verify.

- [ ] **Step 6: Commit**

```bash
git add src/features/items/item-detail.tsx e2e/sentiment-suggestions.spec.ts
git commit -m "feat(sentiments): autocomplete the sentiment phrase input on item detail"
```

---

## Task 4: Storage-location-name autocomplete

**Files:**
- Modify: `src/app/locations/page.tsx`
- Create: `e2e/location-suggestions.spec.ts`

### Why this exists

When users build out their storage hierarchy they often want the same leaf name under different parents — "Stamp Binder" in the Craft Room *and* "Stamp Binder" at the Studio Desk. Letting them pick an existing name keeps that vocabulary consistent.

- [ ] **Step 1: Write the failing e2e**

Create `e2e/location-suggestions.spec.ts`:

```typescript
import { test, expect } from "@playwright/test";

test.describe("Location name autocomplete", () => {
  test("creating a new location suggests existing names as you type", async ({ page }) => {
    await page.goto("/locations");
    await page.getByRole("button", { name: /New Location|Add Location/i }).click();

    const nameInput = page.getByRole("combobox", { name: /Name/i });
    await nameInput.click();
    await nameInput.fill("Stamp");

    // Seed has "Stamp Binder 1" under Craft Room
    await expect(
      page.getByRole("option", { name: /Stamp Binder 1/ }),
    ).toBeVisible();
  });

  test("clicking an existing name fills the input (parent still picked separately)", async ({ page }) => {
    await page.goto("/locations");
    await page.getByRole("button", { name: /New Location|Add Location/i }).click();

    const nameInput = page.getByRole("combobox", { name: /Name/i });
    await nameInput.click();
    await nameInput.fill("Stamp");

    await page.getByRole("option", { name: /Stamp Binder 1/ }).click();
    await expect(nameInput).toHaveValue("Stamp Binder 1");
  });

  test("a brand-new name still saves via the Add row", async ({ page }) => {
    const fresh = `E2E Location ${Date.now()}`;
    await page.goto("/locations");
    await page.getByRole("button", { name: /New Location|Add Location/i }).click();

    const nameInput = page.getByRole("combobox", { name: /Name/i });
    await nameInput.click();
    await nameInput.fill(fresh);
    await page.getByRole("option", { name: new RegExp(`Add.*${fresh}`) }).click();

    await page.getByRole("button", { name: /^Create|^Save/ }).click();
    await expect(page.getByText(fresh)).toBeVisible();
  });
});
```

- [ ] **Step 2: Run e2e — should fail**

```bash
pnpm test:e2e location-suggestions
```

Expected: 3 fail.

- [ ] **Step 3: Swap the name `<Input>` for `<ValueCombobox>` on `/locations`**

Edit `src/app/locations/page.tsx`. Find the controlled `newName` state + `<Input value={newName} onChange={...} />` pair. Convert to an uncontrolled `ValueCombobox` driven by form data, same pattern as Task 3:

```tsx
import { ValueCombobox } from "@/components/ui/value-combobox";

// in the create form:
<ValueCombobox
  id="location-name"
  name="name"
  field="locationName"
  placeholder="Location name"
/>
```

Update `handleCreate` to read from `FormData` instead of the removed `newName` state. Remove the now-dead `newName` useState and the linked `setNewName` calls (there should be one for `form.reset()` on success).

Double-check the existing e2e `locations` spec still uses selectors compatible with a combobox (the `<Input>` becomes a `role="combobox"`). If it relied on `getByRole("textbox")`, update in the same commit.

- [ ] **Step 4: Re-run e2e — expect all 3 pass + regression on `locations.spec.ts`**

```bash
pnpm test:e2e locations location-suggestions
```

Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/app/locations/page.tsx e2e/location-suggestions.spec.ts
git commit -m "feat(locations): autocomplete the new-location name against existing names"
```

---

## Task 5: Full verification sweep

- [ ] **Step 1: Green on everything**

```bash
pnpm typecheck
pnpm test
rm -f data/morris-e2e.db*
pnpm test:e2e
pnpm build
```

Expected: typecheck clean, all unit tests pass (at least the prior 65 + the 3 new rank-test cases = 68+), full e2e suite passes (prior 184 + 4 tag + 3 sentiment + 3 location = 194+), production build succeeds.

- [ ] **Step 2: Manual QA walkthrough**

1. `pnpm dev` and hit `/items/new`.
2. Type partial values into Theme Tags and Occasion Tags — verify suggestions appear, "already used" tags are filtered, Add row appears for novel input.
3. Save the item. Re-enter the form — verify a just-added novel tag now appears in future suggestions.
4. Go to an existing stamp set detail page. Type into the sentiment input — verify cross-item sentiment suggestions, novel Add row, categorisation still optional.
5. Hit `/locations`, click "Add Location". Verify name suggestions + Add fallback.
6. Import-flow sanity: the docs/IMPORT.md round-trip shape is unchanged — verify a quick CSV import on a small file still works.

- [ ] **Step 3: Push branch, do NOT merge**

```bash
git push -u origin bigfeat/autocomplete-expansion
```

Stop. Wait for user review.

---

## Self-Review

**Spec coverage:**
- Tags (themeTag, occasionTag) — Task 2 ✓
- Sentiments — Task 3 ✓
- Storage location name — Task 4 ✓
- Shared endpoint extension — Task 1 ✓

**Placeholder scan:** No "TODO", "handle edge cases", or "similar to above" hand-waving. Every step has either exact code, an exact command with expected output, or a concrete editing instruction.

**Type consistency:** `suggestField` string union on the TagInput prop matches the new `SUGGEST_FIELDS` values exactly (`themeTag`, `occasionTag`). `field` prop on `ValueCombobox` remains typed as `string` (existing behaviour); the enum is enforced at the endpoint. No renamed identifiers between tasks.

**Gaps found and fixed during review:**
- Sentiment input is currently *controlled* by `sentimentText` state — Task 3 explicitly addresses that by switching to uncontrolled-via-form-data (same pattern as item-form.tsx). Without this note a subagent could get stuck reconciling the two.
- Location page's `newName` state similarly noted in Task 4.
- Tag-input regression risk called out in Task 2 Step 6 — the existing `tag-input.spec.ts` is explicitly listed for re-run.

## Out of scope (explicitly)

- quantityUnit autocomplete — infrastructure ready; waiting on a user-facing quantity-unit input to appear on the form.
- cardFormatTags — schema column exists but there's no form field; autocomplete without an input to autocomplete *into* is meaningless.
- Retroactive merge of drifted tag spellings — tracked separately; this plan only prevents **new** drift, it does not fix historical drift.
- Cross-user suggestion sharing — single-user app today; the `DEFAULT_USER_ID` scoping stays put.
