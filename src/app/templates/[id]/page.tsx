"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ITEM_TYPE_LABELS,
  PROJECT_ITEM_ROLES,
  type ItemType,
} from "@/lib/db/schema";

const ROLE_LABELS: Record<string, string> = {
  required: "Required",
  optional: "Optional",
  tool: "Tool",
  used: "Used",
};

type TemplateDetail = {
  id: string;
  name: string;
  description: string | null;
  items: {
    id: string;
    role: string;
    quantityRequired: number | null;
    quantityUnit: string | null;
    item: { id: string; name: string; itemType: string; brand: string | null };
  }[];
};

export default function TemplateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [template, setTemplate] = useState<TemplateDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/templates/${id}`)
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then(setTemplate)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  async function handleInstantiate() {
    const res = await fetch(`/api/templates/${id}/instantiate`, {
      method: "POST",
    });
    if (res.ok) {
      const data = await res.json();
      router.push(`/projects/${data.projectId}`);
    }
  }

  async function handleDelete() {
    if (!confirm("Delete this template?")) return;
    await fetch(`/api/templates/${id}`, { method: "DELETE" });
    router.push("/templates");
  }

  if (loading) return <p className="text-clay">Loading...</p>;
  if (!template) return <p className="text-clay">Template not found.</p>;

  return (
    <div className="max-w-3xl space-y-10 animate-fade-in">
      <a
        href="/templates"
        className="inline-flex items-center gap-1.5 text-sm text-clay hover:text-terracotta transition-colors"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m15 18-6-6 6-6" />
        </svg>
        Back to templates
      </a>

      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 className="font-serif text-3xl tracking-tight text-espresso">
            {template.name}
          </h1>
          {template.description && (
            <p className="text-base text-clay mt-1">{template.description}</p>
          )}
        </div>
        <div className="flex gap-2 shrink-0">
          <Button onClick={handleInstantiate}>
            Use Template
          </Button>
          <Button variant="ghost" size="sm" onClick={handleDelete} className="text-destructive hover:text-destructive hover:bg-destructive/5">
            Delete
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="font-serif text-xl text-espresso">
          Items ({template.items.length})
        </h2>
        <div className="border-t border-rule/50 pt-4">
          {template.items.length === 0 ? (
            <p className="text-sm text-stone italic">No items in this template.</p>
          ) : (
            <div className="space-y-2">
              {template.items.map((ti) => (
                <div
                  key={ti.id}
                  className="flex items-center gap-3 rounded-xl border border-rule bg-card px-4 py-3 shadow-card"
                >
                  <div className="flex-1 min-w-0">
                    <span className="font-serif text-base text-espresso">
                      {ti.item.name}
                    </span>
                    {ti.item.brand && (
                      <span className="text-sm text-clay ml-2">{ti.item.brand}</span>
                    )}
                  </div>
                  <Badge variant="secondary" className="text-[10px]">
                    {ROLE_LABELS[ti.role] ?? ti.role}
                  </Badge>
                  {ti.quantityRequired != null && (
                    <span className="text-xs text-clay">
                      {ti.quantityRequired} {ti.quantityUnit ?? ""}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
