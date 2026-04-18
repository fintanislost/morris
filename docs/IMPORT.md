# Importing Stash Items Into Morris

This document is both a human reference and a brief for a coding agent who's been asked to prepare (massage, clean, reshape) data for bulk import into Morris.

## How import works

- Morris imports item data as **CSV**, one item per row.
- Endpoint: `POST /api/import/csv` (multipart form field `file`). The UI at `/import` does the same thing.
- On submit, Morris auto-detects a **column → field mapping** from your headers (case-insensitive, accepts several aliases per field — see table below). You can also supply an explicit mapping as a JSON form field `mapping` of the form `{ "Your Header": "canonicalField" }`.
- Each row is validated with Zod (`src/lib/validations/item.ts`). Invalid rows are reported in the response; valid rows are inserted. Import is **not** all-or-nothing — partial success is normal.
- Tags and sentiments inside a single cell use the pipe (`|`) character as the in-cell separator, e.g. `spring | birthday | thanks`.

## Canonical schema

| Canonical field | Required | Type / limit | Default | Header aliases the importer auto-detects |
|---|---|---|---|---|
| `name` | yes | string, 1–500 chars | — | `name`, `item name`, `product name`, `title`, `item` |
| `itemType` | no (defaults) | enum — see below | `stamp_set` | `item type`, `type`, `category`, `item_type`, `itemtype` |
| `brand` | no | string, ≤200 | `null` | `brand`, `manufacturer`, `maker`, `company` |
| `productLine` | no | string, ≤200 | `null` | `product line`, `line`, `collection`, `product_line` |
| `sku` | no | string, ≤100 | `null` | `sku`, `item number`, `product number`, `item_number` |
| `barcode` | no | string, ≤100 | `null` | `barcode`, `upc`, `ean`, `isbn` |
| `notes` | no | string, ≤2000 | `null` | `notes`, `note`, `description`, `comments` |
| `image` (URL) | no | HTTP/HTTPS URL; downloaded at import time | `null` | `image`, `image url`, `image_url`, `imageurl`, `photo`, `picture` |
| `colorFamily` | no | string, ≤100 | `null` | `color family`, `color`, `color_family`, `colorfamily` |
| `colorName` | no | string, ≤100 | `null` | `color name`, `color_name`, `colorname` |
| `quantityOwned` | no | number, ≥0 | `1` | `quantity`, `qty`, `count`, `quantity_owned`, `quantityowned` |
| `quantityUnit` | no | string, ≤50 | `each` | `unit`, `quantity_unit`, `quantityunit` |
| `themeTags` | no | pipe-separated list | `[]` | `theme tags`, `themes`, `theme_tags`, `themetags` |
| `occasionTags` | no | pipe-separated list | `[]` | `occasion tags`, `occasions`, `occasion_tags`, `occasiontags` |
| `sentiments` | no (stamp sets only) | pipe-separated list | `[]` | `sentiments` (exact match) |

Ignored silently: any column whose header doesn't match an alias above. No error for extra columns.

Not importable via CSV today (use the app UI instead): `storageLocationId`, `cardFormatTags`, coordinating-product relationships, `quantityMode`.

## Image column

The `image` column accepts an HTTP or HTTPS URL per row. During import,
Morris downloads each image, saves it into the server's uploads
directory, and records the local path (`/uploads/img_<hash>.<ext>`) in
the item's `primary_image_url`.

**Rules:**
- URL must be `http://` or `https://`, **or** a base64 data URI of the
  form `data:image/<type>;base64,<payload>`. File paths on the server
  are not accepted — the importer runs behind a web POST, so
  server-local paths would be meaningless.
- Supported content types: `image/jpeg`, `image/png`, `image/webp`,
  `image/gif`, `image/svg+xml`. Anything else is rejected.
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

- **CSV file size grows.** Base64 expands bytes by ~33%. A batch of 100 items with 1 MB images each produces a ~130 MB CSV. Fine for agent pipelines, not fine for Excel or Google Sheets — those will truncate or choke on cells longer than ~32k characters. Data-URI CSVs are agent-authored, not human-edited.
- **Memory during import.** `papaparse` loads the whole CSV into memory during parse; very large data-URI-heavy CSVs (200 MB+) will push Node's heap. Split into batches if that matters.
- **Per-row failure semantics unchanged.** Malformed data URI, unsupported content type, or oversize payload produce the same `errors[]` entry shape; the item still imports with `primary_image_url = null`.

## `itemType` enum — exact strings

