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
  type Result,
  type Status,
} from "./ration-desk";

type DistributionSuccess = {
  slip: string;
  package: Record<Item, number>;
  maskedCnic: string;
};

type DistributionView = Result<DistributionSuccess>;

type DistributionRecord = {
  cnic: string;
  date: string;
  slip: string;
  package: Record<Item, number>;
};

function getDefaultDatabasePath(): string {
  return process.env.RATION_DESK_DB_PATH
    ? resolve(process.env.RATION_DESK_DB_PATH)
    : resolve(process.cwd(), "data", "ration-desk.sqlite");
}

function readString(row: Record<string, unknown>, column: string): string {
  const value = row[column];
  if (typeof value !== "string") {
    throw new Error(`Invalid ${column} value in distribution database.`);
  }
  return value;
}

function readInteger(row: Record<string, unknown>, column: string): number {
  const value = row[column];
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`Invalid ${column} value in distribution database.`);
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
    throw new Error("Invalid area value in distribution database.");
  }
  if (status !== "eligible" && status !== "review" && status !== "not_eligible") {
    throw new Error("Invalid status value in distribution database.");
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

function readSlipNumber(slip: string): number {
  const match = /^RD-(\d+)$/u.exec(slip);
  if (!match) {
    throw new Error("Invalid saved slip number.");
  }

  const number = Number(match[1]);
  if (!Number.isSafeInteger(number) || number < 1) {
    throw new Error("Invalid saved slip number.");
  }
  return number;
}

export function createDistributionStore(databasePath = getDefaultDatabasePath()): {
  distribute(cnic: string, date: string): DistributionView;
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

  for (const item of ITEMS) {
    database
      .prepare("INSERT OR IGNORE INTO stock (item, quantity) VALUES (?, 0)")
      .run(item);
  }

  function readFamilies(): Family[] {
    const rows = database
      .prepare(
        "SELECT name, cnic, phone, area, members, income, status FROM families ORDER BY id",
      )
      .all();
    return rows.map((row) => readFamily(row));
  }

  function readStock(): Record<Item, number> {
    const rows = database.prepare("SELECT item, quantity FROM stock").all();
    const stock = {
      flour: 0,
      rice: 0,
      sugar: 0,
      oil: 0,
      daal: 0,
    } satisfies Record<Item, number>;

    for (const row of rows) {
      const item = readString(row, "item");
      if (!ITEMS.includes(item as Item)) {
        throw new Error("Invalid item value in distribution database.");
      }
      stock[item as Item] = readInteger(row, "quantity");
    }

    for (const item of ITEMS) {
      if (!(item in stock)) {
        throw new Error(`Missing ${item} stock in distribution database.`);
      }
    }
    return stock;
  }

  function readDistributions(): DistributionRecord[] {
    const rows = database
      .prepare(
        "SELECT cnic, distribution_date, slip, flour, rice, sugar, oil, daal FROM distributions ORDER BY id",
      )
      .all();

    return rows.map((row) => ({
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
  }

  function readNextSlip(distributions: DistributionRecord[]): number {
    if (distributions.length === 0) {
      return 1;
    }
    const highest = distributions.reduce(
      (current, distribution) => Math.max(current, readSlipNumber(distribution.slip)),
      0,
    );
    if (highest === Number.MAX_SAFE_INTEGER) {
      throw new Error("Saved slip sequence is too large.");
    }
    return highest + 1;
  }

  return {
    distribute(cnic, date) {
      database.exec("BEGIN IMMEDIATE");
      let transactionOpen = true;

      try {
        const distributions = readDistributions();
        const saved: DeskData = {
          families: readFamilies(),
          stock: readStock(),
          distributions,
          nextSlip: readNextSlip(distributions),
        };
        const desk = createRationDesk(saved);
        const result = desk.distribute(cnic, date);

        if (!result.ok) {
          database.exec("ROLLBACK");
          transactionOpen = false;
          return result;
        }

        const month = date.slice(0, 7);
        database
          .prepare(`
            INSERT INTO distributions (
              cnic, distribution_date, distribution_month, slip,
              flour, rice, sugar, oil, daal
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            cnic,
            date,
            month,
            result.slip,
            result.package.flour,
            result.package.rice,
            result.package.sugar,
            result.package.oil,
            result.package.daal,
          );

        const stock = desk.getStock();
        const update = database.prepare(
          "UPDATE stock SET quantity = ? WHERE item = ?",
        );
        for (const item of ITEMS) {
          update.run(stock[item], item);
        }

        database.exec("COMMIT");
        transactionOpen = false;
        return {
          ok: true,
          slip: result.slip,
          package: { ...result.package },
          maskedCnic: maskCnic(cnic),
        };
      } catch (error) {
        if (transactionOpen) {
          database.exec("ROLLBACK");
        }
        if (
          error instanceof Error &&
          error.message.includes("UNIQUE constraint failed: distributions.cnic")
        ) {
          return { ok: false, error: "This family has already received ration this month." };
        }
        throw error;
      }
    },

    close() {
      database.close();
    },
  };
}
