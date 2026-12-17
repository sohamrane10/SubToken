import { describe, expect, it } from "vitest";
import {
  MAX_CSV_FILE_BYTES,
  clampIntegerInput,
  isLikelyPlainText,
  sanitizePlainText,
  validateCsvUploadMetadata,
} from "./input-validators";

describe("input validators", () => {
  it("accepts valid CSV file metadata", () => {
    expect(
      validateCsvUploadMetadata({
        name: "openai-usage-dec.csv",
        type: "text/csv",
        size: 1024,
      })
    ).toEqual({ ok: true });
  });

  it("rejects images, PDFs, spreadsheets, and oversized files for CSV upload", () => {
    const pngRes = validateCsvUploadMetadata({
      name: "screenshot.png",
      type: "image/png",
      size: 2048,
    });
    expect(pngRes.ok).toBe(false);

    const xlsxRes = validateCsvUploadMetadata({
      name: "usage.xlsx",
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      size: 4096,
    });
    expect(xlsxRes.ok).toBe(false);

    const jsonMimeRes = validateCsvUploadMetadata({
      name: "renamed.csv",
      type: "application/json",
      size: 512,
    });
    expect(jsonMimeRes.ok).toBe(false);

    const hugeRes = validateCsvUploadMetadata({
      name: "huge.csv",
      type: "text/csv",
      size: MAX_CSV_FILE_BYTES + 1,
    });
    expect(hugeRes.ok).toBe(false);
  });

  it("rejects binary payloads masquerading as CSV text", () => {
    expect(isLikelyPlainText("model,requests\ngpt-6,1000")).toBe(true);
    expect(isLikelyPlainText("PK\u0003\u0004binarycontent")).toBe(false);
    expect(isLikelyPlainText("%PDF-1.7\nbinary")).toBe(false);
    expect(isLikelyPlainText("abc\u0000def")).toBe(false);
  });

  it("sanitizes control characters and clamps integer fields", () => {
    expect(sanitizePlainText("Hello\u0000\u0007 World\nLine 2")).toBe(
      "Hello World\nLine 2"
    );
    expect(clampIntegerInput("150", 0, 100)).toBe(100);
    expect(clampIntegerInput("-20", 0, 100)).toBe(0);
    expect(clampIntegerInput("not-a-number", 0, 100)).toBe(0);
    expect(clampIntegerInput("42.9", 0, 100)).toBe(42);
  });
});
