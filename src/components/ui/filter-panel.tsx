"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ITEM_TYPE_LABELS, type ItemType } from "@/lib/db/schema";

type FilterOptions = {
  itemTypes: string[];
  brands: string[];
  colorFamilies: string[];
  locations: { id: string; name: string }[];
  tags: string[];
};

export type ActiveFilters = {
  itemType: string[];
  brand: string[];
  locationId: string[];
  colorFamily: string[];
  tag: string;
  hasSentiments: boolean;
};

const EMPTY_FILTERS: ActiveFilters = {
  itemType: [],
  brand: [],
  locationId: [],
  colorFamily: [],
  tag: "",
  hasSentiments: false,
};

export function FilterPanel({
  options,
  filters,
  onChange,
}: {
  options: FilterOptions;
  filters: ActiveFilters;
  onChange: (filters: ActiveFilters) => void;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);

  function toggle(field: keyof ActiveFilters, value: string) {
    const current = filters[field];
    if (Array.isArray(current)) {
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      onChange({ ...filters, [field]: next });
    }
  }

  const activeCount =
    filters.itemType.length +
    filters.brand.length +
    filters.locationId.length +
    filters.colorFamily.length +
    (filters.tag ? 1 : 0) +
    (filters.hasSentiments ? 1 : 0);

  return (
    <div className="space-y-3">
      {/* Active filters bar */}
      {activeCount > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-stone uppercase tracking-wider">Filters:</span>
          {filters.itemType.map((v) => (
            <FilterChip
              key={`t-${v}`}
              label={ITEM_TYPE_LABELS[v as ItemType] ?? v}
              onRemove={() => toggle("itemType", v)}
            />
          ))}
          {filters.brand.map((v) => (
            <FilterChip key={`b-${v}`} label={v} onRemove={() => toggle("brand", v)} />
          ))}
          {filters.locationId.map((v) => {
            const loc = options.locations.find((l) => l.id === v);
            return (
              <FilterChip
                key={`l-${v}`}
                label={loc?.name ?? v}
                onRemove={() => toggle("locationId", v)}
              />
            );
          })}
          {filters.colorFamily.map((v) => (
            <FilterChip key={`c-${v}`} label={v} onRemove={() => toggle("colorFamily", v)} />
          ))}
          {filters.tag && (
            <FilterChip
              label={`tag: ${filters.tag}`}
              onRemove={() => onChange({ ...filters, tag: "" })}
            />
          )}
          {filters.hasSentiments && (
            <FilterChip
              label="Has sentiments"
              onRemove={() => onChange({ ...filters, hasSentiments: false })}
            />
          )}
          <button
            type="button"
            onClick={() => onChange(EMPTY_FILTERS)}
            className="text-xs text-terracotta hover:underline cursor-pointer"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Filter sections */}
      <div className="flex gap-2 flex-wrap">
        {options.itemTypes.length > 0 && (
          <FilterSection
            label="Type"
            expanded={expanded === "type"}
            onToggle={() => setExpanded(expanded === "type" ? null : "type")}
            values={options.itemTypes.map((v) => ({
              value: v,
              label: ITEM_TYPE_LABELS[v as ItemType] ?? v,
            }))}
            selected={filters.itemType}
            onSelect={(v) => toggle("itemType", v)}
          />
        )}
        {options.brands.length > 0 && (
          <FilterSection
            label="Brand"
            expanded={expanded === "brand"}
            onToggle={() => setExpanded(expanded === "brand" ? null : "brand")}
            values={options.brands.map((v) => ({ value: v, label: v }))}
            selected={filters.brand}
            onSelect={(v) => toggle("brand", v)}
          />
        )}
        {options.locations.length > 0 && (
          <FilterSection
            label="Location"
            expanded={expanded === "location"}
            onToggle={() => setExpanded(expanded === "location" ? null : "location")}
            values={options.locations.map((l) => ({ value: l.id, label: l.name }))}
            selected={filters.locationId}
            onSelect={(v) => toggle("locationId", v)}
          />
        )}
        {options.colorFamilies.length > 0 && (
          <FilterSection
            label="Color"
            expanded={expanded === "color"}
            onToggle={() => setExpanded(expanded === "color" ? null : "color")}
            values={options.colorFamilies.map((v) => ({ value: v, label: v }))}
            selected={filters.colorFamily}
            onSelect={(v) => toggle("colorFamily", v)}
          />
        )}

        {/* Has sentiments toggle */}
        <button
          type="button"
          onClick={() =>
            onChange({ ...filters, hasSentiments: !filters.hasSentiments })
          }
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            filters.hasSentiments
              ? "bg-terracotta/10 text-terracotta border border-terracotta/30"
              : "bg-linen text-clay border border-transparent hover:border-rule"
          }`}
        >
          Has Sentiments
        </button>
      </div>
    </div>
  );
}

export { EMPTY_FILTERS };

function FilterSection({
  label,
  expanded,
  onToggle,
  values,
  selected,
  onSelect,
}: {
  label: string;
  expanded: boolean;
  onToggle: () => void;
  values: { value: string; label: string }[];
  selected: string[];
  onSelect: (value: string) => void;
}) {
  const count = selected.length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
          count > 0
            ? "bg-terracotta/10 text-terracotta border border-terracotta/30"
            : "bg-linen text-clay border border-transparent hover:border-rule"
        }`}
      >
        {label}
        {count > 0 && (
          <span className="bg-terracotta text-white text-[10px] rounded-full w-4 h-4 flex items-center justify-center">
            {count}
          </span>
        )}
        <svg
          width="10"
          height="10"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          className={`transition-transform ${expanded ? "rotate-180" : ""}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {expanded && (
        <div className="absolute top-full left-0 mt-1 z-40 w-56 max-h-64 overflow-y-auto rounded-xl border border-rule bg-card shadow-elevated p-2 animate-slide-down">
          {values.map((v) => (
            <label
              key={v.value}
              className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-linen cursor-pointer text-sm"
            >
              <input
                type="checkbox"
                checked={selected.includes(v.value)}
                onChange={() => onSelect(v.value)}
                className="rounded border-rule text-terracotta focus:ring-terracotta"
              />
              <span className="text-espresso truncate">{v.label}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function FilterChip({
  label,
  onRemove,
}: {
  label: string;
  onRemove: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-terracotta/10 text-terracotta px-2 py-0.5 text-xs font-medium">
      {label}
      <button
        type="button"
        onClick={onRemove}
        className="hover:text-terracotta-deep cursor-pointer"
        aria-label={`Remove filter ${label}`}
      >
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
          <path d="M18 6 6 18" /><path d="m6 6 12 12" />
        </svg>
      </button>
    </span>
  );
}
