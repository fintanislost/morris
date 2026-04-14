/**
 * Heuristic extraction of product fields from OCR text lines.
 * Looks for brand names, SKU patterns, barcode digit sequences,
 * and uses the longest remaining line as the product name.
 */

type OcrLine = { text: string; confidence: number };

export type ExtractedFields = {
  name: string | null;
  brand: string | null;
  sku: string | null;
  barcode: string | null;
};

// SKU pattern: 1-4 letters, dash, 3+ digits (e.g. SU-159678, ME-900)
const SKU_PATTERN = /\b[A-Z]{1,4}[-][0-9]{3,}\b/i;

// Barcode pattern: 8-14 consecutive digits
const BARCODE_PATTERN = /\b\d{8,14}\b/;

export function extractPackagingFields(
  lines: OcrLine[],
  knownBrands: string[] = [],
): ExtractedFields {
  const result: ExtractedFields = {
    name: null,
    brand: null,
    sku: null,
    barcode: null,
  };

  const usedLines = new Set<number>();
  const brandSet = new Set(knownBrands.map((b) => b.toLowerCase()));

  // 1. Find SKU
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].text.match(SKU_PATTERN);
    if (match) {
      result.sku = match[0];
      // If the line is just the SKU, mark it used
      if (lines[i].text.trim().length <= match[0].length + 5) {
        usedLines.add(i);
      }
      break;
    }
  }

  // 2. Find barcode
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].text.match(BARCODE_PATTERN);
    if (match) {
      result.barcode = match[0];
      if (lines[i].text.trim().length <= match[0].length + 5) {
        usedLines.add(i);
      }
      break;
    }
  }

  // 3. Find brand (match against known brands)
  for (let i = 0; i < lines.length; i++) {
    if (usedLines.has(i)) continue;
    const lower = lines[i].text.toLowerCase().trim();
    for (const brand of brandSet) {
      if (lower.includes(brand) || brand.includes(lower)) {
        result.brand = lines[i].text.trim();
        usedLines.add(i);
        break;
      }
    }
    if (result.brand) break;
  }

  // 4. Product name = longest unused line
  let longestLen = 0;
  let longestIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (usedLines.has(i)) continue;
    const text = lines[i].text.trim();
    // Skip very short lines or lines that look like codes
    if (text.length < 3) continue;
    if (/^\d+$/.test(text)) continue;
    if (text.length > longestLen) {
      longestLen = text.length;
      longestIdx = i;
    }
  }
  if (longestIdx >= 0) {
    result.name = lines[longestIdx].text.trim();
  }

  return result;
}
