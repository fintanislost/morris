"use client";

import { useState, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TagInput } from "@/components/ui/tag-input";
import { Textarea } from "@/components/ui/textarea";
import {
  ITEM_TYPES,
  ITEM_TYPE_LABELS,
} from "@/lib/db/schema";

type LocationOption = { id: string; name: string; parentId: string | null };

type ItemFormProps = {
  initialData?: {
    id: string;
    itemType: string;
    name: string;
    brand: string | null;
    productLine: string | null;
    sku: string | null;
    primaryImageUrl: string | null;
    notes: string | null;
    storageLocationId: string | null;
    colorFamily: string | null;
    colorName: string | null;
    themeTags: string;
    occasionTags: string;
  };
};

const selectClasses =
  "input-base flex h-10 w-full rounded-lg bg-warm-white px-3 py-2 text-sm text-espresso";

export function ItemForm({ initialData }: ItemFormProps) {
  const router = useRouter();
  const [locations, setLocations] = useState<LocationOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [themeTags, setThemeTags] = useState<string[]>(
    initialData?.themeTags ? JSON.parse(initialData.themeTags) : [],
  );
  const [occasionTags, setOccasionTags] = useState<string[]>(
    initialData?.occasionTags ? JSON.parse(initialData.occasionTags) : [],
  );

  const isEdit = !!initialData;

  useEffect(() => {
    fetch("/api/locations")
      .then((r) => r.json())
      .then((data) => {
        const flat: LocationOption[] = [];
        function flatten(locs: any[], prefix = "") {
          for (const loc of locs) {
            flat.push({
              id: loc.id,
              name: prefix ? `${prefix} > ${loc.name}` : loc.name,
              parentId: loc.parentId,
            });
            if (loc.children)
              flatten(
                loc.children,
                prefix ? `${prefix} > ${loc.name}` : loc.name,
              );
          }
        }
        flatten(data.locations ?? []);
        setLocations(flat);
      });
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const form = new FormData(e.currentTarget);

    const body = {
      itemType: form.get("itemType") as string,
      name: form.get("name") as string,
      brand: (form.get("brand") as string) || undefined,
      productLine: (form.get("productLine") as string) || undefined,
      sku: (form.get("sku") as string) || undefined,
      primaryImageUrl: (form.get("primaryImageUrl") as string) || undefined,
      notes: (form.get("notes") as string) || undefined,
      storageLocationId:
        (form.get("storageLocationId") as string) || undefined,
      colorFamily: (form.get("colorFamily") as string) || undefined,
      colorName: (form.get("colorName") as string) || undefined,
      themeTags,
      occasionTags,
    };

    const url = isEdit ? `/api/items/${initialData.id}` : "/api/items";
    const method = isEdit ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Failed to save item");
      setSaving(false);
      return;
    }

    const data = await res.json();
    router.push(`/items/${data.id}`);
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-8 animate-fade-in">
      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* ── Essentials ─────────────────────────────────── */}
      <FormSection title="Essentials" description="What kind of item is this?">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="itemType">
              Item Type <span className="text-terracotta">*</span>
            </Label>
            <select
              id="itemType"
              name="itemType"
              required
              defaultValue={initialData?.itemType ?? ""}
              className={selectClasses}
            >
              <option value="">Select type...</option>
              {ITEM_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ITEM_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">
              Name <span className="text-terracotta">*</span>
            </Label>
            <Input
              id="name"
              name="name"
              required
              defaultValue={initialData?.name ?? ""}
              placeholder="e.g. Birthday Blooms"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="brand">Brand</Label>
            <Input
              id="brand"
              name="brand"
              defaultValue={initialData?.brand ?? ""}
              placeholder="e.g. Stampin' Up!"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="productLine">Product Line</Label>
            <Input
              id="productLine"
              name="productLine"
              defaultValue={initialData?.productLine ?? ""}
              placeholder="e.g. Annual Catalog 2024"
            />
          </div>
        </div>
      </FormSection>

      {/* ── Organization ───────────────────────────────── */}
      <FormSection title="Organization" description="Where does it live?">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="sku">SKU</Label>
            <Input
              id="sku"
              name="sku"
              defaultValue={initialData?.sku ?? ""}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="primaryImageUrl">Image URL</Label>
            <Input
              id="primaryImageUrl"
              name="primaryImageUrl"
              type="url"
              defaultValue={initialData?.primaryImageUrl ?? ""}
              placeholder="https://example.com/image.jpg"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="storageLocationId">Storage Location</Label>
            <select
              id="storageLocationId"
              name="storageLocationId"
              defaultValue={initialData?.storageLocationId ?? ""}
              className={selectClasses}
            >
              <option value="">None</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </FormSection>

      {/* ── Color & Tags ──────────────────────────────── */}
      <FormSection title="Color &amp; Tags" description="Help search find this item.">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="colorFamily">Color Family</Label>
            <Input
              id="colorFamily"
              name="colorFamily"
              defaultValue={initialData?.colorFamily ?? ""}
              placeholder="e.g. pink, blue, neutral"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="colorName">Color Name</Label>
            <Input
              id="colorName"
              name="colorName"
              defaultValue={initialData?.colorName ?? ""}
              placeholder="e.g. Blushing Bride"
            />
          </div>
        </div>

        <div className="space-y-2 mt-5">
          <Label htmlFor="themeTags">Theme Tags</Label>
          <TagInput
            id="themeTags"
            value={themeTags}
            onChange={setThemeTags}
            placeholder="Type a tag and press Enter — e.g. floral"
          />
          <p className="text-xs text-stone">
            Press Enter to add each tag. These help you filter and search.
          </p>
        </div>

        <div className="space-y-2 mt-5">
          <Label htmlFor="occasionTags">Occasion Tags</Label>
          <TagInput
            id="occasionTags"
            value={occasionTags}
            onChange={setOccasionTags}
            placeholder="Type a tag and press Enter — e.g. birthday"
          />
        </div>
      </FormSection>

      {/* ── Notes ──────────────────────────────────────── */}
      <FormSection title="Notes" description="Anything else to remember.">
        <div className="space-y-2">
          <Textarea
            id="notes"
            name="notes"
            defaultValue={initialData?.notes ?? ""}
            placeholder="Any additional notes about this item..."
            rows={4}
          />
        </div>
      </FormSection>

      {/* ── Actions ────────────────────────────────────── */}
      <div className="flex gap-3 pt-4 border-t border-rule">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving..." : isEdit ? "Update Item" : "Add Item"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-4">
        <h2 className="font-serif text-lg text-espresso">{title}</h2>
        <p className="text-sm text-clay mt-0.5">{description}</p>
      </div>
      <div className="rounded-xl border border-rule bg-card p-5 shadow-card">
        {children}
      </div>
    </div>
  );
}
