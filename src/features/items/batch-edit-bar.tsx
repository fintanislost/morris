"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";

type LocationOption = { id: string; name: string };

export function BatchEditBar({
  selectedIds,
  onDone,
}: {
  selectedIds: string[];
  onDone: () => void;
}) {
  const [locations, setLocations] = useState<LocationOption[]>([]);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    fetch("/api/items/filter-options")
      .then((r) => r.json())
      .then((data) => setLocations(data.locations ?? []));
  }, []);

  async function applyUpdate(updates: Record<string, unknown>) {
    setApplying(true);
    await fetch("/api/items/batch", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: selectedIds, updates }),
    });
    setApplying(false);
    onDone();
  }

  if (selectedIds.length === 0) return null;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-2xl border border-rule bg-card px-5 py-3 shadow-elevated animate-fade-in-up">
      <span className="text-sm font-medium text-espresso">
        {selectedIds.length} selected
      </span>

      <div className="w-px h-6 bg-rule" />

      {/* Move to location */}
      <select
        disabled={applying}
        onChange={(e) => {
          if (e.target.value) applyUpdate({ storageLocationId: e.target.value });
          e.target.value = "";
        }}
        className="input-base h-8 rounded-lg bg-warm-white px-2 text-xs text-espresso"
        defaultValue=""
      >
        <option value="" disabled>
          Move to...
        </option>
        {locations.map((loc) => (
          <option key={loc.id} value={loc.id}>
            {loc.name}
          </option>
        ))}
      </select>

      {/* Archive */}
      <Button
        variant="destructive"
        size="sm"
        disabled={applying}
        onClick={() => applyUpdate({ isArchived: true })}
      >
        Archive
      </Button>

      <Button variant="ghost" size="sm" onClick={onDone}>
        Cancel
      </Button>
    </div>
  );
}
