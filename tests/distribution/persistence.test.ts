import { existsSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createFamilyStore } from "../../lib/family-store";
import { createStockStore } from "../../lib/stock-store";
import { createDistributionStore } from "../../lib/distribution-store";

describe("distribution SQLite persistence", () => {
  function prepareFamilyAndStock(databasePath: string) {
    const familyStore = createFamilyStore(databasePath);
    const registration = familyStore.register({
      name: "Made-up Persistent Family",
      cnic: "42101-2000001-1",
      phone: "03001234567",
      area: "Lyari",
      members: 4,
      income: 32000,
    });
    familyStore.close();
    expect(registration).toMatchObject({ ok: true, status: "eligible" });

    const stockStore = createStockStore(databasePath);
    for (const [item, quantity] of [
      ["flour", 20],
      ["rice", 10],
      ["sugar", 4],
      ["oil", 4],
      ["daal", 4],
    ] as const) {
      expect(stockStore.add(item, quantity).ok).toBe(true);
    }
    return stockStore;
  }

  it("persists distribution and stock changes and restores the slip sequence", () => {
    const databasePath = join(tmpdir(), `ration-desk-distribution-${randomUUID()}.sqlite`);
    let stockStore = prepareFamilyAndStock(databasePath);

    try {
      stockStore.close();
      let distributionStore = createDistributionStore(databasePath);
      expect(distributionStore.distribute("42101-2000001-1", "2026-12-14")).toEqual({
        ok: true,
        slip: "RD-000001",
        package: { flour: 10, rice: 5, sugar: 2, oil: 2, daal: 2 },
        maskedCnic: "42101-*******-1",
      });
      distributionStore.close();

      stockStore = createStockStore(databasePath);
      expect(stockStore.getStock()).toEqual({
        flour: 10,
        rice: 5,
        sugar: 2,
        oil: 2,
        daal: 2,
      });
      stockStore.close();

      distributionStore = createDistributionStore(databasePath);
      expect(distributionStore.distribute("42101-2000001-1", "2026-12-31")).toEqual({
        ok: false,
        error: "This family has already received ration this month.",
      });
      distributionStore.close();
    } finally {
      if (existsSync(databasePath)) {
        unlinkSync(databasePath);
      }
    }
  });

  it("rolls back an insufficient-stock distribution", () => {
    const databasePath = join(tmpdir(), `ration-desk-distribution-${randomUUID()}.sqlite`);
    const familyStore = createFamilyStore(databasePath);
    expect(familyStore.register({
      name: "Made-up Insufficient Family",
      cnic: "42101-2000002-2",
      phone: "03001234567",
      area: "Lyari",
      members: 4,
      income: 32000,
    })).toMatchObject({ ok: true, status: "eligible" });
    familyStore.close();
    const stockStore = createStockStore(databasePath);

    try {
      const distributionStore = createDistributionStore(databasePath);
      expect(distributionStore.distribute("42101-2000002-2", "2026-12-14")).toEqual({
        ok: false,
        error: "Not enough flour in stock to prepare this family's package.",
      });
      distributionStore.close();

      expect(stockStore.getStock()).toEqual({
        flour: 0,
        rice: 0,
        sugar: 0,
        oil: 0,
        daal: 0,
      });

      const reopenedStock = createStockStore(databasePath);
      expect(reopenedStock.getStock()).toEqual({
        flour: 0,
        rice: 0,
        sugar: 0,
        oil: 0,
        daal: 0,
      });
      reopenedStock.close();
      stockStore.close();
    } finally {
      if (existsSync(databasePath)) {
        unlinkSync(databasePath);
      }
    }
  });

  it("unregistered CNIC and invalid dates make no saved changes", () => {
    const databasePath = join(tmpdir(), `ration-desk-distribution-${randomUUID()}.sqlite`);
    const stockStore = prepareFamilyAndStock(databasePath);
    const distributionStore = createDistributionStore(databasePath);

    try {
      expect(distributionStore.distribute("42101-2999999-9", "2026-12-14")).toEqual({
        ok: false,
        error: "This CNIC is not registered.",
      });
      expect(distributionStore.distribute("42101-2000001-1", "2026-12-32")).toEqual({
        ok: false,
        error: "Distribution date must be a valid date in YYYY-MM-DD format.",
      });
      stockStore.close();
    } finally {
      distributionStore.close();
      if (existsSync(databasePath)) {
        unlinkSync(databasePath);
      }
    }
  });
});
