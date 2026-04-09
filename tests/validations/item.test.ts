import { describe, it, expect } from "vitest";
import { createItemSchema } from "@/lib/validations/item";

describe("createItemSchema", () => {
  it("accepts valid minimal input", () => {
    const result = createItemSchema.safeParse({
      itemType: "stamp_set",
      name: "Birthday Blooms",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.itemType).toBe("stamp_set");
      expect(result.data.name).toBe("Birthday Blooms");
      expect(result.data.quantityMode).toBe("discrete");
      expect(result.data.quantityOwned).toBe(1);
      expect(result.data.quantityUnit).toBe("each");
      expect(result.data.themeTags).toEqual([]);
    }
  });

  it("accepts all item types", () => {
    const types = [
      "stamp_set",
      "coordinating_die",
      "standalone_die",
      "stencil",
      "embossing_folder",
      "ink_pad",
      "cardstock",
      "paper_pad",
      "embellishment",
      "tool_machine",
    ];
    for (const itemType of types) {
      const result = createItemSchema.safeParse({ itemType, name: "Test" });
      expect(result.success).toBe(true);
    }
  });

  it("rejects invalid item type", () => {
    const result = createItemSchema.safeParse({
      itemType: "invalid_type",
      name: "Test",
    });
    expect(result.success).toBe(false);
  });

  it("rejects empty name", () => {
    const result = createItemSchema.safeParse({
      itemType: "stamp_set",
      name: "",
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing required fields", () => {
    expect(createItemSchema.safeParse({}).success).toBe(false);
    expect(
      createItemSchema.safeParse({ itemType: "stamp_set" }).success,
    ).toBe(false);
    expect(
      createItemSchema.safeParse({ name: "Test" }).success,
    ).toBe(false);
  });

  it("accepts full input with all optional fields", () => {
    const result = createItemSchema.safeParse({
      itemType: "ink_pad",
      name: "Memento Tuxedo Black",
      brand: "Tsukineko",
      productLine: "Memento",
      sku: "ME-900",
      barcode: "712353310001",
      notes: "Great for crisp stamping",
      storageLocationId: "loc_shelf_1",
      quantityMode: "discrete",
      quantityOwned: 2,
      quantityUnit: "each",
      colorFamily: "black",
      colorName: "Tuxedo Black",
      themeTags: ["basic"],
      occasionTags: ["any"],
      cardFormatTags: ["A2"],
    });
    expect(result.success).toBe(true);
  });

  it("rejects negative quantity", () => {
    const result = createItemSchema.safeParse({
      itemType: "cardstock",
      name: "Test",
      quantityOwned: -5,
    });
    expect(result.success).toBe(false);
  });
});
