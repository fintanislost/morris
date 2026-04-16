"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";

type TemplateSummary = {
  id: string;
  name: string;
  description: string | null;
  items: { id: string; item: { name: string; itemType: string } }[];
};

const ROLE_LABELS: Record<string, string> = {
  required: "Required",
  optional: "Optional",
  tool: "Tool",
  used: "Used",
};

export function TemplateList() {
  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/templates")
      .then((r) => r.json())
      .then((data) => {
        setTemplates(data.templates ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-32 rounded-xl bg-linen animate-pulse-gentle" />
        ))}
      </div>
    );
  }

  if (templates.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
        <div className="w-20 h-20 rounded-2xl bg-linen flex items-center justify-center mb-6">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-stone">
            <rect width="18" height="18" x="3" y="3" rx="2" /><path d="M3 9h18" /><path d="M9 21V9" />
          </svg>
        </div>
        <h2 className="font-serif text-xl text-espresso mb-2">No templates yet</h2>
        <p className="text-sm text-clay mb-6 text-center max-w-xs">
          Save a project as a template to reuse its supply list for future cards.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {templates.map((tmpl, index) => (
        <a
          key={tmpl.id}
          href={`/templates/${tmpl.id}`}
          className="card-interactive group flex flex-col rounded-xl border border-rule bg-card p-5 shadow-card animate-fade-in-up"
          style={{ animationDelay: `${index * 50}ms` }}
        >
          <h3 className="font-serif text-lg leading-snug text-espresso group-hover:text-terracotta transition-colors">
            {tmpl.name}
          </h3>
          {tmpl.description && (
            <p className="text-sm text-clay mt-0.5 line-clamp-2">{tmpl.description}</p>
          )}
          <div className="flex-1" />
          <div className="mt-3 pt-3 border-t border-rule/60 text-xs text-clay">
            {tmpl.items.length} item{tmpl.items.length !== 1 ? "s" : ""}
          </div>
        </a>
      ))}
    </div>
  );
}
