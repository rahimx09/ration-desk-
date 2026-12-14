import { existsSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createFamilyStore } from "../../lib/family-store";
import { createStockStore } from "../../lib/stock-store";
import { createDistributionStore } from "../../lib/distribution-store";
import { createReportStore } from "../../lib/report-store";

describe("monthly report SQLite persistence", () => {
  it("reads persisted distribution totals and masks unserved CNIC values", () => {
    const databasePath = join(tmpdir(), `ration-desk-report-${randomUUID()}.sqlite`);
    const familyStore = createFamilyStore(databasePath);
    expect(familyStore.register({
      name: "Made-up Persisted Family",
      cnic: "42101-3000010-1",
      phone: "03001234567",
      area: "Lyari",
      members: 4,
      income: 32000,
    })).toMatchObject({ ok: true, status: "eligible" });
    familyStore.register({
      name: "Made-up Not Served Family",
      cnic: "42101-3000011-1",
      phone: "03001234567",
      area: "Malir",
      members: 2,
      income: 16000,
    });
    familyStore.close();

    const stockStore = createStockStore(databasePath);
    for (const [item, quantity] of [
      ["flour", 10],
      ["rice", 5],
      ["sugar", 2],
      ["oil", 2],
      ["daal", 2],
    ] as const) {
      stockStore.add(item, quantity);
    }
    stockStore.close();

    const distributionStore = createDistributionStore(databasePath);
    expect(distributionStore.distribute("42101-3000010-1", "2026-12-14")).toMatchObject({
      ok: true,
    });
    distributionStore.close();

    const reportStore = createReportStore(databasePath);
    try {
      expect(reportStore.getMonthlyReport("2026-12")).toEqual({
        familiesServed: 1,
        byArea: {
          "Naya Nazimabad": 0,
          Orangi: 0,
          Korangi: 0,
          Lyari: 1,
          Malir: 0,
        },
        stockUsed: { flour: 10, rice: 5, sugar: 2, oil: 2, daal: 2 },
        notServed: ["42101-*******-1"],
      });
    } finally {
      reportStore.close();
      if (existsSync(databasePath)) {
        unlinkSync(databasePath);
      }
    }
  });

  it("rejects invalid month input", () => {
    const databasePath = join(tmpdir(), `ration-desk-report-${randomUUID()}.sqlite`);
    const store = createReportStore(databasePath);
    try {
      expect(() => store.getMonthlyReport("2026-13")).toThrow(
        "Month must be in YYYY-MM format.",
      );
    } finally {
      store.close();
      if (existsSync(databasePath)) {
        unlinkSync(databasePath);
      }
    }
  });
});
