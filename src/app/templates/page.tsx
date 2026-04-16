import { TemplateList } from "@/features/templates/template-list";

export default function TemplatesPage() {
  return (
    <div className="space-y-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl tracking-tight text-espresso">
            Project Templates
          </h1>
          <p className="mt-1 text-sm text-clay">
            Reusable blueprints for card projects.
          </p>
        </div>
      </div>
      <TemplateList />
    </div>
  );
}
