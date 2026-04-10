"use client";

import { use, useEffect, useState } from "react";
import { ProjectForm } from "@/features/projects/project-form";

export default function EditProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [project, setProject] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/projects/${id}`)
      .then((r) => {
        if (!r.ok) throw new Error("Not found");
        return r.json();
      })
      .then((data) => {
        setProject(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  if (loading) return <p className="text-clay">Loading...</p>;
  if (!project) return <p className="text-clay">Project not found.</p>;

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl tracking-tight text-espresso">
        Edit Project
      </h1>
      <ProjectForm initialData={project} />
    </div>
  );
}