```
stamp_set
coordinating_die
standalone_die
stencil
embossing_folder
ink_pad
cardstock
paper_pad
embellishment
tool_machine
```

If a row has no `itemType`, it becomes `stamp_set`. If it has an `itemType` value that is **not** in the list above, the row is rejected with an error.

## Example rows

```csv
name,item type,brand,product line,sku,quantity,color family,theme tags,sentiments
"Birthday Blooms","stamp_set","Stampin' Up!","Annual Catalog 2024","SU-159678",1,,"floral | birthday","happy birthday | wishing you joy"
"Basic Black",ink_pad,"Stampin' Up!","Classic","SU-147090",1,black,,
"110lb Cardstock, Whisper White",cardstock,"Stampin' Up!",Core,SU-100730,50,white,,
"Nested Rectangles","standalone_die","Spellbinders","Nestabilities","SB-S4-125",1,,,
```

Notes on the example:
- Sentiments on non-stamp-set items are silently dropped.
- Empty cells are fine — the importer only writes fields with a non-empty trimmed value.
- Quantities are parsed as floats (`parseFloat`); garbage values fall back to `1`.

---

## Instructions for a coding agent preparing data for import

You are helping a user convert arbitrary source data (messy spreadsheet, scraped catalog, hand notes, receipt exports, etc.) into a Morris-compatible CSV. Produce one CSV file per batch, encoded UTF-8, comma-delimited, with a header row.

### Do

1. **Emit exactly one row per physical stash item.** If the source groups variants (e.g. 12 ink pad colors under one product line), split into 12 rows with distinct `name` and `colorName` values.
2. **Pick `itemType` from the enum above.** When unsure, default to `stamp_set` if the product is clearly a rubber/clear/photopolymer stamp, `standalone_die` if a metal cutting die with no matching stamp set, otherwise pick the closest match. If the source says "bundle" or "kit" containing multiple types, split into separate rows (one per contained item) rather than inventing a type.
3. **Keep `name` specific and short.** Prefer the product name the manufacturer uses. Strip SKUs and brand prefixes out of `name` (they belong in `sku` and `brand`).
4. **Use the canonical header names from the table.** Using exact canonical names (`itemType`, not `Type`) removes any ambiguity in auto-detection.
5. **Collapse multi-value fields with `|`** — never with commas (commas conflict with CSV).
6. **Preserve the source trace.** If the source has extra context the user may want later (a URL, a line-item description, a price), put it in `notes` rather than dropping it. `notes` is 2000 chars; truncate if longer.
7. **Normalize brand names** (e.g. `SU!` → `Stampin' Up!`, `S4` → `Spellbinders`). Inconsistent brands fragment search.
8. **Validate before submitting.** For each row, confirm:
   - `name` is non-empty and ≤500 chars
   - `itemType` is in the enum exactly (case-sensitive, underscored)
   - No string exceeds its documented max length
   - `quantityOwned` parses as a non-negative number
9. **Report rejects back to the user.** If a source row can't map cleanly, skip it and print a one-line note (row identifier + reason) rather than force-inserting garbage.

### Don't

- **Don't invent new `itemType` values.** The list is a closed enum; new values get rejected.
- **Don't merge multiple physical items into one row.** One row = one item Morris tracks.
- **Don't put commas inside unquoted fields.** If a value contains a comma, wrap the whole field in double quotes and escape embedded quotes as `""`.
- **Don't fill `sentiments` for non-stamp-set items.** It's accepted by the parser but only makes sense for stamp sets and is wasted data elsewhere.
- **Don't generate IDs.** Morris mints its own `itm_…` identifiers on insert.
- **Don't include `storageLocationId`, `cardFormatTags`, or relationships** in the CSV — the importer will ignore them. Locations are attached in the UI after import.

### Round-trip sanity check

The most trusted reference for "what columns does Morris want" is the exporter itself. The user can run:

```bash
curl http://localhost:3000/api/export/items.csv > reference.csv
```

on a seeded instance (or click "Export CSV" on the `/import` page). The header row of `reference.csv` is exactly the canonical set and always auto-maps on re-import. When in doubt, match its shape.

### Recommended workflow

1. Read a sample of the source (~10 rows).
2. Propose a mapping from source columns to canonical Morris columns, and confirm with the user before processing the full set.
3. Produce the CSV.
4. Have the user import a dry-run batch of ~10 rows via `/import`, review the error list in the response, and adjust.
5. Only then run the full file.

Import is idempotent only by absence of ID collision, so **duplicate runs create duplicate items**. If re-running, first clear or archive the previously-imported set.
