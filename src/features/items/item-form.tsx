"use client";

import { useState, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TagInput } from "@/components/ui/tag-input";
import { Textarea } from "@/components/ui/textarea";
import { ValueCombobox } from "@/components/ui/value-combobox";
import { PackagingScanModal, type PackagingResult } from "@/features/items/packaging-scan";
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
  const [imageUrl, setImageUrl] = useState<string>(
    initialData?.primaryImageUrl ?? "",
  );
  const [uploading, setUploading] = useState(false);
  const [themeTags, setThemeTags] = useState<string[]>(
    initialData?.themeTags ? JSON.parse(initialData.themeTags) : [],
  );
  const [occasionTags, setOccasionTags] = useState<string[]>(
    initialData?.occasionTags ? JSON.parse(initialData.occasionTags) : [],
  );
  const [showPackagingScan, setShowPackagingScan] = useState(false);
  const [duplicates, setDuplicates] = useState<
    { id: string; name: string; brand: string | null; score: number }[]
  >([]);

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
      primaryImageUrl: imageUrl || undefined,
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

      {/* ── Scan Packaging ──────────────────────────────── */}
      {!isEdit && (
        <Button
          type="button"
          variant="outline"
          onClick={() => setShowPackagingScan(true)}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-1">
            <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
            <circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
          </svg>
          Scan Packaging
        </Button>
      )}

      {showPackagingScan && (
        <PackagingScanModal
          onApply={(fields: PackagingResult) => {
            setShowPackagingScan(false);
            // Fill form fields by setting input values
            const form = document.querySelector("form");
            if (!form) return;
            const setVal = (name: string, val: string) => {
              const el = form.querySelector<HTMLInputElement>(`#${name}`);
              if (el && val) {
                const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
                setter?.call(el, val);
                el.dispatchEvent(new Event("input", { bubbles: true }));
                el.dispatchEvent(new Event("change", { bubbles: true }));
              }
            };
            setVal("name", fields.name);
            setVal("brand", fields.brand);
            setVal("sku", fields.sku);
          }}
          onClose={() => setShowPackagingScan(false)}
        />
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
              onBlur={async (e) => {
                if (isEdit) return;
                const name = e.target.value.trim();
                if (!name || name.length < 3) {
                  setDuplicates([]);
                  return;
                }
                const form = e.target.form;
                const brand =
                  (form?.querySelector<HTMLInputElement>("#brand")?.value ?? "").trim() || undefined;
                const params = new URLSearchParams({ name });
                if (brand) params.set("brand", brand);
                const res = await fetch(`/api/items/check-duplicate?${params}`);
                const data = await res.json();
                setDuplicates(data.duplicates ?? []);
              }}
            />
            {duplicates.length > 0 && (
              <div className="rounded-lg border border-terracotta/30 bg-terracotta/5 p-3 mt-2 space-y-1.5">
                <p className="text-xs font-medium text-terracotta">
                  Possible duplicates in your stash:
                </p>
                {duplicates.map((d) => (
                  <a
                    key={d.id}
                    href={`/items/${d.id}`}
                    target="_blank"
                    className="flex items-center justify-between text-sm text-walnut hover:text-terracotta"
                  >
                    <span>
                      {d.name}
                      {d.brand && (
                        <span className="text-clay ml-1">({d.brand})</span>
                      )}
                    </span>
                    <span className="text-xs text-stone">
                      {Math.round(d.score * 100)}% match
                    </span>
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="brand">Brand</Label>
            <ValueCombobox
              id="brand"
              name="brand"
              field="brand"
              defaultValue={initialData?.brand ?? ""}
              placeholder="e.g. Stampin' Up!"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="productLine">Product Line</Label>
            <ValueCombobox
              id="productLine"
              name="productLine"
              field="productLine"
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

          <div className="space-y-2 sm:col-span-2">
            <Label>Image</Label>
            <div className="flex gap-4 items-start">
              {/* Preview */}
              {imageUrl && (
                <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-rule shrink-0">
                  <img
                    src={imageUrl}
                    alt="Preview"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setImageUrl("")}
                    aria-label="Remove image"
                    className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-espresso/70 text-white flex items-center justify-center cursor-pointer hover:bg-espresso"
                  >
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M18 6 6 18" /><path d="m6 6 12 12" />
                    </svg>
                  </button>
                </div>
              )}
              <div className="flex-1 space-y-2">
                {/* File upload */}
                <label className="flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-rule bg-linen/50 px-4 py-3 text-sm text-clay cursor-pointer hover:border-terracotta/40 hover:bg-linen transition-colors">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" x2="12" y1="3" y2="15" />
                  </svg>
                  {uploading ? "Uploading..." : "Choose photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    disabled={uploading}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploading(true);
                      const fd = new FormData();
                      fd.append("file", file);
                      try {
                        const res = await fetch("/api/uploads", {
                          method: "POST",
                          body: fd,
                        });
                        const data = await res.json();
                        if (res.ok) {
                          setImageUrl(data.url);
                        } else {
                          setError(data.error ?? "Upload failed");
                        }
                      } catch {
                        setError("Upload failed");
                      }
                      setUploading(false);
                      e.target.value = "";
                    }}
                  />
                </label>
                {/* URL paste fallback */}
                <div className="flex gap-2">
                  <Input
                    type="url"
                    placeholder="or paste image URL"
                    className="text-xs h-8"
                    onKeyDown={async (e) => {
                      if (e.key !== "Enter") return;
                      e.preventDefault();
                      const url = (e.target as HTMLInputElement).value.trim();
                      if (!url) return;
                      setUploading(true);
                      try {
                        const res = await fetch("/api/uploads", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ url }),
                        });
                        const data = await res.json();
                        if (res.ok) {
                          setImageUrl(data.url);
                          (e.target as HTMLInputElement).value = "";
                        } else {
                          setError(data.error ?? "Failed to save image from URL");
                        }
                      } catch {
                        setError("Failed to save image from URL");
                      }
                      setUploading(false);
                    }}
                  />
                </div>
              </div>
            </div>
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
            <ValueCombobox
              id="colorFamily"
              name="colorFamily"
              field="colorFamily"
              defaultValue={initialData?.colorFamily ?? ""}
              placeholder="e.g. pink, blue, neutral"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="colorName">Color Name</Label>
            <ValueCombobox
              id="colorName"
              name="colorName"
              field="colorName"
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
            suggestField="themeTag"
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
            suggestField="occasionTag"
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
