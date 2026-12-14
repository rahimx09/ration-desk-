import {
  ITEMS,
  createRationDesk,
  type DeskData,
  type Item,
  type Result,
} from "./ration-desk";
import { ensurePostgresSchema, withPostgresRead, withPostgresTransaction } from "./postgres-database";
import { readDatabaseInteger, readDatabaseString } from "./postgres-records";

export type StockView = Result<{ stock: Record<Item, number> }>;

function isItem(value: string): value is Item {
  return ITEMS.some((item) => item === value);
}

function readStock(rows: Array<Record<string, unknown>>): Record<Item, number> {
  const stock = {
    flour: 0,
    rice: 0,
    sugar: 0,
    oil: 0,
    daal: 0,
  } satisfies Record<Item, number>;
  const seen = new Set<Item>();
  for (const row of rows) {
    const item = readDatabaseString(row, "item");
    if (!isItem(item)) {
      throw new Error("Invalid item value in stock database.");
    }
    stock[item] = readDatabaseInteger(row, "quantity");
    seen.add(item);
  }
  for (const item of ITEMS) {
    if (!seen.has(item)) {
      throw new Error(`Missing ${item} stock in stock database.`);
    }
  }
  return stock;
}

export function createPostgresStockStore() {
  return {
    async addStock(item: string, quantity: number): Promise<StockView> {
      await ensurePostgresSchema();
      return withPostgresTransaction("stock.update", async (client) => {
        const { rows } = await client.query(
          "SELECT item, quantity FROM stock ORDER BY item FOR UPDATE",
        );
        const currentStock = readStock(rows);
        const desk = createRationDesk({ stock: currentStock } as DeskData);
        const result = desk.addStock(item, quantity);
        if (!result.ok) {
          return result;
        }

        const updatedStock = desk.getStock();
        for (const stockItem of ITEMS) {
          await client.query(
            "UPDATE stock SET quantity = $1 WHERE item = $2",
            [updatedStock[stockItem], stockItem],
          );
        }
        return { ok: true, stock: updatedStock };
      });
    },

    add(item: string, quantity: number): Promise<StockView> {
      return this.addStock(item, quantity);
    },

    async getStock(): Promise<Record<Item, number>> {
      await ensurePostgresSchema();
      return withPostgresRead("stock.read", async (client) => {
        const { rows } = await client.query("SELECT item, quantity FROM stock");
        return readStock(rows);
      });
    },

    async getLowStockItems(): Promise<Item[]> {
      const desk = createRationDesk({ stock: await this.getStock() } as DeskData);
      return desk.getLowStockItems();
    },
  };
}
