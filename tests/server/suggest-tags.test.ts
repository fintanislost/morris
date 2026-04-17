import { describe, it, expect } from "vitest";
import {
  rankSuggestions,
  type Suggestion,
} from "@/server/suggest";

const tags = [
  { value: "floral", count: 20 },
  { value: "birthday", count: 15 },
  { value: "flowers", count: 3 },
  { value: "floral-pattern", count: 1 },
];

describe("rankSuggestions — tag-shaped input", () => {
  it("prefix match ranks ahead of substring match", () => {
    const result = rankSuggestions(tags, "flo", 10);
    expect(result[0].value).toBe("floral");
    expect(result.map((r: Suggestion) => r.value)).toContain("flowers");
    expect(result.map((r: Suggestion) => r.value)).toContain("floral-pattern");
  });

  it("matches across word boundaries (hyphenated)", () => {
    const result = rankSuggestions(tags, "pattern", 10);
    expect(result[0].value).toBe("floral-pattern");
  });

  it("tolerates a single-character typo on short tags", () => {
    const result = rankSuggestions(tags, "flowrs", 10);
    expect(result.map((r) => r.value)).toContain("flowers");
  });
});
