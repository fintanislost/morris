import { describe, it, expect } from "vitest";
import { createRelationshipSchema } from "@/lib/validations/relationship";

describe("createRelationshipSchema", () => {
  it("accepts valid input", () => {
    const result = createRelationshipSchema.safeParse({
      targetItemId: "itm_abc123",
      relationshipType: "matching_die",
    });
    expect(result.success).toBe(true);
  });

  it("accepts all relationship types", () => {
    const types = [
      "matching_die",
      "matching_stamp",
      "companion_stencil",
      "companion_paper",
      "bundle_member",
      "duplicate_of",
    ];
    for (const relationshipType of types) {
      const result = createRelationshipSchema.safeParse({
        targetItemId: "itm_test",
        relationshipType,
      });
      expect(result.success).toBe(true);
    }
  });

  it("rejects invalid relationship type", () => {
    const result = createRelationshipSchema.safeParse({
      targetItemId: "itm_test",
      relationshipType: "invalid",
    });
    expect(result.success).toBe(false);
  });

  it("rejects empty target item id", () => {
    const result = createRelationshipSchema.safeParse({
      targetItemId: "",
      relationshipType: "matching_die",
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing fields", () => {
    expect(createRelationshipSchema.safeParse({}).success).toBe(false);
    expect(
      createRelationshipSchema.safeParse({ targetItemId: "itm_test" }).success,
    ).toBe(false);
  });
});
