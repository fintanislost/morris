"use client";

import { useEffect, useState, useCallback } from "react";
import { ItemList } from "@/features/items/item-list";
import { BatchEditBar } from "@/features/items/batch-edit-bar";
import {
  FilterPanel,
  EMPTY_FILTERS,
  type ActiveFilters,
} from "@/components/ui/filter-panel";

type FilterOptions = {
  itemTypes: string[];
  brands: string[];
  colorFamilies: string[];
  locations: { id: string; name: string }[];
  tags: string[];
};

export default function HomePage() {
  const [options, setOptions] = useState<FilterOptions | null>(null);
  const [filters, setFilters] = useState<ActiveFilters>(EMPTY_FILTERS);

  useEffect(() => {
    fetch("/api/items/filter-options")
      .then((r) => r.json())
      .then(setOptions);
  }, []);

  const [batchMode, setBatchMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [refreshKey, setRefreshKey] = useState(0);

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  function exitBatchMode() {
    setBatchMode(false);
    setSelectedIds(new Set());
    setRefreshKey((k) => k + 1);
  }

  // Build query params from active filters
  const params = new URLSearchParams();
  if (filters.itemType.length)
    params.set("itemType", filters.itemType.join(","));
  if (filters.brand.length) params.set("brand", filters.brand.join(","));
  if (filters.locationId.length)
    params.set("locationId", filters.locationId.join(","));
  if (filters.colorFamily.length)
    params.set("colorFamily", filters.colorFamily.join(","));
  if (filters.tag) params.set("tag", filters.tag);
  if (filters.hasSentiments) params.set("hasSentiments", "true");
  const filterParams = params.toString();

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl tracking-tight text-espresso">
            My Stash
          </h1>
          <p className="mt-1 text-sm text-clay">
            Everything you own, organized and searchable.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/api/export/items.csv"
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule bg-card px-3 py-2 text-xs font-medium text-clay shadow-sm hover:bg-linen transition-colors"
          >
            Export CSV
          </a>
          <a
            href="/api/export/full.json"
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule bg-card px-3 py-2 text-xs font-medium text-clay shadow-sm hover:bg-linen transition-colors"
          >
            Backup JSON
          </a>
          <a
            href="/import"
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule bg-card px-3 py-2 text-xs font-medium text-clay shadow-sm hover:bg-linen transition-colors"
          >
            Import
          </a>
          <button
            type="button"
            onClick={() => setBatchMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium shadow-sm transition-colors cursor-pointer ${
              batchMode
                ? "border-terracotta/30 bg-terracotta/10 text-terracotta"
                : "border-rule bg-card text-clay hover:bg-linen"
            }`}
          >
            {batchMode ? "Cancel Select" : "Select"}
          </button>
          <a
            href="/items/new"
            className="inline-flex items-center gap-2 rounded-lg bg-terracotta px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-terracotta-deep active:scale-[0.98]"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 12h14"/></svg>
            Add Item
          </a>
        </div>
      </div>

      {options && (
        <FilterPanel
          options={options}
          filters={filters}
          onChange={setFilters}
        />
      )}

      <ItemList
        key={refreshKey}
        filterParams={filterParams}
        batchMode={batchMode}
        selectedIds={selectedIds}
        onToggleSelect={toggleSelect}
      />

      {batchMode && (
        <BatchEditBar selectedIds={[...selectedIds]} onDone={exitBatchMode} />
      )}
    </div>
  );
}
