import type { QueryResultRow } from "pg";

export type DatabaseRow = QueryResultRow;

export function readDatabaseString(row: DatabaseRow, column: string): string {
  const value = row[column] as unknown;
  if (typeof value !== "string") {
    throw new Error(`Invalid ${column} value in application database.`);
  }
  return value;
}

export function readDatabaseInteger(
  row: DatabaseRow,
  column: string,
  allowNegative = false,
): number {
  const value = row[column] as unknown;
  const parsed = typeof value === "number"
    ? value
    : typeof value === "string" && /^-?\d+$/u.test(value)
      ? Number(value)
      : Number.NaN;
  if (!Number.isSafeInteger(parsed) || (!allowNegative && parsed < 0)) {
    throw new Error(`Invalid ${column} value in application database.`);
  }
  return parsed;
}

export function isPostgresUniqueViolation(error: unknown, constraint: string): boolean {
  return typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505" &&
    "constraint" in error &&
    error.constraint === constraint;
}
