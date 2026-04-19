"use client";

import { useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type Step = "upload" | "map" | "result";

type ImportError = { row: number; message: string };

const MORRIS_FIELDS = [
  { value: "", label: "— Skip —" },
  { value: "name", label: "Name" },
  { value: "itemType", label: "Item Type" },
  { value: "brand", label: "Brand" },
  { value: "productLine", label: "Product Line" },
  { value: "sku", label: "SKU" },
  { value: "barcode", label: "Barcode" },
  { value: "notes", label: "Notes" },
  { value: "primaryImageUrl", label: "Image (URL or data URI)" },
  { value: "colorFamily", label: "Color Family" },
  { value: "colorName", label: "Color Name" },
  { value: "quantityOwned", label: "Quantity" },
  { value: "quantityUnit", label: "Unit" },
  { value: "themeTags", label: "Theme Tags" },
  { value: "occasionTags", label: "Occasion Tags" },
  { value: "sentiments", label: "Sentiments" },
];

const KNOWN_ALIASES: Record<string, string> = {
  name: "name", "item name": "name", "product name": "name", title: "name",
  type: "itemType", "item type": "itemType", category: "itemType",
  brand: "brand", manufacturer: "brand",
  "product line": "productLine", collection: "productLine",
  sku: "sku", "item number": "sku",
  barcode: "barcode", upc: "barcode",
  notes: "notes", description: "notes",
  image: "primaryImageUrl", "image url": "primaryImageUrl",
  image_url: "primaryImageUrl", imageurl: "primaryImageUrl",
  color: "colorFamily", "color family": "colorFamily",
  "color name": "colorName",
  quantity: "quantityOwned", qty: "quantityOwned",
  unit: "quantityUnit",
  themes: "themeTags", "theme tags": "themeTags",
  occasions: "occasionTags", "occasion tags": "occasionTags",
  sentiments: "sentiments",
};

export function ImportWizard() {
  const [step, setStep] = useState<Step>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [preview, setPreview] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{
    total: number;
    imported: number;
    errors: ImportError[];
  } | null>(null);

  function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);

    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const lines = text.split("\n").filter((l) => l.trim());
      if (lines.length === 0) return;

      // Parse headers
      const hdrs = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
      setHeaders(hdrs);

      // Preview first 5 data rows
      const dataRows = lines.slice(1, 6).map((l) =>
        l.split(",").map((c) => c.trim().replace(/^"|"$/g, "")),
      );
      setPreview(dataRows);

      // Auto-detect mapping
      const autoMap: Record<string, string> = {};
      for (const h of hdrs) {
        const normalized = h.toLowerCase().trim();
        if (KNOWN_ALIASES[normalized]) {
          autoMap[h] = KNOWN_ALIASES[normalized];
        }
      }
      setMapping(autoMap);
      setStep("map");
    };
    reader.readAsText(f);
  }

  async function handleImport() {
    if (!file) return;
    setImporting(true);

    const fd = new FormData();
    fd.append("file", file);
    fd.append("mapping", JSON.stringify(mapping));

    const res = await fetch("/api/import/csv", {
      method: "POST",
      body: fd,
    });
    const data = await res.json();
    setResult(data);
    setStep("result");
    setImporting(false);
  }

  const mappedCount = Object.values(mapping).filter(Boolean).length;
  const hasNameMapped = Object.values(mapping).includes("name");

  return (
    <div className="max-w-3xl space-y-8 animate-fade-in">
      {/* ── Upload step ──────────────────────────────── */}
      {step === "upload" && (
        <div className="space-y-6">
          <div>
            <h2 className="font-serif text-xl text-espresso">Upload CSV</h2>
            <p className="text-sm text-clay mt-1">
              Select a CSV file with your stash items. You&rsquo;ll map the columns
              in the next step.
            </p>
          </div>

          <label className="flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-rule bg-linen/50 px-8 py-12 cursor-pointer hover:border-terracotta/40 hover:bg-linen transition-colors">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-stone">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" x2="12" y1="3" y2="15" />
            </svg>
            <span className="text-sm font-medium text-walnut">
              Choose CSV file
            </span>
            <span className="text-xs text-stone">
              Comma-separated values with a header row
            </span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={handleFileSelect}
            />
          </label>
        </div>
      )}

      {/* ── Map step ─────────────────────────────────── */}
      {step === "map" && (
        <div className="space-y-6">
          <div>
            <h2 className="font-serif text-xl text-espresso">Map Columns</h2>
            <p className="text-sm text-clay mt-1">
              Tell Morris which columns match which fields. We auto-detected{" "}
              <span className="font-medium text-walnut">{mappedCount}</span> columns.
            </p>
          </div>

          {/* Mapping table */}
          <div className="rounded-xl border border-rule bg-card shadow-card overflow-hidden">
            <div className="grid grid-cols-3 gap-4 px-4 py-2 bg-linen text-[11px] font-semibold uppercase tracking-wider text-stone">
              <span>CSV Column</span>
              <span>Morris Field</span>
              <span>Sample</span>
            </div>
            {headers.map((h, i) => (
              <div
                key={h}
                className="grid grid-cols-3 gap-4 px-4 py-2.5 border-t border-rule/50 items-center"
              >
                <span className="text-sm font-medium text-espresso truncate">
                  {h}
                </span>
                <select
                  value={mapping[h] ?? ""}
                  onChange={(e) =>
                    setMapping((m) => ({ ...m, [h]: e.target.value }))
                  }
                  className="input-base h-8 rounded-md bg-warm-white px-2 text-xs text-espresso"
                >
                  {MORRIS_FIELDS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <span className="text-xs text-clay truncate">
                  {preview[0]?.[i] ?? "—"}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <p className="text-sm text-clay">
              {preview.length > 0 && (
                <>
                  Preview: {preview.length} of {file?.name ?? "file"} rows
                </>
              )}
            </p>
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setStep("upload");
                  setFile(null);
                  setHeaders([]);
                  setPreview([]);
                  setMapping({});
                }}
              >
                Back
              </Button>
              <Button
                onClick={handleImport}
                disabled={importing || !hasNameMapped}
              >
                {importing
                  ? "Importing..."
                  : `Import ${preview.length > 0 ? "" : ""}Items`}
              </Button>
            </div>
          </div>

          {!hasNameMapped && (
            <p className="text-sm text-terracotta">
              Map at least the &ldquo;Name&rdquo; column to continue.
            </p>
          )}
        </div>
      )}

      {/* ── Result step ──────────────────────────────── */}
      {step === "result" && result && (
        <div className="space-y-6">
          <div>
            <h2 className="font-serif text-xl text-espresso">Import Complete</h2>
          </div>

          <div className="flex gap-4">
            <div className="rounded-xl border border-rule bg-card p-4 shadow-card flex-1 text-center">
              <p className="text-2xl font-bold text-sage">{result.imported}</p>
              <p className="text-xs text-stone uppercase tracking-wider mt-1">
                Imported
              </p>
            </div>
            {result.errors.length > 0 && (
              <div className="rounded-xl border border-rule bg-card p-4 shadow-card flex-1 text-center">
                <p className="text-2xl font-bold text-terracotta">
                  {result.errors.length}
                </p>
                <p className="text-xs text-stone uppercase tracking-wider mt-1">
                  Errors
                </p>
              </div>
            )}
            <div className="rounded-xl border border-rule bg-card p-4 shadow-card flex-1 text-center">
              <p className="text-2xl font-bold text-espresso">{result.total}</p>
              <p className="text-xs text-stone uppercase tracking-wider mt-1">
                Total Rows
              </p>
            </div>
          </div>

          {result.errors.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-walnut">Errors</h3>
              <div className="rounded-xl border border-rule bg-card shadow-card max-h-64 overflow-y-auto">
                {result.errors.map((e, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-3 px-4 py-2.5 border-b border-rule/50 last:border-0"
                  >
                    <Badge variant="blush" className="shrink-0">
                      Row {e.row}
                    </Badge>
                    <span className="text-sm text-clay">{e.message}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-3">
            <a href="/">
              <Button>View Stash</Button>
            </a>
            <Button
              variant="outline"
              onClick={() => {
                setStep("upload");
                setFile(null);
                setHeaders([]);
                setPreview([]);
                setMapping({});
                setResult(null);
              }}
            >
              Import More
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
