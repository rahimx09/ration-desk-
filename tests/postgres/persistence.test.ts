import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ensurePostgresSchema,
  getPostgresPool,
} from "../../lib/postgres-database";
import { ensureAuthSchema } from "../../lib/auth";
import { createPostgresAuthzStore } from "../../lib/postgres-authz-store";
import { createPostgresDistributionStore } from "../../lib/postgres-distribution-store";
import { createPostgresFamilyStatusStore } from "../../lib/postgres-family-status-store";
import { createPostgresFamilyStore } from "../../lib/postgres-family-store";
import { createPostgresReportStore } from "../../lib/postgres-report-store";
import { createPostgresReviewStore } from "../../lib/postgres-review-store";
import { createPostgresStockStore } from "../../lib/postgres-stock-store";

const testDatabaseUrl = process.env.RATION_DESK_POSTGRES_TEST_DATABASE_URL;
const testMigrationDatabaseUrl = process.env.RATION_DESK_POSTGRES_TEST_MIGRATION_DATABASE_URL;
const confirmation = "I_CONFIRM_ISOLATED_POSTGRES_TEST_DATABASE";

if (testDatabaseUrl && process.env.RATION_DESK_POSTGRES_TEST_CONFIRMATION !== confirmation) {
  throw new Error(
    "Set RATION_DESK_POSTGRES_TEST_CONFIRMATION only after verifying the configured database is isolated and disposable.",
  );
}

if (testDatabaseUrl && !testMigrationDatabaseUrl) {
  throw new Error(
    "Set RATION_DESK_POSTGRES_TEST_MIGRATION_DATABASE_URL to the direct connection string.",
  );
}

if (testDatabaseUrl) {
  process.env.DATABASE_URL = testDatabaseUrl;
  process.env.DATABASE_URL_UNPOOLED = testMigrationDatabaseUrl;
}

const describePostgres = testDatabaseUrl ? describe : describe.skip;
const familyCnics: string[] = [];
const accountIds: string[] = [];
let schemaReady = false;

function fakeCnic(): string {
  const serial = String(randomInt(0, 10_000_000)).padStart(7, "0");
  return `99999-${serial}-${randomInt(0, 10)}`;
}

function fakeFamily(cnic: string, income = 32_000) {
  return {
    name: `Postgres Test Family ${randomUUID().slice(0, 8)}`,
    cnic,
    phone: "03001234567",
    area: "Lyari",
    members: 4,
    income,
  };
}

