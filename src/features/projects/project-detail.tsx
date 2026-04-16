"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  ITEM_TYPE_LABELS,
  PROJECT_ITEM_ROLES,
  type ItemType,
  type ProjectItemRole,
} from "@/lib/db/schema";

type ProjectItemComputed = {
  id: string;
  itemId: string;
  role: string;
  quantityRequired: number | null;
  quantityUnit: string | null;
  quantityReserved: number;
  note: string | null;
  item: {
    id: string;
    name: string;
    itemType: string;
    brand: string | null;
    quantityOwned: number;
    quantityUnit: string;
  };
  available: number;
  missing: number;
};

type ShoppingItem = {
  id: string;
  label: string;
  desiredQuantity: number | null;
  quantityUnit: string | null;
  reason: string | null;
  isPurchased: boolean;
};

type ProjectDetail = {
  id: string;
  title: string;
  status: string;
  occasion: string | null;
  cardFormat: string | null;
  dueDate: string | null;
  notes: string | null;
  items: ProjectItemComputed[];
  shoppingList: ShoppingItem[];
  totalItems: number;
  totalMissing: number;
};

const STATUS_LABELS: Record<string, string> = {
  idea: "Idea",
  planned: "Planned",
  in_progress: "In Progress",
  done: "Done",
};

const ROLE_LABELS: Record<string, string> = {
  required: "Required",
  optional: "Optional",
  tool: "Tool",
  used: "Used",
};

const ROLE_VARIANTS: Record<string, "default" | "sage" | "blush" | "amber" | "secondary"> = {
  required: "default",
  optional: "secondary",
  tool: "sage",
  used: "amber",
};

