"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ITEM_TYPE_LABELS, type ItemType } from "@/lib/db/schema";

type ItemSummary = {
  id: string;
  itemType: string;
  name: string;
  brand: string | null;
  colorFamily: string | null;
  colorName: string | null;
  quantityOwned: number;
  quantityUnit: string;
  primaryImageUrl: string | null;
  location: { id: string; name: string } | null;
  sentiments: { id: string; textOriginal: string }[];
  relatedItems: {
    id: string;
    relationshipType: string;
    item: { id: string; name: string };
  }[];
};

/** Map item types to badge color variants */
const TYPE_BADGE_VARIANT: Record<string, "default" | "sage" | "blush" | "amber"> = {
  stamp_set: "default",
  coordinating_die: "sage",
  standalone_die: "sage",
  stencil: "sage",
  embossing_folder: "sage",
  ink_pad: "blush",
  cardstock: "amber",
  paper_pad: "amber",
  embellishment: "blush",
  tool_machine: "secondary" as any,
};

export function ItemList({
  filterParams,
  batchMode,
  selectedIds,
  onToggleSelect,
}: {
  filterParams?: string;
  batchMode?: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
}) {
  const [items, setItems] = useState<ItemSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const url = filterParams ? `/api/items?${filterParams}` : "/api/items";
    fetch(url)
      .then((r) => r.json())
      .then((data) => {
        setItems(data.items ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [filterParams]);

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-36 rounded-xl bg-linen animate-pulse-gentle"
            style={{ animationDelay: `${i * 150}ms` }}
          />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
        {/* Decorative stamp icon */}
        <div className="w-20 h-20 rounded-2xl bg-linen flex items-center justify-center mb-6">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-stone">
            <path d="M5 21h14" /><path d="M3 7v1a3 3 0 0 0 6 0V7" /><path d="M6 7V3h12v4" /><path d="M15 7v1a3 3 0 0 0 6 0V7" /><rect x="3" y="11" width="18" height="6" rx="1" />
          </svg>
        </div>
        <h2 className="font-serif text-xl text-espresso mb-2">
          Your stash is empty
        </h2>
        <p className="text-sm text-clay mb-6 text-center max-w-xs">
          Add your first stamp set, die, or ink pad to start building your searchable craft stash.
        </p>
        <a
          href="/items/new"
          className="inline-flex items-center gap-2 rounded-lg bg-terracotta px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-terracotta-deep"
        >
          Add your first item
        </a>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item, index) => {
        const isSelected = batchMode && selectedIds?.has(item.id);
        const Wrapper = batchMode ? "div" : "a";
        const wrapperProps = batchMode
          ? {
              onClick: () => onToggleSelect?.(item.id),
              className: `card-interactive group flex flex-col rounded-xl border bg-card p-5 shadow-card animate-fade-in-up cursor-pointer ${
                isSelected ? "border-terracotta ring-2 ring-terracotta/20" : "border-rule"
              }`,
            }
          : {
              href: `/items/${item.id}`,
              className:
                "card-interactive group flex flex-col rounded-xl border border-rule bg-card p-5 shadow-card animate-fade-in-up",
            };

        return (
        <Wrapper
          key={item.id}
          {...(wrapperProps as any)}
          style={{ animationDelay: `${index * 50}ms` }}
        >
          {/* Batch checkbox */}
          {batchMode && (
            <div className="flex justify-end -mt-1 -mr-1 mb-1">
              <input
                type="checkbox"
                checked={isSelected ?? false}
                readOnly
                className="rounded border-rule text-terracotta focus:ring-terracotta w-4 h-4"
              />
            </div>
          )}

          {/* Thumbnail */}
          {item.primaryImageUrl && (
            <div className="rounded-lg overflow-hidden -mx-5 -mt-5 mb-3">
              <img
                src={item.primaryImageUrl}
                alt={item.name}
                className="w-full h-28 object-cover"
              />
            </div>
          )}

          {/* Top row: type badge */}
          <div className="flex items-center justify-between gap-2 mb-3">
            <Badge variant={TYPE_BADGE_VARIANT[item.itemType] ?? "secondary"}>
              {ITEM_TYPE_LABELS[item.itemType as ItemType] ?? item.itemType}
            </Badge>
            {item.colorFamily && (
              <span className="text-[11px] text-clay capitalize">
                {item.colorName ?? item.colorFamily}
              </span>
            )}
          </div>

          {/* Name */}
          <h3 className="font-serif text-lg leading-snug text-espresso group-hover:text-terracotta transition-colors">
            {item.name}
          </h3>

          {/* Brand */}
          {item.brand && (
            <p className="text-sm text-clay mt-0.5">{item.brand}</p>
          )}

          {/* Spacer */}
          <div className="flex-1" />

          {/* Footer: location + counts */}
          <div className="flex items-center gap-3 mt-4 pt-3 border-t border-rule/60">
            {item.location && (
              <span className="inline-flex items-center gap-1 text-xs text-clay">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-60">
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" />
                </svg>
                {item.location.name}
              </span>
            )}
            {item.sentiments.length > 0 && (
              <span className="inline-flex items-center gap-1 text-xs text-terracotta/70">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-60">
                  <path d="m3 21 1.9-5.7a8.5 8.5 0 1 1 3.8 3.8z" />
                </svg>
                {item.sentiments.length}
              </span>
            )}
            {item.relatedItems.length > 0 && (
              <span className="inline-flex items-center gap-1 text-xs text-sage">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-60">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
                {item.relatedItems.length}
              </span>
            )}
          </div>
        </Wrapper>
        );
      })}
    </div>
  );
}
