"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ValueCombobox } from "@/components/ui/value-combobox";
import { SentimentOcrModal } from "@/features/items/sentiment-ocr";
import {
  ITEM_TYPE_LABELS,
  RELATIONSHIP_TYPE_LABELS,
  RELATIONSHIP_TYPES,
  type ItemType,
  type RelationshipType,
} from "@/lib/db/schema";

type Sentiment = {
  id: string;
  textOriginal: string;
  category: string | null;
};

type RelatedItem = {
  id: string;
  relationshipType: string;
  item: { id: string; name: string; itemType: string; brand: string | null };
};

type ItemDetail = {
  id: string;
  itemType: string;
  name: string;
  brand: string | null;
  productLine: string | null;
  sku: string | null;
  primaryImageUrl: string | null;
  notes: string | null;
  colorFamily: string | null;
  colorName: string | null;
  quantityOwned: number;
  quantityUnit: string;
  themeTags: string;
  occasionTags: string;
  cardFormatTags: string;
  location: { id: string; name: string } | null;
  sentiments: Sentiment[];
  relatedItems: RelatedItem[];
};

export function ItemDetail({ itemId }: { itemId: string }) {
  const router = useRouter();
  const [item, setItem] = useState<ItemDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [sentimentFormKey, setSentimentFormKey] = useState(0);
  const [submittingSentiment, setSubmittingSentiment] = useState(false);
  const [showRelForm, setShowRelForm] = useState(false);
  const [allItems, setAllItems] = useState<
    { id: string; name: string; brand: string | null }[]
  >([]);
  const [relTargetId, setRelTargetId] = useState("");
  const [relType, setRelType] = useState<string>("");
  const [showOcrModal, setShowOcrModal] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (!lightboxOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setLightboxOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen]);

  useEffect(() => {
    loadItem();
  }, [itemId]);

  function loadItem() {
    fetch(`/api/items/${itemId}`)
      .then((r) => {
        if (!r.ok) throw new Error("Not found");
        return r.json();
      })
      .then((data) => {
        setItem(data);
        setLoading(false);
      })
      .catch(() => {
        setItem(null);
        setLoading(false);
      });
  }

  async function removeSentiment(sentimentId: string) {
    await fetch(`/api/sentiments/${sentimentId}`, { method: "DELETE" });
    loadItem();
  }

  async function removeRelationship(relationshipId: string) {
    await fetch(`/api/relationships/${relationshipId}`, { method: "DELETE" });
    loadItem();
  }

  async function addRelationship(e: FormEvent) {
    e.preventDefault();
    if (!relTargetId || !relType) return;

    const res = await fetch(`/api/items/${itemId}/relationships`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetItemId: relTargetId,
        relationshipType: relType,
      }),
    });

    if (res.ok) {
      setShowRelForm(false);
      setRelTargetId("");
      setRelType("");
      loadItem();
    }
  }

  function openRelForm() {
    setShowRelForm(true);
    fetch("/api/items")
      .then((r) => r.json())
      .then((data) => {
        setAllItems(
          (data.items ?? [])
            .filter((i: any) => i.id !== itemId)
            .map((i: any) => ({
              id: i.id,
              name: i.name,
              brand: i.brand,
            })),
        );
      });
  }

  async function handleArchive() {
    if (!confirm("Archive this item? It will be hidden from your stash."))
      return;
    await fetch(`/api/items/${itemId}`, { method: "DELETE" });
    router.push("/");
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse-gentle max-w-3xl">
        <div className="h-8 w-64 bg-linen rounded" />
        <div className="h-4 w-40 bg-linen rounded" />
        <div className="grid gap-4 grid-cols-3">
          <div className="h-20 bg-linen rounded-xl" />
          <div className="h-20 bg-linen rounded-xl" />
          <div className="h-20 bg-linen rounded-xl" />
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="text-center py-16">
        <p className="text-clay font-serif text-lg italic">Item not found.</p>
        <a href="/" className="text-sm text-terracotta hover:underline mt-2 inline-block">
          Back to stash
        </a>
      </div>
    );
  }

  const themeTags = JSON.parse(item.themeTags || "[]") as string[];
  const occasionTags = JSON.parse(item.occasionTags || "[]") as string[];

  return (
    <div className="max-w-3xl space-y-10 animate-fade-in">
      {/* ── Back link ─────────────────────────────────── */}
      <a
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-clay hover:text-terracotta transition-colors"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m15 18-6-6 6-6" />
        </svg>
        Back to stash
      </a>

      {/* ── Image ─────────────────────────────────────── */}
      {item.primaryImageUrl && (
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          aria-label={`View ${item.name} full size`}
          data-testid="item-image-thumb"
          className="group relative block w-full rounded-xl overflow-hidden border border-rule shadow-card bg-linen/40 cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/60"
        >
          <img
            src={item.primaryImageUrl}
            alt={item.name}
            className="w-full max-h-[480px] object-contain mx-auto"
          />
          <span className="absolute top-3 right-3 rounded-full bg-espresso/70 text-warm-white p-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 3h6v6" />
              <path d="M9 21H3v-6" />
              <path d="m21 3-7 7" />
              <path d="m3 21 7-7" />
            </svg>
          </span>
        </button>
      )}

      {lightboxOpen &&
        item.primaryImageUrl &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${item.name} full-size image`}
            data-testid="item-image-lightbox"
            onClick={() => setLightboxOpen(false)}
            style={{ zIndex: 9999 }}
            className="fixed inset-0 flex items-center justify-center bg-espresso/80 backdrop-blur-sm p-6 cursor-zoom-out"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxOpen(false);
              }}
              aria-label="Close"
              className="absolute top-4 right-4 rounded-full bg-espresso/50 text-warm-white/90 hover:text-warm-white p-2 cursor-pointer"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
            <img
              src={item.primaryImageUrl}
              alt={item.name}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-full object-contain rounded-lg shadow-elevated cursor-auto"
            />
          </div>,
          document.body,
        )}

      {/* ── Header ────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-6">
        <div>
          <div className="flex items-center gap-3 flex-wrap mb-1">
            <Badge variant="default" className="text-xs">
              {ITEM_TYPE_LABELS[item.itemType as ItemType] ?? item.itemType}
            </Badge>
          </div>
          <h1 className="font-serif text-3xl tracking-tight text-espresso mt-2">
            {item.name}
          </h1>
          {item.brand && (
            <p className="text-base text-clay mt-1">
              {item.brand}
              {item.productLine && (
                <span className="text-stone"> &middot; {item.productLine}</span>
              )}
            </p>
          )}
        </div>
        <div className="flex gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push(`/items/${itemId}/edit`)}
          >
            Edit
          </Button>
          <Button variant="ghost" size="sm" onClick={handleArchive} className="text-destructive hover:text-destructive hover:bg-destructive/5">
            Archive
          </Button>
        </div>
      </div>

      {/* ── Details grid ──────────────────────────────── */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {item.location && (
          <InfoCard
            icon={
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></svg>
            }
            label="Location"
            value={item.location.name}
          />
        )}
        {item.sku && (
          <InfoCard
            icon={
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" /><path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" /><path d="M7 8h8" /><path d="M7 12h10" /><path d="M7 16h6" /></svg>
            }
            label="SKU"
            value={item.sku}
          />
        )}
        <InfoCard
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /></svg>
          }
          label="Quantity"
          value={`${item.quantityOwned} ${item.quantityUnit}`}
        />
        {item.colorFamily && (
          <InfoCard
            icon={
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="13.5" cy="6.5" r="2.5" /><circle cx="6.5" cy="13.5" r="2.5" /><circle cx="17.5" cy="17.5" r="2.5" /></svg>
            }
            label="Color"
            value={
              item.colorName
                ? `${item.colorName} (${item.colorFamily})`
                : item.colorFamily
            }
          />
        )}
      </div>

      {/* ── Tags ──────────────────────────────────────── */}
      {(themeTags.length > 0 || occasionTags.length > 0) && (
        <Section title="Tags">
          <div className="flex gap-1.5 flex-wrap">
            {themeTags.map((t) => (
              <Badge key={`t-${t}`} variant="sage">
                {t}
              </Badge>
            ))}
            {occasionTags.map((t) => (
              <Badge key={`o-${t}`} variant="blush">
                {t}
              </Badge>
            ))}
          </div>
        </Section>
      )}

      {/* ── Notes ─────────────────────────────────────── */}
      {item.notes && (
        <Section title="Notes">
          <p className="text-sm text-walnut whitespace-pre-wrap leading-relaxed">
            {item.notes}
          </p>
        </Section>
      )}

      {/* ── Sentiments ────────────────────────────────── */}
      <Section
        title="Sentiments"
        action={
          <Button variant="outline" size="sm" onClick={() => setShowOcrModal(true)}>
            Scan Sentiments
          </Button>
        }
      >

      {showOcrModal && (
        <SentimentOcrModal
          itemId={itemId}
          onComplete={() => {
            setShowOcrModal(false);
            loadItem();
          }}
          onClose={() => setShowOcrModal(false)}
        />
      )}

        {item.sentiments.length === 0 ? (
          <p className="text-sm text-stone italic">
            No sentiments added yet. Add the phrases from this stamp set to make
            them searchable.
          </p>
        ) : (
          <div className="space-y-2">
            {item.sentiments.map((s, i) => (
              <div
                key={s.id}
                className="flex items-center gap-3 rounded-lg border border-rule/60 bg-highlight/40 px-4 py-3 animate-fade-in-up"
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <div className="w-0.5 h-6 bg-terracotta/30 rounded-full shrink-0" />
                <span className="sentiment-quote flex-1 text-base">
                  &ldquo;{s.textOriginal}&rdquo;
                </span>
                {s.category && (
                  <Badge variant="outline" className="text-[10px] shrink-0">
                    {s.category}
                  </Badge>
                )}
                <button
                  type="button"
                  onClick={() => removeSentiment(s.id)}
                  className="text-stone hover:text-destructive transition-colors shrink-0 cursor-pointer"
                  aria-label={`Remove sentiment ${s.textOriginal}`}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 6 6 18" /><path d="m6 6 12 12" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (submittingSentiment) return;
            const form = e.currentTarget;
            const data = new FormData(form);
            const text = ((data.get("sentiment") as string) ?? "").trim();
            const category = ((data.get("sentimentCategory") as string) ?? "").trim();
            if (!text) return;
            setSubmittingSentiment(true);
            try {
              const res = await fetch(`/api/items/${itemId}/sentiments`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ text, category: category || undefined }),
              });
              if (!res.ok) return;
              form.reset();
              setSentimentFormKey((k) => k + 1);
              loadItem();
            } catch {
              return;
            } finally {
              setSubmittingSentiment(false);
            }
          }}
          className="flex gap-2 items-end mt-4"
        >
          <div className="flex-1">
            <ValueCombobox
              key={sentimentFormKey}
              name="sentiment"
              field="sentiment"
              placeholder="Add a sentiment phrase..."
              inputClassName="font-serif italic"
            />
          </div>
          <div className="w-28">
            <Input name="sentimentCategory" placeholder="Category" />
          </div>
          <Button type="submit" size="sm" disabled={submittingSentiment}>
            Add
          </Button>
        </form>
      </Section>

      {/* ── Related items ─────────────────────────────── */}
      <Section
        title="Related Items"
        action={
          <Button variant="outline" size="sm" onClick={openRelForm}>
            Link Item
          </Button>
        }
      >
        {item.relatedItems.length === 0 ? (
          <p className="text-sm text-stone italic">
            No related items linked yet. Connect matching dies, companion stencils,
            or bundle members.
          </p>
        ) : (
          <div className="space-y-2">
            {item.relatedItems.map((rel) => (
              <a
                key={rel.id}
                href={`/items/${rel.item.id}`}
                className="card-interactive flex items-center gap-3 rounded-lg border border-rule bg-card px-4 py-3 shadow-card"
              >
                <div className="flex-1 min-w-0">
                  <span className="font-serif text-base text-espresso">
                    {rel.item.name}
                  </span>
                  {rel.item.brand && (
                    <span className="text-sm text-clay ml-2">
                      {rel.item.brand}
                    </span>
                  )}
                </div>
                <Badge variant="sage">
                  {RELATIONSHIP_TYPE_LABELS[
                    rel.relationshipType as RelationshipType
                  ] ?? rel.relationshipType}
                </Badge>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    removeRelationship(rel.id);
                  }}
                  className="text-stone hover:text-destructive transition-colors shrink-0 cursor-pointer"
                  aria-label={`Unlink ${rel.item.name}`}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 6 6 18" /><path d="m6 6 12 12" />
                  </svg>
                </button>
              </a>
            ))}
          </div>
        )}

        {showRelForm && (
          <form
            onSubmit={addRelationship}
            className="flex gap-2 items-end mt-3 animate-slide-down"
          >
            <select
              value={relTargetId}
              onChange={(e) => setRelTargetId(e.target.value)}
              className="input-base flex h-10 flex-1 rounded-lg bg-warm-white px-3 py-1 text-sm"
            >
              <option value="">Select item...</option>
              {allItems.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                  {i.brand ? ` (${i.brand})` : ""}
                </option>
              ))}
            </select>
            <select
              value={relType}
              onChange={(e) => setRelType(e.target.value)}
              className="input-base flex h-10 w-48 rounded-lg bg-warm-white px-3 py-1 text-sm"
            >
              <option value="">Type...</option>
              {RELATIONSHIP_TYPES.map((t) => (
                <option key={t} value={t}>
                  {RELATIONSHIP_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
            <Button type="submit" size="sm">
              Link
            </Button>
          </form>
        )}
      </Section>
    </div>
  );
}

/* ── Sub-components ──────────────────────────────────────── */

function InfoCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-rule bg-card p-4 shadow-card">
      <div className="text-clay mt-0.5 shrink-0">{icon}</div>
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-stone">
          {label}
        </p>
        <p className="font-medium text-espresso mt-0.5">{value}</p>
      </div>
    </div>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-xl text-espresso">{title}</h2>
        {action}
      </div>
      <div className="border-t border-rule/50 pt-4">{children}</div>
    </div>
  );
}
