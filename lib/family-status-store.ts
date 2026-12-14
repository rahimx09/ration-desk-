import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { maskCnic, type Item, type Status } from "./ration-desk";

export type FamilyStatusView = {
  name: string;
  maskedCnic: string;
  status: Status;
  currentMonth: string;
  currentMonthState: "received" | "available" | "pending_review" | "not_eligible";
  availableFromMonth: string | null;
  history: Array<{
    date: string;
    month: string;
    slip: string;
    package: Record<Item, number>;
  }>;
};

function getDefaultDatabasePath(): string {
  return process.env.RATION_DESK_DB_PATH
    ? resolve(process.env.RATION_DESK_DB_PATH)
    : resolve(process.cwd(), "data", "ration-desk.sqlite");
}

function readString(row: Record<string, unknown>, column: string): string {
  const value = row[column];
  if (typeof value !== "string") {
    throw new Error(`Invalid ${column} value in family status database.`);
  }
  return value;
}

function readQuantity(row: Record<string, unknown>, column: Item): number {
  const value = row[column];
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`Invalid ${column} value in family status database.`);
  }
  return value;
}

function nextMonth(month: string): string {
  const [yearText, monthText] = month.split("-");
  const year = Number(yearText);
  const monthNumber = Number(monthText);
  return monthNumber === 12
    ? `${year + 1}-01`
    : `${yearText}-${String(monthNumber + 1).padStart(2, "0")}`;
}

export function createFamilyStatusStore(databasePath = getDefaultDatabasePath()): {
  getStatus(cnic: string, today?: Date): FamilyStatusView | undefined;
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
    CREATE TABLE IF NOT EXISTS distributions (
      id INTEGER PRIMARY KEY,
      cnic TEXT NOT NULL,
      distribution_date TEXT NOT NULL,
      distribution_month TEXT NOT NULL,
      slip TEXT NOT NULL UNIQUE,
      flour INTEGER NOT NULL CHECK (typeof(flour) = 'integer' AND flour >= 0),
      rice INTEGER NOT NULL CHECK (typeof(rice) = 'integer' AND rice >= 0),
      sugar INTEGER NOT NULL CHECK (typeof(sugar) = 'integer' AND sugar >= 0),
      oil INTEGER NOT NULL CHECK (typeof(oil) = 'integer' AND oil >= 0),
      daal INTEGER NOT NULL CHECK (typeof(daal) = 'integer' AND daal >= 0),
      UNIQUE (cnic, distribution_month),
      FOREIGN KEY (cnic) REFERENCES families(cnic)
    );
  `);

  return {
    getStatus(cnic, today = new Date()) {
      if (!/^\d{5}-\d{7}-\d$/u.test(cnic)) {
        return undefined;
      }

      const familyRow = database
        .prepare("SELECT name, cnic, status FROM families WHERE cnic = ?")
        .get(cnic) as Record<string, unknown> | undefined;
      if (!familyRow) {
        return undefined;
      }

      const status = readString(familyRow, "status");
      if (status !== "eligible" && status !== "review" && status !== "not_eligible") {
        throw new Error("Invalid family status in family status database.");
      }
      const currentMonth = today.toISOString().slice(0, 7);
      if (!/^\d{4}-(0[1-9]|1[0-2])$/u.test(currentMonth)) {
        throw new RangeError("Current date is outside the supported report range.");
      }

      const historyRows = database
        .prepare(`
          SELECT distribution_date, slip, flour, rice, sugar, oil, daal
          FROM distributions
          WHERE cnic = ?
          ORDER BY distribution_date DESC, id DESC
        `)
        .all(cnic);
      const history = historyRows.map((row) => {
        const date = readString(row, "distribution_date");
        if (!/^\d{4}-\d{2}-\d{2}$/u.test(date)) {
          throw new Error("Invalid distribution date in family status database.");
        }
        return {
          date,
          month: date.slice(0, 7),
          slip: readString(row, "slip"),
          package: {
            flour: readQuantity(row, "flour"),
            rice: readQuantity(row, "rice"),
            sugar: readQuantity(row, "sugar"),
            oil: readQuantity(row, "oil"),
            daal: readQuantity(row, "daal"),
          },
        };
      });

      const receivedThisMonth = history.some((record) => record.month === currentMonth);
      let currentMonthState: FamilyStatusView["currentMonthState"];
      let availableFromMonth: string | null;
      if (status === "review") {
        currentMonthState = "pending_review";
        availableFromMonth = null;
      } else if (status === "not_eligible") {
        currentMonthState = "not_eligible";
        availableFromMonth = null;
      } else if (receivedThisMonth) {
        currentMonthState = "received";
        availableFromMonth = nextMonth(currentMonth);
      } else {
        currentMonthState = "available";
        availableFromMonth = currentMonth;
      }

      return {
        name: readString(familyRow, "name"),
        maskedCnic: maskCnic(readString(familyRow, "cnic")),
        status,
        currentMonth,
        currentMonthState,
        availableFromMonth,
        history,
      };
    },

    close() {
      database.close();
    },
  };
}
