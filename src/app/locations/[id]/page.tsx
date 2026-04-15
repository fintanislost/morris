"use client";

import { use, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ITEM_TYPE_LABELS, type ItemType } from "@/lib/db/schema";

type ItemSummary = {
  id: string;
  itemType: string;
  name: string;
  brand: string | null;
};

type LocationInfo = {
  id: string;
  name: string;
  note: string | null;
  labelCode: string | null;
};

export default function LocationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [location, setLocation] = useState<LocationInfo | null>(null);
  const [items, setItems] = useState<ItemSummary[]>([]);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch(`/api/items?locationId=${id}`).then((r) => r.json()),
      fetch("/api/locations").then((r) => r.json()),
      fetch("/api/locations/labels").then((r) => r.json()),
    ]).then(([itemsData, locsData, labelsData]) => {
      setItems(itemsData.items ?? []);
      const loc = findLocation(locsData.locations ?? [], id);
      setLocation(loc);
      const label = (labelsData.labels ?? []).find((l: any) => l.id === id);
      if (label) setQrUrl(label.qrDataUrl);
      setLoading(false);
    });
  }, [id]);

  if (loading) {
    return <p className="text-clay">Loading...</p>;
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <a
        href="/locations"
        className="inline-flex items-center gap-1.5 text-sm text-clay hover:text-terracotta transition-colors"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m15 18-6-6 6-6" />
        </svg>
        Back to locations
      </a>

      <div>
        <div className="flex items-center gap-2 mb-1">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-clay">
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" />
          </svg>
          <h1 className="font-serif text-3xl tracking-tight text-espresso">
            {location?.name ?? "Location"}
          </h1>
        </div>
        {location?.note && (
          <p className="text-sm text-clay mt-1">{location.note}</p>
        )}
        <p className="text-sm text-stone mt-2">
          {items.length} item{items.length !== 1 ? "s" : ""} stored here
          {location?.labelCode && (
            <span className="ml-2 font-mono text-xs text-clay">
              {location.labelCode}
            </span>
          )}
        </p>
      </div>

      {/* QR Code */}
      {qrUrl && (
        <div className="flex items-start gap-4 rounded-xl border border-rule bg-card p-4 shadow-card">
          <img
            src={qrUrl}
            alt={`QR code for ${location?.name}`}
            className="w-24 h-24"
          />
          <div className="flex-1">
            <p className="text-sm text-clay">
              Scan this QR code to quickly find items at this location.
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-linen px-3 py-1.5 text-xs font-medium text-walnut hover:bg-parchment transition-colors cursor-pointer"
            >
              Print Label
            </button>
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <p className="text-sm text-stone italic py-8 text-center">
          No items stored at this location.
        </p>
      ) : (
        <div className="space-y-2">
          {items.map((item, i) => (
            <a
              key={item.id}
              href={`/items/${item.id}`}
              className="card-interactive flex items-center gap-3 rounded-xl border border-rule bg-card px-5 py-4 shadow-card animate-fade-in-up"
              style={{ animationDelay: `${i * 40}ms` }}
            >
              <div className="flex-1 min-w-0">
                <span className="font-serif text-base text-espresso">
                  {item.name}
                </span>
                {item.brand && (
                  <span className="text-sm text-clay ml-2">{item.brand}</span>
                )}
              </div>
              <Badge variant="secondary">
                {ITEM_TYPE_LABELS[item.itemType as ItemType] ?? item.itemType}
              </Badge>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

function findLocation(locs: any[], id: string): LocationInfo | null {
  for (const loc of locs) {
    if (loc.id === id) return { id: loc.id, name: loc.name, note: loc.note, labelCode: loc.labelCode ?? null };
    if (loc.children) {
      const found = findLocation(loc.children, id);
      if (found) return found;
    }
  }
  return null;
}
