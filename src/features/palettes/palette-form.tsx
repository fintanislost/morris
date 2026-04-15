"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ColorEntry } from "@/lib/validations/palette";

type PaletteFormProps = {
  initialData?: {
    id: string;
    name: string;
    description: string | null;
    parsedColors: ColorEntry[];
  };
};

export function PaletteForm({ initialData }: PaletteFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [colors, setColors] = useState<ColorEntry[]>(
    initialData?.parsedColors ?? [],
  );
  const [newFamily, setNewFamily] = useState("");
  const [newName, setNewName] = useState("");
  const [newHex, setNewHex] = useState("#C9A0AB");

  const isEdit = !!initialData;

  function addColor() {
    if (!newFamily.trim()) return;
    setColors([
      ...colors,
      { family: newFamily.trim(), name: newName.trim() || undefined, hex: newHex },
    ]);
    setNewFamily("");
    setNewName("");
    setNewHex("#C9A0AB");
  }

  function removeColor(index: number) {
    setColors(colors.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (colors.length === 0) {
      setError("Add at least one color");
      return;
    }
    setSaving(true);
    setError(null);

    const form = new FormData(e.currentTarget);
    const body = {
      name: form.get("name") as string,
      description: (form.get("description") as string) || undefined,
      colors,
    };

    const url = isEdit ? `/api/palettes/${initialData.id}` : "/api/palettes";
    const method = isEdit ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Failed to save palette");
      setSaving(false);
      return;
    }

    const data = await res.json();
    router.push(`/palettes/${data.id}`);
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-8 animate-fade-in">
      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-rule bg-card p-5 shadow-card space-y-5">
        <div className="space-y-2">
          <Label htmlFor="name">
            Palette Name <span className="text-terracotta">*</span>
          </Label>
          <Input
            id="name"
            name="name"
            required
            defaultValue={initialData?.name ?? ""}
            placeholder="e.g. Spring Pastels"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            name="description"
            defaultValue={initialData?.description ?? ""}
            placeholder="What's this palette for?"
            rows={2}
          />
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="font-serif text-lg text-espresso">Colors</h2>

        {/* Current colors */}
        {colors.length > 0 && (
          <div className="flex gap-2 flex-wrap">
            {colors.map((c, i) => (
              <div
                key={i}
                className="inline-flex items-center gap-2 rounded-lg border border-rule bg-card px-3 py-2"
              >
                <div
                  className="w-5 h-5 rounded-full border border-rule/50"
                  style={{ backgroundColor: c.hex ?? "#E5E5E5" }}
                />
                <span className="text-sm text-espresso">{c.name ?? c.family}</span>
                <button
                  type="button"
                  onClick={() => removeColor(i)}
                  className="text-stone hover:text-destructive cursor-pointer"
                  aria-label={`Remove ${c.name ?? c.family}`}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <path d="M18 6 6 18" /><path d="m6 6 12 12" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Add color form */}
        <div className="flex gap-2 items-end flex-wrap rounded-xl border border-rule bg-card p-4 shadow-card">
          <div className="space-y-1">
            <Label className="text-xs">Color Family *</Label>
            <Input
              value={newFamily}
              onChange={(e) => setNewFamily(e.target.value)}
              placeholder="e.g. pink"
              className="w-28 h-9"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Name</Label>
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Blushing Bride"
              className="w-36 h-9"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Hex</Label>
            <input
              type="color"
              value={newHex}
              onChange={(e) => setNewHex(e.target.value)}
              className="h-9 w-9 rounded border border-rule cursor-pointer"
            />
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={addColor}>
            Add Color
          </Button>
        </div>
      </div>

      <div className="flex gap-3 pt-4 border-t border-rule">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving..." : isEdit ? "Update Palette" : "Create Palette"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
