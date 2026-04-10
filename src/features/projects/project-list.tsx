"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";

type ProjectSummary = {
  id: string;
  title: string;
  status: string;
  occasion: string | null;
  dueDate: string | null;
  totalItems: number;
  totalMissing: number;
};

const STATUS_LABELS: Record<string, string> = {
  idea: "Idea",
  planned: "Planned",
  in_progress: "In Progress",
  done: "Done",
};

const STATUS_VARIANTS: Record<string, "default" | "sage" | "blush" | "amber" | "secondary"> = {
  idea: "secondary",
  planned: "amber",
  in_progress: "default",
  done: "sage",
};

export function ProjectList() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/projects")
      .then((r) => r.json())
      .then((data) => {
        setProjects(data.projects ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="h-32 rounded-xl bg-linen animate-pulse-gentle"
            style={{ animationDelay: `${i * 150}ms` }}
          />
        ))}
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
        <div className="w-20 h-20 rounded-2xl bg-linen flex items-center justify-center mb-6">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-stone">
            <path d="M2 17 12 22 22 17" /><path d="M2 12 12 17 22 12" /><path d="M12 2 2 7 12 12 22 7Z" />
          </svg>
        </div>
        <h2 className="font-serif text-xl text-espresso mb-2">No projects yet</h2>
        <p className="text-sm text-clay mb-6 text-center max-w-xs">
          Start a card project to plan which supplies you need and what&rsquo;s missing.
        </p>
        <a
          href="/projects/new"
          className="inline-flex items-center gap-2 rounded-lg bg-terracotta px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-terracotta-deep"
        >
          Start your first project
        </a>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {projects.map((project, index) => (
        <a
          key={project.id}
          href={`/projects/${project.id}`}
          className="card-interactive group flex flex-col rounded-xl border border-rule bg-card p-5 shadow-card animate-fade-in-up"
          style={{ animationDelay: `${index * 50}ms` }}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <Badge variant={STATUS_VARIANTS[project.status] ?? "secondary"}>
              {STATUS_LABELS[project.status] ?? project.status}
            </Badge>
            {project.dueDate && (
              <span className="text-[11px] text-clay">{project.dueDate}</span>
            )}
          </div>

          <h3 className="font-serif text-lg leading-snug text-espresso group-hover:text-terracotta transition-colors">
            {project.title}
          </h3>

          {project.occasion && (
            <p className="text-sm text-clay mt-0.5">{project.occasion}</p>
          )}

          <div className="flex-1" />

          <div className="flex items-center gap-3 mt-4 pt-3 border-t border-rule/60 text-xs text-clay">
            <span>{project.totalItems} item{project.totalItems !== 1 ? "s" : ""}</span>
            {project.totalMissing > 0 && (
              <span className="text-terracotta font-medium">
                {project.totalMissing} missing
              </span>
            )}
          </div>
        </a>
      ))}
    </div>
  );
}
