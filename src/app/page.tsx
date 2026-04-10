import { ItemList } from "@/features/items/item-list";

export default function HomePage() {
  return (
    <div className="space-y-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl tracking-tight text-espresso">
            My Stash
          </h1>
          <p className="mt-1 text-sm text-clay">
            Everything you own, organized and searchable.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/api/export/items.csv"
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule bg-card px-3 py-2 text-xs font-medium text-clay shadow-sm hover:bg-linen transition-colors"
          >
            Export CSV
          </a>
          <a
            href="/api/export/full.json"
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule bg-card px-3 py-2 text-xs font-medium text-clay shadow-sm hover:bg-linen transition-colors"
          >
            Backup JSON
          </a>
          <a
            href="/import"
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule bg-card px-3 py-2 text-xs font-medium text-clay shadow-sm hover:bg-linen transition-colors"
          >
            Import
          </a>
          <a
            href="/items/new"
            className="inline-flex items-center gap-2 rounded-lg bg-terracotta px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-terracotta-deep active:scale-[0.98]"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 12h14"/></svg>
            Add Item
          </a>
        </div>
      </div>

      <ItemList />
    </div>
  );
}
