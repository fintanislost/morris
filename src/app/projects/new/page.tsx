import { ProjectForm } from "@/features/projects/project-form";

export default function NewProjectPage() {
  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl tracking-tight text-espresso">
        New Project
      </h1>
      <ProjectForm />
    </div>
  );
}
