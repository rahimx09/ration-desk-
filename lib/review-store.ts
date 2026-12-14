import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { AREAS, createRationDesk, maskCnic, type Area, type Family, type ReviewDecision, type Status } from "./ration-desk";

export type PendingReview = {
  familyId: number;
  name: string;
  maskedCnic: string;
  area: Area;
  members: number;
  income: number;
};

function getDefaultDatabasePath(): string {
  return process.env.RATION_DESK_DB_PATH
    ? resolve(process.env.RATION_DESK_DB_PATH)
    : resolve(process.cwd(), "data", "ration-desk.sqlite");
}

function readString(row: Record<string, unknown>, column: string): string {
  const value = row[column];
  if (typeof value !== "string") {
    throw new Error(`Invalid ${column} value in review database.`);
  }
  return value;
}

function readInteger(row: Record<string, unknown>, column: string): number {
  const value = row[column];
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`Invalid ${column} value in review database.`);
  }
  return value;
}

function readFamily(row: Record<string, unknown>): Family {
  const area = readString(row, "area");
  const status = readString(row, "status");
  if (!AREAS.includes(area as Area)) {
    throw new Error("Invalid area value in review database.");
  }
  if (status !== "eligible" && status !== "review" && status !== "not_eligible") {
    throw new Error("Invalid status value in review database.");
  }

  return {
    name: readString(row, "name"),
    cnic: readString(row, "cnic"),
    phone: readString(row, "phone"),
    area: area as Area,
    members: readInteger(row, "members"),
    income: readInteger(row, "income"),
    status,
  };
}

export function createReviewStore(databasePath = getDefaultDatabasePath()): {
  getPendingReviews(): PendingReview[];
  decide(familyId: number, decision: ReviewDecision, reason: string, supervisorId: string): {
    ok: true;
    status: Status;
    maskedCnic: string;
  } | { ok: false; error: string };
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
    );
    CREATE TABLE IF NOT EXISTS family_review_decisions (
      id INTEGER PRIMARY KEY,
      family_cnic TEXT NOT NULL UNIQUE,
      decision TEXT NOT NULL CHECK (decision IN ('approve', 'reject')),
      resulting_status TEXT NOT NULL CHECK (resulting_status IN ('eligible', 'not_eligible')),
      reason TEXT,
      supervisor_user_id TEXT NOT NULL,
      decided_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (family_cnic) REFERENCES families(cnic)
    );
  `);

  function readAllFamilies(): Family[] {
    const rows = database
      .prepare(
        "SELECT name, cnic, phone, area, members, income, status FROM families ORDER BY id",
      )
      .all();
    return rows.map((row) => readFamily(row));
  }

  return {
    getPendingReviews() {
      const rows = database
        .prepare(
          "SELECT id, name, cnic, area, members, income FROM families WHERE status = 'review' ORDER BY id",
        )
        .all();
      return rows.map((row) => {
        const area = readString(row, "area");
        if (!AREAS.includes(area as Area)) {
          throw new Error("Invalid area value in review database.");
        }
        return {
          familyId: readInteger(row, "id"),
          name: readString(row, "name"),
          maskedCnic: maskCnic(readString(row, "cnic")),
          area: area as Area,
          members: readInteger(row, "members"),
          income: readInteger(row, "income"),
        };
      });
    },

    decide(familyId, decision, reason, supervisorId) {
      if (!Number.isSafeInteger(familyId) || familyId < 1) {
        return { ok: false, error: "Choose a valid review case." };
      }

      database.exec("BEGIN IMMEDIATE");
      let transactionOpen = true;
      try {
        const familyRow = database
          .prepare(
            "SELECT id, name, cnic, phone, area, members, income, status FROM families WHERE id = ?",
          )
          .get(familyId) as Record<string, unknown> | undefined;
        if (!familyRow) {
          database.exec("ROLLBACK");
          transactionOpen = false;
          return { ok: false, error: "This family does not have a pending review." };
        }
        const family = readFamily(familyRow);
        const desk = createRationDesk({ families: readAllFamilies() });
        const result = desk.decideReview(family.cnic, decision, reason);
        if (!result.ok) {
          database.exec("ROLLBACK");
          transactionOpen = false;
          return result;
        }

        database
          .prepare("UPDATE families SET status = ? WHERE id = ? AND status = 'review'")
          .run(result.status, familyId);
        database
          .prepare(`
            INSERT INTO family_review_decisions (
              family_cnic, decision, resulting_status, reason, supervisor_user_id
            ) VALUES (?, ?, ?, ?, ?)
          `)
          .run(
            family.cnic,
            decision,
            result.status,
            decision === "reject" ? reason.trim() : null,
            supervisorId,
          );
        database.exec("COMMIT");
        transactionOpen = false;
        return {
          ok: true,
          status: result.status,
          maskedCnic: maskCnic(family.cnic),
        };
      } catch (error) {
        if (transactionOpen) {
          database.exec("ROLLBACK");
        }
        if (
          error instanceof Error &&
          error.message.includes("UNIQUE constraint failed: family_review_decisions.family_cnic")
        ) {
          return { ok: false, error: "This review case has already been decided." };
        }
        throw error;
      }
    },

    close() {
      database.close();
    },
  };
}
