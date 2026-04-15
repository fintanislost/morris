"use client";

import { useEffect, useState } from "react";
import type { ColorEntry } from "@/lib/validations/palette";

type PaletteSummary = {
  id: string;
  name: string;
  description: string | null;
  parsedColors: ColorEntry[];
  matchingItemCount: number;
};

export function PaletteList() {
  const [palettes, setPalettes] = useState<PaletteSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/palettes")
      .then((r) => r.json())
      .then((data) => {
        setPalettes(data.palettes ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-28 rounded-xl bg-linen animate-pulse-gentle" />
        ))}
      </div>
    );
  }

  if (palettes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
        <div className="w-20 h-20 rounded-2xl bg-linen flex items-center justify-center mb-6">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-stone">
            <circle cx="13.5" cy="6.5" r="2.5" /><circle cx="6.5" cy="13.5" r="2.5" /><circle cx="17.5" cy="17.5" r="2.5" />
          </svg>
        </div>
        <h2 className="font-serif text-xl text-espresso mb-2">No palettes yet</h2>
        <p className="text-sm text-clay mb-6 text-center max-w-xs">
          Create a color palette to plan coordinated cards and find matching supplies.
        </p>
        <a
          href="/palettes/new"
          className="inline-flex items-center gap-2 rounded-lg bg-terracotta px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-terracotta-deep"
        >
          Create your first palette
        </a>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {palettes.map((palette, index) => (
        <a
          key={palette.id}
          href={`/palettes/${palette.id}`}
          className="card-interactive group flex flex-col rounded-xl border border-rule bg-card p-5 shadow-card animate-fade-in-up"
          style={{ animationDelay: `${index * 50}ms` }}
        >
          {/* Color swatches */}
          <div className="flex gap-1 mb-3">
            {palette.parsedColors.slice(0, 8).map((c, i) => (
              <div
                key={i}
                className="w-6 h-6 rounded-full border border-rule/50"
                style={{ backgroundColor: c.hex ?? "#E5E5E5" }}
                title={c.name ?? c.family}
              />
            ))}
            {palette.parsedColors.length > 8 && (
              <span className="text-xs text-stone self-center ml-1">
                +{palette.parsedColors.length - 8}
              </span>
            )}
          </div>

          <h3 className="font-serif text-lg leading-snug text-espresso group-hover:text-terracotta transition-colors">
            {palette.name}
          </h3>
          {palette.description && (
            <p className="text-sm text-clay mt-0.5 line-clamp-2">
              {palette.description}
            </p>
          )}

          <div className="flex-1" />
          <div className="mt-3 pt-3 border-t border-rule/60 text-xs text-clay">
            {palette.parsedColors.length} color{palette.parsedColors.length !== 1 ? "s" : ""}
            {palette.matchingItemCount > 0 && (
              <span className="ml-2 text-sage">
                {palette.matchingItemCount} matching item{palette.matchingItemCount !== 1 ? "s" : ""}
              </span>
            )}
          </div>
        </a>
      ))}
    </div>
  );
}
