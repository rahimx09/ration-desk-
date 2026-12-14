import { existsSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createStockStore } from "../../lib/stock-store";

describe("stock SQLite persistence", () => {
  it("initializes stock at zero and persists additions after reopening", () => {
    const databasePath = join(tmpdir(), `ration-desk-stock-${randomUUID()}.sqlite`);
    let store = createStockStore(databasePath);

    try {
      expect(store.getStock()).toEqual({
        flour: 0,
        rice: 0,
        sugar: 0,
        oil: 0,
        daal: 0,
      });
      expect(store.addStock("rice", 12)).toEqual({
        ok: true,
        stock: { flour: 0, rice: 12, sugar: 0, oil: 0, daal: 0 },
      });
      store.close();

      store = createStockStore(databasePath);
      expect(store.getStock().rice).toBe(12);
    } finally {
      store.close();
      if (existsSync(databasePath)) {
        unlinkSync(databasePath);
      }
    }
  });

  it("does not persist invalid additions", () => {
    const databasePath = join(tmpdir(), `ration-desk-stock-${randomUUID()}.sqlite`);
    const store = createStockStore(databasePath);

    try {
      expect(store.addStock("daal", 0)).toMatchObject({ ok: false });
      expect(store.addStock("unknown", 10)).toMatchObject({ ok: false });
      expect(store.getStock()).toEqual({
        flour: 0,
        rice: 0,
        sugar: 0,
        oil: 0,
        daal: 0,
      });
      expect(store.getLowStockItems()).toEqual([
        "flour",
        "rice",
        "sugar",
        "oil",
        "daal",
      ]);
    } finally {
      store.close();
      if (existsSync(databasePath)) {
        unlinkSync(databasePath);
      }
    }
  });
});
