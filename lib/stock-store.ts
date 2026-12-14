import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  ITEMS,
  createRationDesk,
  type Item,
  type Result,
  type DeskData,
} from "./ration-desk";

export type StockView = Result<{ stock: Record<Item, number> }>;

function getDefaultDatabasePath(): string {
  return process.env.RATION_DESK_DB_PATH
    ? resolve(process.env.RATION_DESK_DB_PATH)
    : resolve(process.cwd(), "data", "ration-desk.sqlite");
}

function readItem(row: Record<string, unknown>, column: string): string {
  const value = row[column];
  if (typeof value !== "string") {
    throw new Error(`Invalid ${column} value in stock database.`);
  }
  return value;
}

function readQuantity(row: Record<string, unknown>, column: string): number {
  const value = row[column];
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`Invalid ${column} value in stock database.`);
  }
  return value;
}

function isItem(value: string): value is Item {
  return ITEMS.some((item) => item === value);
}

export function createStockStore(databasePath = getDefaultDatabasePath()): {
  addStock(item: string, quantity: number): StockView;
  add(item: string, quantity: number): StockView;
  getStock(): Record<Item, number>;
  getLowStockItems(): Item[];
  close(): void;
} {
  const resolvedPath = databasePath === ":memory:" ? ":memory:" : resolve(databasePath);
  if (resolvedPath !== ":memory:") {
    mkdirSync(dirname(resolvedPath), { recursive: true });
  }

  const database = new DatabaseSync(resolvedPath);
  database.exec(`
    CREATE TABLE IF NOT EXISTS stock (
      item TEXT PRIMARY KEY,
      quantity INTEGER NOT NULL CHECK (
        typeof(quantity) = 'integer'
        AND quantity >= 0
      )
    )
  `);

  for (const item of ITEMS) {
    database
      .prepare("INSERT OR IGNORE INTO stock (item, quantity) VALUES (?, 0)")
      .run(item);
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
      const item = readItem(row, "item");
      if (!isItem(item)) {
        throw new Error("Invalid item value in stock database.");
      }
      stock[item] = readQuantity(row, "quantity");
    }

    for (const item of ITEMS) {
      if (!(item in stock)) {
        throw new Error(`Missing ${item} stock in stock database.`);
      }
    }
    return stock;
  }

  function addStock(item: string, quantity: number): StockView {
    database.exec("BEGIN IMMEDIATE");
    let transactionOpen = true;

    try {
      const desk = createRationDesk({ stock: readStock() } as DeskData);
      const result = desk.addStock(item, quantity);

      if (!result.ok) {
        database.exec("ROLLBACK");
        transactionOpen = false;
        return result;
      }

      const stock = desk.getStock();
      const update = database.prepare(
        "UPDATE stock SET quantity = ? WHERE item = ?",
      );
      for (const stockItem of ITEMS) {
        update.run(stock[stockItem], stockItem);
      }

      database.exec("COMMIT");
      transactionOpen = false;
      return { ok: true, stock };
    } catch (error) {
      if (transactionOpen) {
        database.exec("ROLLBACK");
      }
      throw error;
    }
  }

  return {
    addStock,
    add: addStock,
    getStock() {
      return readStock();
    },
    getLowStockItems() {
      const desk = createRationDesk({ stock: readStock() } as DeskData);
      return desk.getLowStockItems();
    },
    close() {
      database.close();
    },
  };
}
