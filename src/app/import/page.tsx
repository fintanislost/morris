import { ImportWizard } from "@/features/import/import-wizard";

export default function ImportPage() {
  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl tracking-tight text-espresso">
        Import Items
      </h1>
      <ImportWizard />
    </div>
  );
}
