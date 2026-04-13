"use client";

import { useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";

type OcrLine = { text: string; confidence: number; selected: boolean };

export function SentimentOcrModal({
  itemId,
  onComplete,
  onClose,
}: {
  itemId: string;
  onComplete: () => void;
  onClose: () => void;
}) {
  const [lines, setLines] = useState<OcrLine[]>([]);
  const [processing, setProcessing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    setError(null);
    setLines([]);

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

      setLines(
        (data.lines ?? []).map((l: { text: string; confidence: number }) => ({
          ...l,
          selected: true,
        })),
      );
    } catch {
      setError("OCR processing failed");
    }
    setProcessing(false);
    e.target.value = "";
  }

  function toggleLine(index: number) {
    setLines((prev) =>
      prev.map((l, i) => (i === index ? { ...l, selected: !l.selected } : l)),
    );
  }

  function editLine(index: number, text: string) {
    setLines((prev) =>
      prev.map((l, i) => (i === index ? { ...l, text } : l)),
    );
  }

  async function handleAddSelected() {
    const selected = lines.filter((l) => l.selected && l.text.trim());
    if (selected.length === 0) return;

    setAdding(true);
    for (const line of selected) {
      await fetch(`/api/items/${itemId}/sentiments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: line.text }),
      });
    }
    setAdding(false);
    onComplete();
  }

  const selectedCount = lines.filter((l) => l.selected).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/40 backdrop-blur-sm">
      <div className="bg-card rounded-2xl shadow-elevated border border-rule w-full max-w-lg mx-4 max-h-[80vh] flex flex-col animate-fade-in-up">
        {/* Header */}
        <div className="px-6 py-4 border-b border-rule flex items-center justify-between">
          <h2 className="font-serif text-xl text-espresso">Scan Sentiments</h2>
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
        <div className="px-6 py-4 flex-1 overflow-y-auto space-y-4">
          {lines.length === 0 && !processing && (
            <div className="space-y-3">
              <p className="text-sm text-clay">
                Upload a photo of your stamp set to extract sentiment phrases automatically.
              </p>
              <label className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-rule bg-linen/50 px-6 py-8 cursor-pointer hover:border-terracotta/40 transition-colors">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-stone">
                  <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                  <circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                </svg>
                <span className="text-sm font-medium text-walnut">
                  Choose photo of stamp set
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
            <div className="text-center py-8 space-y-3">
              <div className="flex justify-center gap-1">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="w-2 h-2 rounded-full bg-terracotta animate-pulse-gentle"
                    style={{ animationDelay: `${i * 200}ms` }}
                  />
                ))}
              </div>
              <p className="text-sm text-clay">Reading text from image...</p>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          {lines.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-stone uppercase tracking-wider font-medium">
                Extracted {lines.length} line{lines.length !== 1 ? "s" : ""} — select which to add:
              </p>
              {lines.map((line, i) => (
                <div
                  key={i}
                  className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
                    line.selected
                      ? "border-terracotta/30 bg-terracotta/5"
                      : "border-rule bg-card"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={line.selected}
                    onChange={() => toggleLine(i)}
                    className="rounded border-rule text-terracotta focus:ring-terracotta shrink-0"
                  />
                  <input
                    type="text"
                    value={line.text}
                    onChange={(e) => editLine(i, e.target.value)}
                    className="flex-1 bg-transparent text-sm font-serif italic text-espresso outline-none"
                  />
                  <span className="text-[10px] text-stone shrink-0">
                    {line.confidence}%
                  </span>
                </div>
              ))}

              {/* Upload another */}
              <label className="inline-flex items-center gap-1.5 text-xs text-clay hover:text-terracotta cursor-pointer mt-2">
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
        {lines.length > 0 && (
          <div className="px-6 py-4 border-t border-rule flex items-center justify-between">
            <span className="text-xs text-clay">
              {selectedCount} of {lines.length} selected
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleAddSelected}
                disabled={adding || selectedCount === 0}
              >
                {adding ? "Adding..." : `Add ${selectedCount} Sentiment${selectedCount !== 1 ? "s" : ""}`}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
