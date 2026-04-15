"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ITEM_TYPE_LABELS, type ItemType } from "@/lib/db/schema";
import type { ColorEntry } from "@/lib/validations/palette";

type MatchingItem = {
  id: string;
  name: string;
  itemType: string;
  brand: string | null;
  colorFamily: string | null;
  colorName: string | null;
};

type PaletteDetail = {
  id: string;
  name: string;
  description: string | null;
  parsedColors: ColorEntry[];
  matchingItems: MatchingItem[];
};

export default function PaletteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [palette, setPalette] = useState<PaletteDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/palettes/${id}`)
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((data) => {
        setPalette(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  async function handleDelete() {
    if (!confirm("Delete this palette?")) return;
    await fetch(`/api/palettes/${id}`, { method: "DELETE" });
    router.push("/palettes");
  }

  if (loading) return <p className="text-clay">Loading...</p>;
  if (!palette) {
    return (
      <div className="text-center py-16">
        <p className="text-clay font-serif text-lg italic">Palette not found.</p>
        <a href="/palettes" className="text-sm text-terracotta hover:underline mt-2 inline-block">
          Back to palettes
        </a>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-10 animate-fade-in">
      <a
        href="/palettes"
        className="inline-flex items-center gap-1.5 text-sm text-clay hover:text-terracotta transition-colors"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m15 18-6-6 6-6" />
        </svg>
        Back to palettes
      </a>

      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 className="font-serif text-3xl tracking-tight text-espresso">
            {palette.name}
          </h1>
          {palette.description && (
            <p className="text-base text-clay mt-1">{palette.description}</p>
          )}
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="ghost" size="sm" onClick={handleDelete} className="text-destructive hover:text-destructive hover:bg-destructive/5">
            Delete
          </Button>
        </div>
      </div>

      {/* Color swatches */}
      <div className="space-y-3">
        <h2 className="font-serif text-xl text-espresso">Colors</h2>
        <div className="flex gap-3 flex-wrap">
          {palette.parsedColors.map((c, i) => (
            <div key={i} className="flex items-center gap-2 rounded-xl border border-rule bg-card px-4 py-3 shadow-card">
              <div
                className="w-8 h-8 rounded-full border border-rule/50"
                style={{ backgroundColor: c.hex ?? "#E5E5E5" }}
              />
              <div>
                <p className="text-sm font-medium text-espresso">
                  {c.name ?? c.family}
                </p>
                {c.name && (
                  <p className="text-[11px] text-clay capitalize">{c.family}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Matching items */}
      <div className="space-y-3">
        <h2 className="font-serif text-xl text-espresso">
          Matching Items
          <span className="text-sm font-normal text-clay ml-2">
            ({palette.matchingItems.length})
          </span>
        </h2>
        <div className="border-t border-rule/50 pt-4">
          {palette.matchingItems.length === 0 ? (
            <p className="text-sm text-stone italic">
              No items in your stash match these colors yet.
            </p>
          ) : (
            <div className="space-y-2">
              {palette.matchingItems.map((item) => (
                <a
                  key={item.id}
                  href={`/items/${item.id}`}
                  className="card-interactive flex items-center gap-3 rounded-xl border border-rule bg-card px-4 py-3 shadow-card"
                >
                  <div className="flex-1 min-w-0">
                    <span className="font-serif text-base text-espresso">
                      {item.name}
                    </span>
                    {item.brand && (
                      <span className="text-sm text-clay ml-2">{item.brand}</span>
                    )}
                  </div>
                  {item.colorName && (
                    <span className="text-xs text-clay">
                      {item.colorName}
                    </span>
                  )}
                  <Badge variant="secondary">
                    {ITEM_TYPE_LABELS[item.itemType as ItemType] ?? item.itemType}
                  </Badge>
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
