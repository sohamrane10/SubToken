import type React from "react";

export const MAX_CSV_FILE_BYTES = 512 * 1024;

const ALLOWED_CSV_MIME_TYPES = new Set([
  "",
  "text/csv",
  "application/csv",
  "application/vnd.ms-excel",
  "text/plain",
]);

export interface FileValidationResult {
  ok: true;
}

export interface FileValidationError {
  ok: false;
  error: string;
}

/**
 * Strips disallowed binary / C0 control characters while preserving tabs,
 * newlines, carriage returns, and printable Unicode text.
 */
export function sanitizePlainText(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
}

/**
 * Checks whether decoded text looks like genuine UTF-8 text rather than a
 * binary file (PNG, PDF, XLSX, ZIP, EXE) renamed with a .csv extension.
 */
export function isLikelyPlainText(text: string): boolean {
  if (!text) return false;
  if (text.includes("\u0000")) return false;

  // Reject ZIP/XLSX/DOCX ("PK\x03\x04"), PDF ("%PDF-"), PNG ("\x89PNG"), JPEG ("\xFF\xD8\xFF")
  if (
    text.startsWith("PK\u0003\u0004") ||
    text.startsWith("%PDF-") ||
    text.startsWith("\uFFFD")
  ) {
    return false;
  }

  let controlCount = 0;
  const sampleLen = Math.min(text.length, 4096);
  for (let i = 0; i < sampleLen; i++) {
    const code = text.charCodeAt(i);
    if (
      (code < 32 && code !== 9 && code !== 10 && code !== 13) ||
      code === 127
    ) {
      controlCount += 1;
    }
  }
  return controlCount / sampleLen < 0.02;
}

export function validateCsvUploadMetadata(file: {
  name: string;
  type: string;
  size: number;
}): FileValidationResult | FileValidationError {
  const trimmedName = file.name.trim();
  const lower = trimmedName.toLowerCase();

  if (!lower.endsWith(".csv")) {
    const dotIdx = lower.lastIndexOf(".");
    const ext = dotIdx >= 0 ? lower.slice(dotIdx) : "unknown file type";
    return {
      ok: false,
      error: `Only .csv files are accepted here (rejected "${trimmedName}" · ${ext}).`,
    };
  }

  const normalizedMime = file.type.trim().toLowerCase().split(";")[0];
  if (!ALLOWED_CSV_MIME_TYPES.has(normalizedMime)) {
    return {
      ok: false,
      error: `Unsupported file format (${normalizedMime}). Please upload a plain .csv export.`,
    };
  }

  if (file.size <= 0) {
    return {
      ok: false,
      error: "Selected CSV file is empty.",
    };
  }

  if (file.size > MAX_CSV_FILE_BYTES) {
    return {
      ok: false,
      error: "CSV file is too large (max 512 KB).",
    };
  }

  return { ok: true };
}

export function clampIntegerInput(
  raw: string,
  min: number,
  max: number
): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return min;
  return Math.min(max, Math.max(min, Math.trunc(parsed)));
}

export function blockInvalidNumberKeys(
  e: React.KeyboardEvent<HTMLInputElement>
): void {
  if (["e", "E", "+", "-", "."].includes(e.key)) {
    e.preventDefault();
  }
}
