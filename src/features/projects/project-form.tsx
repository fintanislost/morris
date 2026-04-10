"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PROJECT_STATUSES } from "@/lib/db/schema";

const STATUS_LABELS: Record<string, string> = {
  idea: "Idea",
  planned: "Planned",
  in_progress: "In Progress",
  done: "Done",
  archived: "Archived",
};

const selectClasses =
  "input-base flex h-10 w-full rounded-lg bg-warm-white px-3 py-2 text-sm text-espresso";

type ProjectFormProps = {
  initialData?: {
    id: string;
    title: string;
    status: string;
    occasion: string | null;
    cardFormat: string | null;
    dueDate: string | null;
    notes: string | null;
  };
};

export function ProjectForm({ initialData }: ProjectFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const isEdit = !!initialData;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const form = new FormData(e.currentTarget);
    const body = {
      title: form.get("title") as string,
      status: (form.get("status") as string) || undefined,
      occasion: (form.get("occasion") as string) || undefined,
      cardFormat: (form.get("cardFormat") as string) || undefined,
      dueDate: (form.get("dueDate") as string) || undefined,
      notes: (form.get("notes") as string) || undefined,
    };

    const url = isEdit ? `/api/projects/${initialData.id}` : "/api/projects";
    const method = isEdit ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Failed to save project");
      setSaving(false);
      return;
    }

    const data = await res.json();
    router.push(`/projects/${data.id}`);
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-8 animate-fade-in">
      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      <FormSection title="Project Details" description="What are you making?">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="title">
              Title <span className="text-terracotta">*</span>
            </Label>
            <Input
              id="title"
              name="title"
              required
              defaultValue={initialData?.title ?? ""}
              placeholder="e.g. Birthday Card for Mom"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <select
              id="status"
              name="status"
              defaultValue={initialData?.status ?? "idea"}
              className={selectClasses}
            >
              {PROJECT_STATUSES.filter((s) => s !== "archived").map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="occasion">Occasion</Label>
            <Input
              id="occasion"
              name="occasion"
              defaultValue={initialData?.occasion ?? ""}
              placeholder="e.g. Birthday, Sympathy, Thank You"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="cardFormat">Card Format</Label>
            <Input
              id="cardFormat"
              name="cardFormat"
              defaultValue={initialData?.cardFormat ?? ""}
              placeholder="e.g. A2, Square, Mini"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="dueDate">Due Date</Label>
            <Input
              id="dueDate"
              name="dueDate"
              type="date"
              defaultValue={initialData?.dueDate ?? ""}
            />
          </div>
        </div>
      </FormSection>

      <FormSection title="Notes" description="Any additional details.">
        <Textarea
          id="notes"
          name="notes"
          defaultValue={initialData?.notes ?? ""}
          placeholder="Inspiration ideas, color scheme, recipient notes..."
          rows={4}
        />
      </FormSection>

      <div className="flex gap-3 pt-4 border-t border-rule">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving..." : isEdit ? "Update Project" : "Create Project"}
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
