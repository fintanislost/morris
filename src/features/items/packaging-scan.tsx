"use client";

import { useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { extractPackagingFields } from "@/lib/ocr/packaging-extractor";

export type PackagingResult = {
  name: string;
  brand: string;
  sku: string;
  barcode: string;
};

export function PackagingScanModal({
  onApply,
  onClose,
}: {
  onApply: (fields: PackagingResult) => void;
  onClose: () => void;
}) {
  const [fields, setFields] = useState<PackagingResult>({
    name: "",
    brand: "",
    sku: "",
    barcode: "",
  });
  const [processing, setProcessing] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    setError(null);

    const fd = new FormData();
    fd.append("file", file);

    try {
      const res = await fetch("/api/ocr", { method: "POST", body: fd });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "OCR failed");
        setProcessing(false);
        return;
      }

      // Fetch known brands for matching
      let knownBrands: string[] = [];
      try {
        const brandsRes = await fetch("/api/items/filter-options");
        const brandsData = await brandsRes.json();
        knownBrands = brandsData.brands ?? [];
      } catch {}

      const extracted = extractPackagingFields(data.lines ?? [], knownBrands);
      setFields({
        name: extracted.name ?? "",
        brand: extracted.brand ?? "",
        sku: extracted.sku ?? "",
        barcode: extracted.barcode ?? "",
      });
      setScanned(true);
    } catch {
      setError("OCR processing failed");
    }
    setProcessing(false);
    e.target.value = "";
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/40 backdrop-blur-sm">
      <div className="bg-card rounded-2xl shadow-elevated border border-rule w-full max-w-md mx-4 animate-fade-in-up">
        {/* Header */}
        <div className="px-6 py-4 border-b border-rule flex items-center justify-between">
          <h2 className="font-serif text-xl text-espresso">Scan Packaging</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-stone hover:text-espresso cursor-pointer"
            aria-label="Close"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6 6 18" /><path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-4 space-y-4">
          {!scanned && !processing && (
            <div className="space-y-3">
              <p className="text-sm text-clay">
                Take a photo of the product packaging to auto-fill the form.
              </p>
              <label className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-rule bg-linen/50 px-6 py-6 cursor-pointer hover:border-terracotta/40 transition-colors">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-stone">
                  <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                  <circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                </svg>
                <span className="text-sm font-medium text-walnut">
                  Choose photo of packaging
                </span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={handleFileSelect}
                />
              </label>
            </div>
          )}

          {processing && (
            <div className="text-center py-6 space-y-3">
              <div className="flex justify-center gap-1">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="w-2 h-2 rounded-full bg-terracotta animate-pulse-gentle"
                    style={{ animationDelay: `${i * 200}ms` }}
                  />
                ))}
              </div>
              <p className="text-sm text-clay">Reading packaging...</p>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          {scanned && (
            <div className="space-y-3">
              <p className="text-xs text-stone uppercase tracking-wider font-medium">
                Extracted fields — edit as needed:
              </p>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="pkg-name" className="text-xs">Product Name</Label>
                  <Input
                    id="pkg-name"
                    value={fields.name}
                    onChange={(e) => setFields({ ...fields, name: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="pkg-brand" className="text-xs">Brand</Label>
                  <Input
                    id="pkg-brand"
                    value={fields.brand}
                    onChange={(e) => setFields({ ...fields, brand: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="pkg-sku" className="text-xs">SKU</Label>
                    <Input
                      id="pkg-sku"
                      value={fields.sku}
                      onChange={(e) => setFields({ ...fields, sku: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pkg-barcode" className="text-xs">Barcode</Label>
                    <Input
                      id="pkg-barcode"
                      value={fields.barcode}
                      onChange={(e) => setFields({ ...fields, barcode: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <label className="inline-flex items-center gap-1.5 text-xs text-clay hover:text-terracotta cursor-pointer">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" /><line x1="12" x2="12" y1="3" y2="15" />
                </svg>
                Scan another image
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={handleFileSelect}
                />
              </label>
            </div>
          )}
        </div>

        {/* Footer */}
        {scanned && (
          <div className="px-6 py-4 border-t border-rule flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" onClick={() => onApply(fields)}>
              Apply to Form
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