describePostgres("PostgreSQL application persistence", () => {
  beforeAll(async () => {
    await ensureAuthSchema();
    await ensurePostgresSchema();

    const pool = getPostgresPool();
    const { rows } = await pool.query(`
      SELECT
        (SELECT COUNT(*)::int FROM families) AS families,
        (SELECT COUNT(*)::int FROM distributions) AS distributions,
        (SELECT COUNT(*)::int FROM app_accounts) AS app_accounts,
        (SELECT COUNT(*)::int FROM family_review_decisions) AS review_decisions,
        (SELECT COALESCE(SUM(quantity), 0)::int FROM stock) AS stock_quantity
    `);
    const state = rows[0];
    if (
      state.families !== 0 ||
      state.distributions !== 0 ||
      state.app_accounts !== 0 ||
      state.review_decisions !== 0 ||
      state.stock_quantity !== 0
    ) {
      throw new Error(
        "PostgreSQL integration tests require an empty, isolated database with zero stock.",
      );
    }
    schemaReady = true;
  }, 60_000);

  afterAll(async () => {
    if (testDatabaseUrl) {
      const pool = getPostgresPool();
      try {
        if (schemaReady) {
          await pool.query(
            "DELETE FROM app_accounts WHERE user_id = ANY($1::text[])",
            [accountIds],
          );
          await pool.query(
            "DELETE FROM family_review_decisions WHERE family_cnic = ANY($1::text[])",
            [familyCnics],
          );
          await pool.query(
            "DELETE FROM distributions WHERE cnic = ANY($1::text[])",
            [familyCnics],
          );
          await pool.query(
            "DELETE FROM families WHERE cnic = ANY($1::text[])",
            [familyCnics],
          );
          await pool.query("UPDATE stock SET quantity = 0");
        }
      } finally {
        await pool.end();
      }
    }
  }, 30_000);

  it("initializes schemas, persists role and family data, and keeps distribution writes atomic", async () => {
    await ensureAuthSchema();
    await ensureAuthSchema();
    await ensurePostgresSchema();
    await ensurePostgresSchema();

    const familyStore = createPostgresFamilyStore();
    const stockStore = createPostgresStockStore();
    const distributionStore = createPostgresDistributionStore();
    const reportStore = createPostgresReportStore();
    const reviewStore = createPostgresReviewStore();
    const familyStatusStore = createPostgresFamilyStatusStore();
    const authzStore = createPostgresAuthzStore();

    const eligibleCnic = fakeCnic();
    const unservedCnic = fakeCnic();
    const reviewCnic = fakeCnic();
    familyCnics.push(eligibleCnic, unservedCnic, reviewCnic);

    expect(await familyStore.register(fakeFamily(eligibleCnic))).toMatchObject({
      ok: true,
      status: "eligible",
    });
    expect(await familyStore.register(fakeFamily(eligibleCnic))).toMatchObject({
      ok: false,
      error: "This CNIC is already registered.",
    });
    expect(await familyStore.register(fakeFamily(unservedCnic))).toMatchObject({
      ok: true,
      status: "eligible",
    });
    expect(await familyStore.register(fakeFamily(reviewCnic, 32_004))).toMatchObject({
      ok: true,
      status: "review",
    });

    const familyAccountId = `postgres-test-${randomUUID()}`;
    accountIds.push(familyAccountId);
    await authzStore.createAccount({
      userId: familyAccountId,
      role: "family",
      familyCnic: eligibleCnic,
      mustChangePassword: false,
      isBootstrap: false,
    }, "postgres-test-supervisor");
    expect(await authzStore.getAccount(familyAccountId)).toMatchObject({
      role: "family",
      familyCnic: eligibleCnic,
      mustChangePassword: false,
    });
    expect(await authzStore.hasFamilyAccount(eligibleCnic)).toBe(true);

    const packageStock = {
      flour: 10,
      rice: 5,
      sugar: 2,
      oil: 2,
      daal: 2,
    } as const;
    for (const [item, quantity] of Object.entries(packageStock)) {
      expect((await stockStore.add(item, quantity)).ok).toBe(true);
    }

    const distribution = await distributionStore.distribute(eligibleCnic, "2099-01-15");
    expect(distribution).toMatchObject({
      ok: true,
      package: packageStock,
    });
    expect((await distributionStore.distribute(eligibleCnic, "2099-01-20"))).toMatchObject({
      ok: false,
      error: "This family has already received ration this month.",
    });

    const status = await familyStatusStore.getStatus(
      eligibleCnic,
      new Date("2099-01-20T12:00:00.000Z"),
    );
    expect(status).toMatchObject({
      maskedCnic: `99999-*******-${eligibleCnic.slice(-1)}`,
      currentMonthState: "received",
      availableFromMonth: "2099-02",
      history: [{ month: "2099-01" }],
    });
    expect(JSON.stringify(status)).not.toContain(eligibleCnic);

    const report = await reportStore.getMonthlyReport("2099-01");
    expect(report.familiesServed).toBe(1);
    expect(report.byArea.Lyari).toBe(1);
    expect(report.stockUsed).toEqual(packageStock);
    expect(report.notServed).toContain(
      `99999-*******-${unservedCnic.slice(-1)}`,
    );

    expect(await familyStatusStore.getStatus(
      reviewCnic,
      new Date("2099-01-20T12:00:00.000Z"),
    )).toMatchObject({
      status: "review",
      currentMonthState: "pending_review",
      availableFromMonth: null,
    });
    const pending = await reviewStore.getPendingReviews();
    const review = pending.find((item) => item.maskedCnic.endsWith(reviewCnic.slice(-1)));
    expect(review).toBeDefined();
    expect(await reviewStore.decide(review!.familyId, "approve", "", "postgres-test-supervisor"))
      .toMatchObject({ ok: true, status: "eligible" });
    expect(await familyStatusStore.getStatus(
      reviewCnic,
      new Date("2099-01-20T12:00:00.000Z"),
    )).toMatchObject({
      status: "eligible",
      currentMonthState: "available",
      availableFromMonth: "2099-01",
    });

    expect(await distributionStore.distribute(unservedCnic, "2099-01-16")).toMatchObject({
      ok: false,
      error: "Not enough flour in stock to prepare this family's package.",
    });
    expect(await stockStore.getStock()).toEqual({
      flour: 0,
      rice: 0,
      sugar: 0,
      oil: 0,
      daal: 0,
    });

    for (const [item, quantity] of Object.entries(packageStock)) {
      expect((await stockStore.add(item, quantity)).ok).toBe(true);
    }
    const concurrentResults = await Promise.all([
      distributionStore.distribute(unservedCnic, "2099-02-01"),
      distributionStore.distribute(unservedCnic, "2099-02-01"),
    ]);
    expect(concurrentResults.filter((result) => result.ok)).toHaveLength(1);
    expect(concurrentResults.filter((result) => !result.ok)).toHaveLength(1);
    expect(await stockStore.getStock()).toEqual({
      flour: 0,
      rice: 0,
      sugar: 0,
      oil: 0,
      daal: 0,
    });
  }, 60_000);
});
