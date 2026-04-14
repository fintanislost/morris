import { describe, it, expect } from "vitest";
import { extractPackagingFields } from "@/lib/ocr/packaging-extractor";

describe("extractPackagingFields", () => {
  const knownBrands = ["Stampin' Up!", "Hero Arts", "Tsukineko", "Sizzix"];

  it("extracts SKU from lines", () => {
    const result = extractPackagingFields(
      [
        { text: "Birthday Blooms", confidence: 90 },
        { text: "SU-159678", confidence: 85 },
        { text: "Stampin' Up!", confidence: 80 },
      ],
      knownBrands,
    );
    expect(result.sku).toBe("SU-159678");
  });

  it("extracts barcode from lines", () => {
    const result = extractPackagingFields(
      [
        { text: "Some Product", confidence: 90 },
        { text: "4007885159678", confidence: 85 },
      ],
      knownBrands,
    );
    expect(result.barcode).toBe("4007885159678");
  });

  it("extracts brand from known brands list", () => {
    const result = extractPackagingFields(
      [
        { text: "Birthday Blooms", confidence: 90 },
        { text: "Stampin' Up!", confidence: 80 },
      ],
      knownBrands,
    );
    expect(result.brand).toBe("Stampin' Up!");
  });

  it("extracts product name as longest unused line", () => {
    const result = extractPackagingFields(
      [
        { text: "SU-159678", confidence: 85 },
        { text: "Birthday Blooms Stamp Set", confidence: 90 },
        { text: "Stampin' Up!", confidence: 80 },
      ],
      knownBrands,
    );
    expect(result.name).toBe("Birthday Blooms Stamp Set");
    expect(result.sku).toBe("SU-159678");
    expect(result.brand).toBe("Stampin' Up!");
  });

  it("handles lines with no recognizable fields", () => {
    const result = extractPackagingFields(
      [{ text: "Hello World", confidence: 50 }],
      [],
    );
    expect(result.name).toBe("Hello World");
    expect(result.sku).toBeNull();
    expect(result.barcode).toBeNull();
    expect(result.brand).toBeNull();
  });

  it("skips very short lines for name", () => {
    const result = extractPackagingFields(
      [
        { text: "AB", confidence: 90 },
        { text: "Actual Product Name", confidence: 80 },
      ],
      [],
    );
    expect(result.name).toBe("Actual Product Name");
  });

  it("skips pure digit lines for name", () => {
    const result = extractPackagingFields(
      [
        { text: "12345", confidence: 90 },
        { text: "My Product", confidence: 80 },
      ],
      [],
    );
    expect(result.name).toBe("My Product");
  });

  it("handles empty lines array", () => {
    const result = extractPackagingFields([], []);
    expect(result.name).toBeNull();
    expect(result.brand).toBeNull();
    expect(result.sku).toBeNull();
    expect(result.barcode).toBeNull();
  });
});
