"use client";

import { useState, useEffect, useRef } from "react";
import { Badge } from "@/components/ui/badge";

type MatchReason = {
  type: string;
  field: string;
  value: string;
};

type SearchResult = {
  id: string;
  itemType: string;
  itemTypeLabel: string;
  name: string;
  brand: string | null;
  location: string | null;
  matchReasons: MatchReason[];
};

/** Color-code match chips by type */
const MATCH_CHIP_STYLES: Record<string, string> = {
  sentiment: "bg-terracotta/10 text-terracotta font-serif italic",
  name: "bg-sage-soft text-sage",
  brand: "bg-sage-soft text-sage",
  product_line: "bg-sage-soft text-sage",
  notes: "bg-linen text-walnut",
  sku: "bg-linen text-walnut font-mono",
  barcode: "bg-linen text-walnut font-mono",
  location: "bg-amber-soft text-walnut",
  tag: "bg-linen text-walnut",
  color: "bg-blush text-terracotta-deep",
};

export function SearchPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasSentiments, setHasSentiments] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setSearched(false);
      return;
    }

    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams({ q: query });
      if (hasSentiments) params.set("hasSentiments", "true");
      fetch(`/api/search?${params}`)
        .then((r) => r.json())
        .then((data) => {
          setResults(data.results ?? []);
          setSearched(true);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }, 250);

    return () => clearTimeout(debounceRef.current);
  }, [query, hasSentiments]);

  return (
    <div className="space-y-8 max-w-3xl mx-auto">
      {/* ── Header ───────────────────────────────────── */}
      <div className="text-center animate-fade-in">
        <h1 className="font-serif text-3xl tracking-tight text-espresso">
          Search Your Stash
        </h1>
        <p className="mt-2 text-sm text-clay">
          Find items by name, brand, notes, sentiment text, SKU, barcode,
          location, or color.
        </p>
      </div>

      {/* ── Search Input ─────────────────────────────── */}
      <div className="relative animate-fade-in-up" style={{ animationDelay: "80ms" }}>
        <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-stone">
            <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
          </svg>
        </div>
        <label htmlFor="stash-search" className="sr-only">Search your stash</label>
        <input
          id="stash-search"
          type="text"
          placeholder='Try &ldquo;thinking of you&rdquo; or &ldquo;birthday&rdquo;...'
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
          className="input-base w-full h-14 rounded-xl pl-12 pr-4 text-base text-espresso shadow-card focus:shadow-card-hover"
        />
      </div>

      {/* ── Filters ──────────────────────────────────── */}
      <div className="flex gap-2 animate-fade-in" style={{ animationDelay: "120ms" }}>
        <button
          type="button"
          onClick={() => setHasSentiments((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            hasSentiments
              ? "bg-terracotta/10 text-terracotta border border-terracotta/30"
              : "bg-linen text-clay border border-transparent hover:border-rule"
          }`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-70">
            <path d="m3 21 1.9-5.7a8.5 8.5 0 1 1 3.8 3.8z" />
          </svg>
          Has Sentiments
        </button>
      </div>

      {/* ── Loading state ────────────────────────────── */}
      {loading && (
        <div className="flex justify-center py-4">
          <div className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-1.5 h-1.5 rounded-full bg-stone animate-pulse-gentle"
                style={{ animationDelay: `${i * 200}ms` }}
              />
            ))}
          </div>
        </div>
      )}

      {/* ── No results ───────────────────────────────── */}
      {searched && !loading && results.length === 0 && (
        <div className="text-center py-8 animate-fade-in">
          <p className="text-clay">
            No items match{" "}
            <span className="font-serif italic text-walnut">&ldquo;{query}&rdquo;</span>
          </p>
        </div>
      )}

      {/* ── Results ──────────────────────────────────── */}
      {results.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs font-medium uppercase tracking-wider text-stone">
            {results.length} result{results.length !== 1 ? "s" : ""}
          </p>

          {results.map((result, index) => (
            <a
              key={result.id}
              href={`/items/${result.id}`}
              className="card-interactive block rounded-xl border border-rule bg-card p-5 shadow-card animate-fade-in-up"
              style={{ animationDelay: `${index * 60}ms` }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  {/* Name + type */}
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="font-serif text-lg text-espresso leading-snug">
                      {result.name}
                    </h3>
                    <Badge variant="secondary" className="text-[10px]">
                      {result.itemTypeLabel}
                    </Badge>
                  </div>

                  {/* Brand + location */}
                  <div className="flex items-center gap-3 mt-1">
                    {result.brand && (
                      <span className="text-sm text-clay">{result.brand}</span>
                    )}
                    {result.location && (
                      <span className="inline-flex items-center gap-1 text-xs text-clay">
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-50">
                          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" />
                        </svg>
                        {result.location}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* ── Match reasons (the hero detail) ──── */}
              <div className="mt-3 pt-3 border-t border-rule/50 flex gap-2 flex-wrap">
                {result.matchReasons.map((reason, i) => (
                  <span
                    key={i}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs ${
                      MATCH_CHIP_STYLES[reason.type] ?? MATCH_CHIP_STYLES.tag
                    }`}
                  >
                    <span className="opacity-60 text-[10px] uppercase tracking-wider font-sans not-italic">
                      {reason.field}
                    </span>
                    {reason.type === "sentiment" ? (
                      <span>&ldquo;{reason.value}&rdquo;</span>
                    ) : (
                      <span className="font-medium">{reason.value}</span>
                    )}
                  </span>
                ))}
              </div>
            </a>
          ))}
        </div>
      )}

      {/* ── Hint (before searching) ──────────────────── */}
      {!searched && !loading && (
        <div className="text-center py-8 animate-fade-in" style={{ animationDelay: "200ms" }}>
          <div className="inline-flex items-center gap-3 rounded-xl bg-linen/70 px-6 py-4">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-clay">
              <path d="m3 21 1.9-5.7a8.5 8.5 0 1 1 3.8 3.8z" />
            </svg>
            <p className="text-sm text-clay">
              <span className="font-medium text-walnut">Tip:</span> Search for
              sentiment phrases like{" "}
              <span className="font-serif italic text-terracotta">&ldquo;happy birthday&rdquo;</span>
              {" "}to find the right stamp set.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
