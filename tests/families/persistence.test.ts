import { existsSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createFamilyStore } from "../../lib/family-store";
import type { FamilyInput } from "../../lib/ration-desk";

const sampleFamily: FamilyInput = {
  name: "Made-up Family",
  cnic: "42101-1234567-8",
  phone: "03001234567",
  area: "Lyari",
  members: 3,
  income: 24000,
};

describe("family SQLite persistence", () => {
  it("persists registrations and rejects a duplicate after reopening the database", () => {
    const databasePath = join(tmpdir(), `ration-desk-${randomUUID()}.sqlite`);
    let store = createFamilyStore(databasePath);

    try {
      expect(store.register(sampleFamily)).toEqual({
        ok: true,
        status: "eligible",
        maskedCnic: "42101-*******-8",
      });
      store.close();

      store = createFamilyStore(databasePath);
      expect(store.register(sampleFamily)).toEqual({
        ok: false,
        error: "This CNIC is already registered.",
      });
    } finally {
      store.close();
      if (existsSync(databasePath)) {
        unlinkSync(databasePath);
      }
    }
  });

  it("does not save invalid input, leaving the same CNIC available for correction", () => {
    const databasePath = join(tmpdir(), `ration-desk-${randomUUID()}.sqlite`);
    const store = createFamilyStore(databasePath);

    try {
      expect(store.register({ ...sampleFamily, phone: "invalid" })).toMatchObject({
        ok: false,
      });
      expect(store.register(sampleFamily)).toMatchObject({ ok: true });
    } finally {
      store.close();
      if (existsSync(databasePath)) {
        unlinkSync(databasePath);
      }
    }
  });
});
