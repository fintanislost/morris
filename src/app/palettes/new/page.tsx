import { PaletteForm } from "@/features/palettes/palette-form";

export default function NewPalettePage() {
  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl tracking-tight text-espresso">
        New Palette
      </h1>
      <PaletteForm />
    </div>
  );
}
