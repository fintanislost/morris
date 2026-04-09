import { ItemForm } from "@/features/items/item-form";

export default function NewItemPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Add Item</h1>
      <ItemForm />
    </div>
  );
}
