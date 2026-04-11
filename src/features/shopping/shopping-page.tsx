"use client";

import { useState, useEffect, useRef } from "react";
import { Badge } from "@/components/ui/badge";

type CheckResult = {
  id: string;
  name: string;
  itemType: string;
  itemTypeLabel: string;
  brand: string | null;
  sku: string | null;
  barcode: string | null;
  thumbnailUrl: string | null;
  location: string | null;
  quantityOwned: number;
  quantityUnit: string;
  quantityAvailable: number;
  matchType: "exact_barcode" | "exact_sku" | "likely";
};

type ShopListItem = {
  id: string;
  label: string;
  desiredQuantity: number | null;
  quantityUnit: string | null;
  isPurchased: boolean;
  reason: string | null;
};

type CheckResponse = {
  exactMatches: CheckResult[];
  likelyMatches: CheckResult[];
  shoppingList: ShopListItem[];
};

const MATCH_LABELS: Record<string, string> = {
  exact_barcode: "Exact barcode match",
  exact_sku: "Exact SKU match",
  likely: "Possible match",
};

export function ShoppingPage() {
  const [query, setQuery] = useState("");
  const [data, setData] = useState<CheckResponse | null>(null);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Load shopping list on mount (no query needed)
  useEffect(() => {
    fetch("/api/shopping/check?q=_init_")
      .then((r) => r.json())
      .then((d) => {
        // Just grab the shopping list
        setData((prev) => ({
          exactMatches: prev?.exactMatches ?? [],
          likelyMatches: prev?.likelyMatches ?? [],
          shoppingList: d.shoppingList ?? [],
        }));
      });
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      setData((prev) =>
        prev ? { ...prev, exactMatches: [], likelyMatches: [] } : null,
      );
      setSearched(false);
      return;
    }

    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams();
      // Check if input looks like a barcode (all digits, 8+ chars)
      if (/^\d{8,}$/.test(query.trim())) {
        params.set("barcode", query.trim());
      }
      params.set("q", query.trim());

      fetch(`/api/shopping/check?${params}`)
        .then((r) => r.json())
        .then((d) => {
          setData(d);
          setSearched(true);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }, 250);

    return () => clearTimeout(debounceRef.current);
  }, [query]);

  const hasExact = (data?.exactMatches.length ?? 0) > 0;
  const hasLikely = (data?.likelyMatches.length ?? 0) > 0;
  const hasResults = hasExact || hasLikely;
  const shopList = data?.shoppingList ?? [];

  return (
    <div className="space-y-8 max-w-2xl mx-auto">
      {/* ── Header ───────────────────────────────────── */}
      <div className="text-center animate-fade-in">
        <h1 className="font-serif text-3xl tracking-tight text-espresso">
          Shopping Mode
        </h1>
        <p className="mt-2 text-sm text-clay">
          Check if you already own something before buying.
        </p>
      </div>

      {/* ── Search Input ─────────────────────────────── */}
      <div className="relative animate-fade-in-up" style={{ animationDelay: "80ms" }}>
        <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-stone">
            <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
          </svg>
        </div>
        <label htmlFor="shopping-search" className="sr-only">Search for item to check</label>
        <input
          id="shopping-search"
          type="text"
          placeholder="Name, barcode, or SKU..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
          className="input-base w-full h-16 rounded-2xl pl-14 pr-4 text-lg text-espresso shadow-card focus:shadow-card-hover"
        />
      </div>

      {/* ── Loading ──────────────────────────────────── */}
      {loading && (
        <div className="flex justify-center py-4">
          <div className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-2 h-2 rounded-full bg-stone animate-pulse-gentle"
                style={{ animationDelay: `${i * 200}ms` }}
              />
            ))}
          </div>
        </div>
      )}

      {/* ── Exact matches ────────────────────────────── */}
      {hasExact && (
        <div className="space-y-3 animate-fade-in-up">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-sage" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-sage">
              Already Owned
            </h2>
          </div>
          {data!.exactMatches.map((r, i) => (
            <ResultCard key={r.id} result={r} index={i} />
          ))}
        </div>
      )}

      {/* ── Likely matches ───────────────────────────── */}
      {hasLikely && (
        <div className="space-y-3 animate-fade-in-up" style={{ animationDelay: "60ms" }}>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-terracotta" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-terracotta">
              Possibly Owned
            </h2>
          </div>
          {data!.likelyMatches.map((r, i) => (
            <ResultCard key={r.id} result={r} index={i} />
          ))}
        </div>
      )}

      {/* ── No matches ───────────────────────────────── */}
      {searched && !loading && !hasResults && (
        <div className="text-center py-8 animate-fade-in">
          <div className="inline-flex items-center gap-2 rounded-xl bg-sage-soft px-5 py-3">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-sage">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            <p className="text-sm font-medium text-sage">
              Not in your stash — safe to buy!
            </p>
          </div>
        </div>
      )}

      {/* ── Shopping list ────────────────────────────── */}
      {shopList.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-rule">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-clay">
            Shopping List
          </h2>
          {shopList.map((sl) => (
            <div
              key={sl.id}
              className="flex items-center gap-3 rounded-xl bg-linen/70 px-4 py-3"
            >
              <div className="flex-1 min-w-0">
                <span className="text-sm font-medium text-espresso">
                  {sl.label}
                </span>
                {sl.desiredQuantity && (
                  <span className="text-xs text-clay ml-2">
                    {sl.desiredQuantity} {sl.quantityUnit}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Hint ─────────────────────────────────────── */}
      {!searched && !loading && (
        <div className="text-center py-6 animate-fade-in" style={{ animationDelay: "200ms" }}>
          <p className="text-sm text-clay">
            Type a product name, scan a barcode, or enter a SKU to check your stash.
          </p>
        </div>
      )}
    </div>
  );
}

function ResultCard({
  result,
  index,
}: {
  result: CheckResult;
  index: number;
}) {
  return (
    <a
      href={`/items/${result.id}`}
      className="card-interactive flex items-start gap-4 rounded-xl border border-rule bg-card p-4 shadow-card animate-fade-in-up"
      style={{ animationDelay: `${index * 50}ms` }}
    >
      {/* Thumbnail */}
      {result.thumbnailUrl && (
        <div className="w-14 h-14 rounded-lg overflow-hidden shrink-0">
          <img
            src={result.thumbnailUrl}
            alt=""
            className="w-full h-full object-cover"
          />
        </div>
      )}

      <div className="flex-1 min-w-0">
        {/* Name + type */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-serif text-base text-espresso leading-snug">
            {result.name}
          </span>
          <Badge variant="secondary" className="text-[10px]">
            {result.itemTypeLabel}
          </Badge>
        </div>

        {/* Brand */}
        {result.brand && (
          <p className="text-sm text-clay mt-0.5">{result.brand}</p>
        )}

        {/* Location — prominent for in-store use */}
        {result.location && (
          <div className="flex items-center gap-1 mt-1.5">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-terracotta opacity-70">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" />
            </svg>
            <span className="text-sm font-medium text-walnut">
              {result.location}
            </span>
          </div>
        )}

        {/* Quantity */}
        <div className="flex items-center gap-3 mt-2 text-xs">
          <span className="text-clay">
            Own: <span className="font-medium text-espresso">{result.quantityOwned} {result.quantityUnit}</span>
          </span>
          <span className="text-clay">
            Avail: <span className="font-medium text-sage">{result.quantityAvailable}</span>
          </span>
        </div>

        {/* Match type */}
        <p className="text-[11px] text-stone mt-1.5">
          {MATCH_LABELS[result.matchType]}
        </p>
      </div>
    </a>
  );
}
