import { parse } from "csv-parse/sync";
import { z } from "zod";
import { csvRowSchema, type CsvRow } from "./validation";

const REQUIRED_HEADERS = [
  "product_name",
  "current_stock",
  "avg_daily_sales",
] as const;

export interface ParseCsvResult {
  rows: CsvRow[];
}

export class CsvValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CsvValidationError";
  }
}

/**
 * Normalize CSV header keys
 * - trims
 * - lowercases
 * - replaces spaces with underscores
 *
 * Example:
 * "Product Name " -> "product_name"
 */
const normalizeKey = (key: string) =>
  key.trim().toLowerCase().replace(/\s+/g, "_");

/**
 * Parses and validates a CSV file
 */
export function parseCsv(fileContent: string | Buffer): ParseCsvResult {
  let records: any[];

  try {
    const content =
      typeof fileContent === "string"
        ? fileContent
        : fileContent.toString("utf-8");

    if (!content || content.trim().length === 0) {
      throw new CsvValidationError("CSV file is empty");
    }

    records = parse(content, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
    });

    if (!Array.isArray(records)) {
      throw new CsvValidationError("CSV parsing did not return valid data");
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    throw new CsvValidationError(`Failed to parse CSV file: ${msg}`);
  }

  if (records.length === 0) {
    throw new CsvValidationError("CSV file contains no data rows");
  }

  /**
   * 🔥 NORMALIZE HEADERS + ROW KEYS (THIS WAS MISSING)
   */
  records = records.map((row) => {
    const normalized: Record<string, unknown> = {};
    for (const key in row) {
      normalized[normalizeKey(key)] = row[key];
    }
    return normalized;
  });

  /**
   * Header validation (AFTER normalization)
   */
  const headers = Object.keys(records[0]);
  const missingHeaders = REQUIRED_HEADERS.filter(
    (h) => !headers.includes(h)
  );
  const extraHeaders = headers.filter(
    (h) => !REQUIRED_HEADERS.includes(h as any)
  );

  if (missingHeaders.length > 0) {
    throw new CsvValidationError(
      `Missing required columns: ${missingHeaders.join(", ")}`
    );
  }

  if (extraHeaders.length > 0) {
    throw new CsvValidationError(
      `Unexpected columns found: ${extraHeaders.join(
        ", "
      )}. Only ${REQUIRED_HEADERS.join(", ")} are allowed.`
    );
  }

  /**
   * Row-level validation using Zod
   */
  const validatedRows: CsvRow[] = [];

  for (let i = 0; i < records.length; i++) {
    const row = records[i];
    const rowNumber = i + 2; // header = row 1

    try {
      const validated = csvRowSchema.parse(row);
      validatedRows.push(validated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors = error.issues
          .map((e) => `${e.path.join(".")}: ${e.message}`)
          .join(", ");
        throw new CsvValidationError(`Row ${rowNumber}: ${errors}`);
      }
      throw new CsvValidationError(`Row ${rowNumber}: Invalid data`);
    }
  }

  return { rows: validatedRows };
}