export function ProjectDetail({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [allItems, setAllItems] = useState<
    { id: string; name: string; brand: string | null }[]
  >([]);
  const [addItemId, setAddItemId] = useState("");
  const [addRole, setAddRole] = useState<string>("required");
  const [addQty, setAddQty] = useState("");
  const [addUnit, setAddUnit] = useState("");

  useEffect(() => {
    loadProject();
  }, [projectId]);

  function loadProject() {
    fetch(`/api/projects/${projectId}`)
      .then((r) => {
        if (!r.ok) throw new Error("Not found");
        return r.json();
      })
      .then((data) => {
        setProject(data);
        setLoading(false);
      })
      .catch(() => {
        setProject(null);
        setLoading(false);
      });
  }

  function openAddForm() {
    setShowAddForm(true);
    fetch("/api/items")
      .then((r) => r.json())
      .then((data) => {
        setAllItems(
          (data.items ?? []).map((i: any) => ({
            id: i.id,
            name: i.name,
            brand: i.brand,
          })),
        );
      });
  }

  async function handleAddItem(e: FormEvent) {
    e.preventDefault();
    if (!addItemId || !addRole) return;

    await fetch(`/api/projects/${projectId}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemId: addItemId,
        role: addRole,
        quantityRequired: addQty ? parseFloat(addQty) : undefined,
        quantityUnit: addUnit || undefined,
      }),
    });

    setShowAddForm(false);
    setAddItemId("");
    setAddRole("required");
    setAddQty("");
    setAddUnit("");
    loadProject();
  }

  async function updateReserved(piId: string, value: number) {
    await fetch(`/api/project-items/${piId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantityReserved: value }),
    });
    loadProject();
  }

  async function removeItem(piId: string) {
    await fetch(`/api/project-items/${piId}`, { method: "DELETE" });
    loadProject();
  }

  async function handleGenerateShoppingList() {
    await fetch(`/api/projects/${projectId}/generate-shopping-list`, {
      method: "POST",
    });
    loadProject();
  }

  async function togglePurchased(slId: string, current: boolean) {
    await fetch(`/api/shopping-list/${slId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPurchased: !current }),
    });
    loadProject();
  }

  async function deleteShoppingItem(slId: string) {
    await fetch(`/api/shopping-list/${slId}`, { method: "DELETE" });
    loadProject();
  }

  async function handleArchive() {
    if (!confirm("Archive this project?")) return;
    await fetch(`/api/projects/${projectId}`, { method: "DELETE" });
    router.push("/projects");
  }

  async function handleSaveAsTemplate() {
    const name = prompt("Template name:", project?.title ?? "");
    if (!name) return;
    const res = await fetch("/api/templates/save-from-project", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, name }),
    });
    if (res.ok) {
      const data = await res.json();
      router.push(`/templates/${data.id}`);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse-gentle max-w-4xl">
        <div className="h-8 w-64 bg-linen rounded" />
        <div className="h-4 w-40 bg-linen rounded" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-16">
        <p className="text-clay font-serif text-lg italic">Project not found.</p>
        <a href="/projects" className="text-sm text-terracotta hover:underline mt-2 inline-block">
          Back to projects
        </a>
      </div>
    );
  }

  const selectClasses =
    "input-base flex h-10 rounded-lg bg-warm-white px-3 py-1 text-sm";

  return (
    <div className="max-w-4xl space-y-10 animate-fade-in">
      {/* ── Back link ─────────────────────────────────── */}
      <a
        href="/projects"
        className="inline-flex items-center gap-1.5 text-sm text-clay hover:text-terracotta transition-colors"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m15 18-6-6 6-6" />
        </svg>
        Back to projects
      </a>

      {/* ── Header ────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-6">
        <div>
          <Badge variant={project.status === "in_progress" ? "default" : "secondary"} className="mb-2">
            {STATUS_LABELS[project.status] ?? project.status}
          </Badge>
          <h1 className="font-serif text-3xl tracking-tight text-espresso">
            {project.title}
          </h1>
          {project.occasion && (
            <p className="text-base text-clay mt-1">{project.occasion}</p>
          )}
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleSaveAsTemplate}>
            Save as Template
          </Button>
          <Button variant="outline" size="sm" onClick={() => router.push(`/projects/${projectId}/edit`)}>
            Edit
          </Button>
          <Button variant="ghost" size="sm" onClick={handleArchive} className="text-destructive hover:text-destructive hover:bg-destructive/5">
            Archive
          </Button>
        </div>
      </div>

      {/* ── Info cards ────────────────────────────────── */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {project.cardFormat && (
          <InfoCard label="Card Format" value={project.cardFormat} />
        )}
        {project.dueDate && (
          <InfoCard label="Due Date" value={project.dueDate} />
        )}
        <InfoCard label="Items" value={`${project.totalItems}`} />
        <InfoCard
          label="Missing"
          value={`${project.totalMissing}`}
          highlight={project.totalMissing > 0}
        />
      </div>

      {project.notes && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-stone uppercase tracking-wider">Notes</h2>
          <p className="text-sm text-walnut whitespace-pre-wrap leading-relaxed">
            {project.notes}
          </p>
        </div>
      )}

      {/* ── Project Items ─────────────────────────────── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl text-espresso">Supplies</h2>
          <Button variant="outline" size="sm" onClick={openAddForm}>
            Add Supply
          </Button>
        </div>

        <div className="border-t border-rule/50 pt-4">
          {project.items.length === 0 ? (
            <p className="text-sm text-stone italic">
              No supplies added yet. Add items from your stash to plan this project.
            </p>
          ) : (
            <div className="space-y-2">
              {project.items.map((pi) => (
                <div
                  key={pi.id}
                  className="flex items-center gap-3 rounded-xl border border-rule bg-card px-4 py-3 shadow-card"
                >
                  {/* Item info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <a
                        href={`/items/${pi.item.id}`}
                        className="font-serif text-base text-espresso hover:text-terracotta transition-colors"
                      >
                        {pi.item.name}
                      </a>
                      <Badge variant={ROLE_VARIANTS[pi.role] ?? "secondary"} className="text-[10px]">
                        {ROLE_LABELS[pi.role] ?? pi.role}
                      </Badge>
                    </div>
                    {pi.item.brand && (
                      <span className="text-xs text-clay">{pi.item.brand}</span>
                    )}
                  </div>

                  {/* Quantities */}
                  <div className="flex items-center gap-4 text-xs shrink-0">
                    {pi.quantityRequired != null && (
                      <div className="text-center">
                        <div className="text-stone uppercase tracking-wider text-[10px]">Need</div>
                        <div className="font-medium text-espresso">
                          {pi.quantityRequired}
                        </div>
                      </div>
                    )}
                    <div className="text-center">
                      <div className="text-stone uppercase tracking-wider text-[10px]">Avail</div>
                      <div className="font-medium text-sage">{pi.available}</div>
                    </div>
                    <div className="text-center">
                      <div className="text-stone uppercase tracking-wider text-[10px]">Rsvd</div>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={pi.quantityReserved}
                        onChange={(e) =>
                          updateReserved(pi.id, parseFloat(e.target.value) || 0)
                        }
                        className="w-12 h-6 text-center rounded border border-rule bg-warm-white text-xs font-medium text-espresso"
                      />
                    </div>
                    {pi.missing > 0 && (
                      <div className="text-center">
                        <div className="text-stone uppercase tracking-wider text-[10px]">Miss</div>
                        <div className="font-medium text-terracotta">
                          {pi.missing}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Remove */}
                  <button
                    type="button"
                    onClick={() => removeItem(pi.id)}
                    className="text-stone hover:text-destructive transition-colors shrink-0 cursor-pointer"
                    aria-label={`Remove ${pi.item.name}`}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M18 6 6 18" /><path d="m6 6 12 12" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Add item form */}
          {showAddForm && (
            <form
              onSubmit={handleAddItem}
              className="flex gap-2 items-end mt-3 animate-slide-down flex-wrap"
            >
              <select
                value={addItemId}
                onChange={(e) => setAddItemId(e.target.value)}
                className={`${selectClasses} flex-1 min-w-[180px]`}
              >
                <option value="">Select item...</option>
                {allItems.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}{i.brand ? ` (${i.brand})` : ""}
                  </option>
                ))}
              </select>
              <select
                value={addRole}
                onChange={(e) => setAddRole(e.target.value)}
                className={`${selectClasses} w-32`}
              >
                {PROJECT_ITEM_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
              <Input
                type="number"
                min="0"
                step="1"
                placeholder="Qty"
                value={addQty}
                onChange={(e) => setAddQty(e.target.value)}
                className="w-20 h-10"
              />
              <Input
                placeholder="Unit"
                value={addUnit}
                onChange={(e) => setAddUnit(e.target.value)}
                className="w-20 h-10"
              />
              <Button type="submit" size="sm">Add</Button>
            </form>
          )}
        </div>
      </div>

      {/* ── Shopping List ─────────────────────────────── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl text-espresso">Shopping List</h2>
          {project.items.length > 0 && (
            <Button variant="outline" size="sm" onClick={handleGenerateShoppingList}>
              Generate from Missing
            </Button>
          )}
        </div>

        <div className="border-t border-rule/50 pt-4">
          {project.shoppingList.length === 0 ? (
            <p className="text-sm text-stone italic">
              No shopping list items. Add supplies above, then generate a list from what&rsquo;s missing.
            </p>
          ) : (
            <div className="space-y-2">
              {project.shoppingList.map((sl) => (
                <div
                  key={sl.id}
                  className={`flex items-center gap-3 rounded-lg border px-4 py-3 ${
                    sl.isPurchased
                      ? "border-sage/30 bg-sage-soft/30"
                      : "border-rule bg-card shadow-card"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => togglePurchased(sl.id, sl.isPurchased)}
                    className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                      sl.isPurchased
                        ? "bg-sage border-sage text-white"
                        : "border-stone hover:border-terracotta"
                    }`}
                    aria-label={sl.isPurchased ? `Mark ${sl.label} unpurchased` : `Mark ${sl.label} purchased`}
                  >
                    {sl.isPurchased && (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    )}
                  </button>

                  <div className={`flex-1 min-w-0 ${sl.isPurchased ? "line-through opacity-60" : ""}`}>
                    <span className="font-medium text-sm text-espresso">
                      {sl.label}
                    </span>
                    {sl.desiredQuantity && (
                      <span className="text-xs text-clay ml-2">
                        {sl.desiredQuantity} {sl.quantityUnit}
                      </span>
                    )}
                    {sl.reason && (
                      <p className="text-xs text-stone mt-0.5">{sl.reason}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteShoppingItem(sl.id)}
                    className="text-stone hover:text-destructive transition-colors shrink-0 cursor-pointer"
                    aria-label={`Delete ${sl.label}`}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M18 6 6 18" /><path d="m6 6 12 12" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function InfoCard({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-rule bg-card p-4 shadow-card">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-stone">
          {label}
        </p>
        <p
          className={`font-medium mt-0.5 ${highlight ? "text-terracotta" : "text-espresso"}`}
        >
          {value}
        </p>
      </div>
    </div>
  );
}
