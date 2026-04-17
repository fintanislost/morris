"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ValueCombobox } from "@/components/ui/value-combobox";

type Location = {
  id: string;
  name: string;
  note: string | null;
  parentId: string | null;
  children: Location[];
};

export default function LocationsPage() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [locationFormKey, setLocationFormKey] = useState(0);
  const [submittingLocation, setSubmittingLocation] = useState(false);

  useEffect(() => {
    loadLocations();
  }, []);

  function loadLocations() {
    fetch("/api/locations")
      .then((r) => r.json())
      .then((data) => {
        setLocations(data.locations ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (submittingLocation) return;
    const form = e.currentTarget as HTMLFormElement;
    const data = new FormData(form);
    const name = ((data.get("name") as string) ?? "").trim();
    if (!name) return;
    const parentId = ((data.get("parentId") as string) ?? "").trim();
    const note = ((data.get("note") as string) ?? "").trim();
    setSubmittingLocation(true);
    try {
      const res = await fetch("/api/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          parentId: parentId || undefined,
          note: note || undefined,
        }),
      });
      if (!res.ok) return;
      form.reset();
      setLocationFormKey((k) => k + 1);
      setShowForm(false);
      loadLocations();
    } catch {
      return;
    } finally {
      setSubmittingLocation(false);
    }
  }

  function flattenForSelect(
    locs: Location[],
    prefix = "",
  ): { id: string; label: string }[] {
    const result: { id: string; label: string }[] = [];
    for (const loc of locs) {
      const label = prefix ? `${prefix} > ${loc.name}` : loc.name;
      result.push({ id: loc.id, label });
      result.push(...flattenForSelect(loc.children, label));
    }
    return result;
  }

  if (loading) {
    return (
      <div className="space-y-4 max-w-2xl animate-pulse-gentle">
        <div className="h-8 w-56 bg-linen rounded" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-14 bg-linen rounded-xl" />
        ))}
      </div>
    );
  }

  const flatLocations = flattenForSelect(locations);

  return (
    <div className="space-y-8 max-w-2xl animate-fade-in">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl tracking-tight text-espresso">
            Storage Locations
          </h1>
          <p className="mt-1 text-sm text-clay">
            Organize where your stash lives — shelves, binders, drawers, and
            carts.
          </p>
        </div>
        <div className="flex gap-2">
          <a
            href="/locations/labels"
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule bg-card px-3 py-2 text-xs font-medium text-clay shadow-sm hover:bg-linen transition-colors"
          >
            Print All Labels
          </a>
          <Button
            variant={showForm ? "outline" : "default"}
            onClick={() => setShowForm((v) => !v)}
          >
            {showForm ? "Cancel" : "Add Location"}
          </Button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-rule bg-card p-5 shadow-card space-y-4 animate-slide-down"
        >
          <div className="space-y-2">
            <Label htmlFor="location-name">
              Name <span className="text-terracotta">*</span>
            </Label>
            <ValueCombobox
              key={locationFormKey}
              id="location-name"
              name="name"
              field="locationName"
              placeholder="e.g. Stamp Binder 1"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="locParent">Parent Location</Label>
            <select
              id="locParent"
              name="parentId"
              defaultValue=""
              className="input-base flex h-10 w-full rounded-lg bg-warm-white px-3 py-2 text-sm text-espresso"
            >
              <option value="">None (top level)</option>
              {flatLocations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="locNote">Note</Label>
            <Input
              id="locNote"
              name="note"
              placeholder="Optional description"
            />
          </div>
          <Button type="submit" disabled={submittingLocation}>
            Create Location
          </Button>
        </form>
      )}

      {locations.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16">
          <div className="w-16 h-16 rounded-2xl bg-linen flex items-center justify-center mb-5">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-stone">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" />
            </svg>
          </div>
          <h2 className="font-serif text-lg text-espresso mb-1">
            No locations yet
          </h2>
          <p className="text-sm text-clay text-center max-w-xs">
            Create locations like &ldquo;Craft Room &gt; Stamp Binder 1&rdquo; to track
            where your stash lives.
          </p>
        </div>
      ) : (
        <LocationTree locations={locations} depth={0} />
      )}
    </div>
  );
}

function LocationTree({
  locations,
  depth,
}: {
  locations: Location[];
  depth: number;
}) {
  return (
    <div className={depth > 0 ? "ml-6 border-l border-rule/60 pl-5" : ""}>
      {locations.map((loc, i) => (
        <div
          key={loc.id}
          className="py-2 animate-fade-in-up"
          style={{ animationDelay: `${i * 40}ms` }}
        >
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-linen flex items-center justify-center shrink-0">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-clay">
                {depth === 0 ? (
                  <>
                    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                    <circle cx="12" cy="10" r="3" />
                  </>
                ) : (
                  <>
                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                  </>
                )}
              </svg>
            </div>
            <a href={`/locations/${loc.id}`} className="font-medium text-espresso hover:text-terracotta transition-colors">{loc.name}</a>
            {loc.note && (
              <span className="text-xs text-stone">&mdash; {loc.note}</span>
            )}
          </div>
          {loc.children.length > 0 && (
            <LocationTree locations={loc.children} depth={depth + 1} />
          )}
        </div>
      ))}
    </div>
  );
}
