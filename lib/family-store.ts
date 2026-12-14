import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  AREAS,
  createRationDesk,
  maskCnic,
  type Area,
  type Family,
  type FamilyInput,
  type Result,
  type Status,
} from "./ration-desk";

type FamilyRegistration = Result<{ status: Status; maskedCnic: string }>;

function getDefaultDatabasePath(): string {
  return process.env.RATION_DESK_DB_PATH
    ? resolve(process.env.RATION_DESK_DB_PATH)
    : resolve(process.cwd(), "data", "ration-desk.sqlite");
}

function readString(row: Record<string, unknown>, column: string): string {
  const value = row[column];
  if (typeof value !== "string") {
    throw new Error(`Invalid ${column} value in family database.`);
  }
  return value;
}

function readInteger(row: Record<string, unknown>, column: string): number {
  const value = row[column];
  if (typeof value !== "number" || !Number.isSafeInteger(value)) {
    throw new Error(`Invalid ${column} value in family database.`);
  }
  return value;
}

function isArea(value: string): value is Area {
  return AREAS.some((area) => area === value);
}

function readFamily(row: Record<string, unknown>): Family {
  const area = readString(row, "area");
  const status = readString(row, "status");
  if (!isArea(area)) {
    throw new Error("Invalid area value in family database.");
  }
  if (status !== "eligible" && status !== "review" && status !== "not_eligible") {
    throw new Error("Invalid status value in family database.");
  }

  return {
    name: readString(row, "name"),
    cnic: readString(row, "cnic"),
    phone: readString(row, "phone"),
    area,
    members: readInteger(row, "members"),
    income: readInteger(row, "income"),
    status,
  };
}

export function createFamilyStore(databasePath = getDefaultDatabasePath()): {
  register(input: FamilyInput): FamilyRegistration;
  close(): void;
} {
  const resolvedPath = databasePath === ":memory:" ? ":memory:" : resolve(databasePath);
  if (resolvedPath !== ":memory:") {
    mkdirSync(dirname(resolvedPath), { recursive: true });
  }

  const database = new DatabaseSync(resolvedPath);
  database.exec(`
    CREATE TABLE IF NOT EXISTS families (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      cnic TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      area TEXT NOT NULL,
      members INTEGER NOT NULL,
      income INTEGER NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  return {
    register(input) {
      database.exec("BEGIN IMMEDIATE");
      let transactionOpen = true;

      try {
        const rows = database
          .prepare(
            "SELECT name, cnic, phone, area, members, income, status FROM families ORDER BY id",
          )
          .all();
        const families = rows.map((row) => readFamily(row));
        const desk = createRationDesk({ families });
        const result = desk.registerFamily(input);

        if (!result.ok) {
          database.exec("ROLLBACK");
          transactionOpen = false;
          return result;
        }

        database
          .prepare(
            "INSERT INTO families (name, cnic, phone, area, members, income, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
          )
          .run(
            input.name,
            input.cnic,
            input.phone,
            input.area,
            input.members,
            input.income,
            result.status,
          );
        database.exec("COMMIT");
        transactionOpen = false;

        return {
          ok: true,
          status: result.status,
          maskedCnic: maskCnic(input.cnic),
        };
      } catch (error) {
        if (transactionOpen) {
          database.exec("ROLLBACK");
        }
        if (
          error instanceof Error &&
          error.message.includes("UNIQUE constraint failed: families.cnic")
        ) {
          return { ok: false, error: "This CNIC is already registered." };
        }
        throw error;
      }
    },

    close() {
      database.close();
    },
  };
}
