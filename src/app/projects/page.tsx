import { ProjectList } from "@/features/projects/project-list";

export default function ProjectsPage() {
  return (
    <div className="space-y-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl tracking-tight text-espresso">
            Projects
          </h1>
          <p className="mt-1 text-sm text-clay">
            Plan your cards and see what you need.
          </p>
        </div>
        <div className="flex gap-2">
        <a
          href="/templates"
          className="inline-flex items-center gap-1.5 rounded-lg border border-rule bg-card px-3 py-2 text-xs font-medium text-clay shadow-sm hover:bg-linen transition-colors"
        >
          Templates
        </a>
        <a
          href="/projects/new"
          className="inline-flex items-center gap-2 rounded-lg bg-terracotta px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-terracotta-deep active:scale-[0.98]"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 12h14"/></svg>
          New Project
        </a>
        </div>
      </div>
      <ProjectList />
    </div>
  );
}
