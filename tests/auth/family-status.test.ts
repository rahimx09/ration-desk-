import { existsSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createFamilyStore } from "../../lib/family-store";
import { createStockStore } from "../../lib/stock-store";
import { createDistributionStore } from "../../lib/distribution-store";
import { createFamilyStatusStore } from "../../lib/family-status-store";

describe("family status data isolation", () => {
  it("returns only the selected family's masked status and distribution history", () => {
    const databasePath = join(tmpdir(), `ration-desk-family-status-${randomUUID()}.sqlite`);
    const familyStore = createFamilyStore(databasePath);
    familyStore.register({
      name: "Made-up Family One",
      cnic: "42101-4100001-1",
      phone: "03001234567",
      area: "Lyari",
      members: 4,
      income: 32000,
    });
    familyStore.register({
      name: "Made-up Family Two",
      cnic: "42101-4100002-2",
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
    distributionStore.distribute("42101-4100001-1", "2026-12-10");
    distributionStore.close();

    const statusStore = createFamilyStatusStore(databasePath);
    try {
      const familyOne = statusStore.getStatus(
        "42101-4100001-1",
        new Date("2026-12-14T12:00:00.000Z"),
      );
      expect(familyOne).toMatchObject({
        name: "Made-up Family One",
        maskedCnic: "42101-*******-1",
        status: "eligible",
        currentMonth: "2026-12",
        currentMonthState: "received",
        availableFromMonth: "2027-01",
        history: [{ month: "2026-12", slip: "RD-000001" }],
      });
      expect(JSON.stringify(familyOne)).not.toContain("42101-4100001-1");

      expect(statusStore.getStatus("42101-4999999-9")).toBeUndefined();
      expect(JSON.stringify(familyOne)).not.toContain("Made-up Family Two");
    } finally {
      statusStore.close();
      if (existsSync(databasePath)) {
        unlinkSync(databasePath);
      }
    }
  });

  it("does not claim availability for review or not-eligible families", () => {
    const databasePath = join(tmpdir(), `ration-desk-family-status-${randomUUID()}.sqlite`);
    const familyStore = createFamilyStore(databasePath);
    familyStore.register({
      name: "Made-up Review Family",
      cnic: "42101-4100003-3",
      phone: "03001234567",
      area: "Orangi",
      members: 4,
      income: 32001,
    });
    familyStore.close();

    const statusStore = createFamilyStatusStore(databasePath);
    try {
      expect(
        statusStore.getStatus("42101-4100003-3", new Date("2026-12-14T00:00:00.000Z")),
      ).toMatchObject({
        status: "review",
        currentMonthState: "pending_review",
        availableFromMonth: null,
      });
    } finally {
      statusStore.close();
      if (existsSync(databasePath)) {
        unlinkSync(databasePath);
      }
    }
  });
});
