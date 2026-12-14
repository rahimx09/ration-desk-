import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  AREAS,
  ITEMS,
  createRationDesk,
  maskCnic,
  type Area,
  type DeskData,
  type Family,
  type Item,
  type MonthlyReport,
  type Status,
} from "./ration-desk";

export type PublicMonthlyReport = Omit<MonthlyReport, "notServed"> & {
  notServed: string[];
};

function getDefaultDatabasePath(): string {
  return process.env.RATION_DESK_DB_PATH
    ? resolve(process.env.RATION_DESK_DB_PATH)
    : resolve(process.cwd(), "data", "ration-desk.sqlite");
}

function readString(row: Record<string, unknown>, column: string): string {
  const value = row[column];
  if (typeof value !== "string") {
    throw new Error(`Invalid ${column} value in report database.`);
  }
  return value;
}

function readInteger(row: Record<string, unknown>, column: string): number {
  const value = row[column];
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`Invalid ${column} value in report database.`);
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
    throw new Error("Invalid area value in report database.");
  }
  if (status !== "eligible" && status !== "review" && status !== "not_eligible") {
    throw new Error("Invalid status value in report database.");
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

export function createReportStore(databasePath = getDefaultDatabasePath()): {
  getMonthlyReport(month: string): PublicMonthlyReport;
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
  database.exec(`
    CREATE TABLE IF NOT EXISTS stock (
      item TEXT PRIMARY KEY,
      quantity INTEGER NOT NULL CHECK (
        typeof(quantity) = 'integer'
        AND quantity >= 0
      )
    )
  `);
  database.exec(`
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
    )
  `);

  return {
    getMonthlyReport(month) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        throw new RangeError("Month must be in YYYY-MM format.");
      }

      const familyRows = database
        .prepare(
          "SELECT name, cnic, phone, area, members, income, status FROM families ORDER BY id",
        )
        .all();
      const families = familyRows.map((row) => readFamily(row));

      const stock = {
        flour: 0,
        rice: 0,
        sugar: 0,
        oil: 0,
        daal: 0,
      } satisfies Record<Item, number>;
      const stockRows = database.prepare("SELECT item, quantity FROM stock").all();
      for (const row of stockRows) {
        const item = readString(row, "item");
        if (!ITEMS.includes(item as Item)) {
          throw new Error("Invalid item value in report database.");
        }
        stock[item as Item] = readInteger(row, "quantity");
      }

      const distributionRows = database
        .prepare(
          "SELECT cnic, distribution_date, slip, flour, rice, sugar, oil, daal FROM distributions ORDER BY id",
        )
        .all();
      const distributions = distributionRows.map((row) => ({
        cnic: readString(row, "cnic"),
        date: readString(row, "distribution_date"),
        slip: readString(row, "slip"),
        package: {
          flour: readInteger(row, "flour"),
          rice: readInteger(row, "rice"),
          sugar: readInteger(row, "sugar"),
          oil: readInteger(row, "oil"),
          daal: readInteger(row, "daal"),
        },
      }));

      const saved: DeskData = {
        families,
        stock,
        distributions,
        nextSlip: distributions.length + 1,
      };
      const report = createRationDesk(saved).getMonthlyReport(month);
      return {
        ...report,
        notServed: report.notServed.map((cnic) => maskCnic(cnic)),
      };
    },

    close() {
      database.close();
    },
  };
}
