import { existsSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createFamilyStore } from "../../lib/family-store";
import { createAuthzStore } from "../../lib/authz-store";

describe("application account authorization data", () => {
  it("stores roles and links a family account to a registered record only once", () => {
    const databasePath = join(tmpdir(), `ration-desk-authz-${randomUUID()}.sqlite`);
    const familyStore = createFamilyStore(databasePath);
    familyStore.register({
      name: "Made-up Linked Family",
      cnic: "42101-4000001-1",
      phone: "03001234567",
      area: "Lyari",
      members: 4,
      income: 32000,
    });
    familyStore.close();

    const store = createAuthzStore(databasePath);
    try {
      store.initialize();
      expect(store.getFamilyForLink("42101-4000001-1")).toEqual({
        name: "Made-up Linked Family",
        maskedCnic: "42101-*******-1",
        status: "eligible",
      });
      store.createAccount(
        {
          userId: "fake-family-user-1",
          role: "family",
          familyCnic: "42101-4000001-1",
          mustChangePassword: true,
          isBootstrap: false,
        },
        "fake-supervisor-user",
      );
      expect(store.hasFamilyAccount("42101-4000001-1")).toBe(true);
      expect(store.getAccount("fake-family-user-1")).toMatchObject({
        role: "family",
        familyCnic: "42101-4000001-1",
        mustChangePassword: true,
      });
      expect(() => store.createAccount(
        {
          userId: "fake-family-user-2",
          role: "family",
          familyCnic: "42101-4000001-1",
          mustChangePassword: true,
          isBootstrap: false,
        },
        "fake-supervisor-user",
      )).toThrow();
    } finally {
      store.close();
      if (existsSync(databasePath)) {
        unlinkSync(databasePath);
      }
    }
  });

  it("requires the password-change flag to be cleared by the server-side flow", () => {
    const databasePath = join(tmpdir(), `ration-desk-authz-${randomUUID()}.sqlite`);
    const store = createAuthzStore(databasePath);
    try {
      store.initialize();
      store.createAccount(
        {
          userId: "fake-volunteer-user",
          role: "volunteer",
          familyCnic: null,
          mustChangePassword: true,
          isBootstrap: false,
        },
        "fake-management-user",
      );
      expect(store.getAccount("fake-volunteer-user")?.mustChangePassword).toBe(true);
      store.setPasswordChanged("fake-volunteer-user");
      expect(store.getAccount("fake-volunteer-user")?.mustChangePassword).toBe(false);
    } finally {
      store.close();
      if (existsSync(databasePath)) {
        unlinkSync(databasePath);
      }
    }
  });

  it("allows only one bootstrapped management account and rejects inconsistent role links", () => {
    const databasePath = join(tmpdir(), `ration-desk-authz-${randomUUID()}.sqlite`);
    const store = createAuthzStore(databasePath);
    try {
      store.initialize();
      store.createAccount(
        {
          userId: "fake-bootstrap-management-1",
          role: "management",
          familyCnic: null,
          mustChangePassword: false,
          isBootstrap: true,
        },
        null,
      );
      expect(store.hasManagementAccount()).toBe(true);
      expect(() => store.createAccount(
        {
          userId: "fake-bootstrap-management-2",
          role: "management",
          familyCnic: null,
          mustChangePassword: false,
          isBootstrap: true,
        },
        null,
      )).toThrow();
      expect(() => store.createAccount(
        {
          userId: "fake-invalid-family-link",
          role: "volunteer",
          familyCnic: "42101-4000001-1",
          mustChangePassword: true,
          isBootstrap: false,
        },
        null,
      )).toThrow("Family accounts must link to exactly one registered family.");
    } finally {
      store.close();
      if (existsSync(databasePath)) {
        unlinkSync(databasePath);
      }
    }
  });
});
