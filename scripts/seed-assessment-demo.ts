import { loadEnvConfig } from "@next/env";
import { Pool, type PoolClient } from "pg";
import { ensureAuthSchema, getAuthContext } from "../lib/auth";
import { provisionAccount } from "../lib/account-service";
import { createPostgresAuthzStore } from "../lib/postgres-authz-store";
import { createPostgresDistributionStore } from "../lib/postgres-distribution-store";
import { createPostgresFamilyStore } from "../lib/postgres-family-store";
import { createPostgresStockStore } from "../lib/postgres-stock-store";
import { ensurePostgresSchema, getPostgresPool } from "../lib/postgres-database";
import { isAssessmentDatabaseUrlPair } from "./assessment-demo-target";

const DEMO_BRANCH = "ration-desk-assessment-demo";
const DEMO_DATABASE = "ration_desk_assessment";
const SEED_CONFIRMATION = "SEED_ONLY_THE_ISOLATED_PUBLIC_ASSESSMENT_DATABASE";
const RESET_CONFIRMATION = "I_CONFIRM_RESET_OF_PUBLIC_ASSESSMENT_DEMO";

const demoFamilies = [
  {
    name: "Amina Demo",
    cnic: "42101-9000001-1",
    phone: "03001234567",
    area: "Lyari",
    members: 4,
    income: 32_000,
  },
  {
    name: "Bilal Demo",
    cnic: "42101-9000002-2",
    phone: "03001234568",
    area: "Malir",
    members: 3,
    income: 24_000,
  },
  {
    name: "Sana Demo",
    cnic: "42101-9000003-3",
    phone: "03001234569",
    area: "Korangi",
    members: 4,
    income: 32_004,
  },
  {
    name: "Omar Demo",
    cnic: "42101-9000004-4",
    phone: "03001234570",
    area: "Orangi",
    members: 4,
    income: 48_004,
  },
] as const;

const demoAccounts = [
  {
    name: "Demo Supervisor",
    username: "demo_supervisor",
    password: "DemoSupervisor-Assessment-2026!",
    role: "supervisor",
  },
  {
    name: "Demo Volunteer",
    username: "demo_volunteer",
    password: "DemoVolunteer-Assessment-2026!",
    role: "volunteer",
  },
  {
    name: "Amina Demo",
    username: "demo_family",
    password: "DemoFamily-Assessment-2026!",
    role: "family",
    familyCnic: demoFamilies[0].cnic,
  },
] as const;

const demoUsernames = ["demo_manager", ...demoAccounts.map((account) => account.username)];
const demoCnics = demoFamilies.map((family) => family.cnic);

type DatabaseConnection = Pool | PoolClient;

function requiredEnvironmentValue(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} must be configured before seeding the assessment demo.`);
  }
  return value;
}

function configureAssessmentDatabase(): {
  pooledUrl: string;
  directUrl: string;
  shouldReset: boolean;
} {
  const pooledUrl = requiredEnvironmentValue("ASSESSMENT_DEMO_DATABASE_URL");
  const directUrl = requiredEnvironmentValue("ASSESSMENT_DEMO_DATABASE_URL_UNPOOLED");
  const branch = requiredEnvironmentValue("ASSESSMENT_DEMO_BRANCH");

  if (branch !== DEMO_BRANCH) {
    throw new Error(`ASSESSMENT_DEMO_BRANCH must be ${DEMO_BRANCH}.`);
  }
  if (process.env.ASSESSMENT_DEMO_SEED_CONFIRMATION !== SEED_CONFIRMATION) {
    throw new Error(
      "Set ASSESSMENT_DEMO_SEED_CONFIRMATION only after verifying this is the isolated public demo database.",
    );
  }
  if ((process.env.BETTER_AUTH_SECRET?.length ?? 0) < 32) {
    throw new Error("BETTER_AUTH_SECRET must be configured with at least 32 characters.");
  }

  if (!isAssessmentDatabaseUrlPair(pooledUrl, directUrl, DEMO_DATABASE)) {
    throw new Error(
      "Use the pooled and direct Neon URLs for the same assessment branch.",
    );
  }

  const args = process.argv.slice(2);
  if (args.some((argument) => argument !== "--reset")) {
    throw new Error("Only the optional --reset flag is supported.");
  }
  const shouldReset = args.includes("--reset");
  if (
    shouldReset &&
    process.env.ASSESSMENT_DEMO_RESET_CONFIRMATION !== RESET_CONFIRMATION
  ) {
    throw new Error(
      "Set ASSESSMENT_DEMO_RESET_CONFIRMATION only when you intend to reset the assessment demo.",
    );
  }

  process.env.DATABASE_URL = pooledUrl;
  process.env.DATABASE_URL_UNPOOLED = directUrl;
  process.env.BETTER_AUTH_URL ??= "http://localhost:3000";

  return { pooledUrl, directUrl, shouldReset };
}

async function assertDatabaseTarget(pool: DatabaseConnection): Promise<void> {
  const result = await pool.query("SELECT current_database() AS database_name");
  if (result.rows[0]?.database_name !== DEMO_DATABASE) {
    throw new Error(
      `The configured database must be named ${DEMO_DATABASE}; no data was seeded.`,
    );
  }
}

async function getManagementUserId(pool: DatabaseConnection): Promise<string> {
  const result = await pool.query(`
    SELECT u.id, a.role, a.is_bootstrap, a.must_change_password
    FROM "user" AS u
    JOIN app_accounts AS a ON a.user_id = u.id
    WHERE u.username = $1
  `, ["demo_manager"]);
  const manager = result.rows[0];
  if (
    result.rowCount !== 1 ||
    typeof manager.id !== "string" ||
    manager.role !== "management" ||
    manager.is_bootstrap !== true ||
    manager.must_change_password !== false
  ) {
    throw new Error(
      "Create the permanent demo_manager management account through the protected bootstrap flow before seeding.",
    );
  }
  return manager.id;
}

async function assertOnlyAssessmentData(pool: DatabaseConnection): Promise<void> {
  const usernames = await pool.query(`
    SELECT COUNT(*)::int AS count
    FROM "user"
    WHERE username IS NULL OR NOT (username = ANY($1::text[]))
  `, [demoUsernames]);
  const families = await pool.query(`
    SELECT COUNT(*)::int AS count
    FROM families
    WHERE NOT (cnic = ANY($1::text[]))
  `, [demoCnics]);
  const distributions = await pool.query(`
    SELECT COUNT(*)::int AS count
    FROM distributions
    WHERE NOT (cnic = ANY($1::text[]))
  `, [demoCnics]);
  const reviews = await pool.query(`
    SELECT COUNT(*)::int AS count
    FROM family_review_decisions
    WHERE NOT (family_cnic = ANY($1::text[]))
  `, [demoCnics]);
  const accounts = await pool.query(`
    SELECT COUNT(*)::int AS count
    FROM app_accounts AS a
    LEFT JOIN "user" AS u ON u.id = a.user_id
    WHERE u.id IS NULL OR NOT (u.username = ANY($1::text[]))
  `, [demoUsernames]);

  if (
    usernames.rows[0].count !== 0 ||
    families.rows[0].count !== 0 ||
    distributions.rows[0].count !== 0 ||
    reviews.rows[0].count !== 0 ||
    accounts.rows[0].count !== 0
  ) {
    throw new Error(
      "This assessment database contains data outside the demo seed; refusing to alter it.",
    );
  }
}

async function assertPristineDemo(pool: DatabaseConnection, managerUserId: string): Promise<void> {
  await assertOnlyAssessmentData(pool);
  const result = await pool.query(`
    SELECT
      (SELECT COUNT(*)::int FROM families) AS families,
      (SELECT COUNT(*)::int FROM distributions) AS distributions,
      (SELECT COUNT(*)::int FROM family_review_decisions) AS reviews,
      (SELECT COUNT(*)::int FROM app_accounts WHERE user_id <> $1) AS additional_accounts,
      (SELECT COALESCE(SUM(quantity), 0)::int FROM stock) AS stock_quantity
  `, [managerUserId]);
  const state = result.rows[0];
  if (
    state.families !== 0 ||
    state.distributions !== 0 ||
    state.reviews !== 0 ||
    state.additional_accounts !== 0 ||
    state.stock_quantity !== 0
  ) {
    throw new Error(
      "The demo database is already seeded. Use --reset with its separate confirmation to reseed it.",
    );
  }
}

async function clearAssessmentDemo(pool: DatabaseConnection): Promise<void> {
  const users = await pool.query(`
    SELECT id
    FROM "user"
    WHERE username = ANY($1::text[]) AND username <> $2
  `, [demoUsernames, "demo_manager"]);
  const authContext = await getAuthContext();
  const authz = createPostgresAuthzStore();

  for (const row of users.rows) {
    const userId = row.id as string;
    await authz.deleteAccount(userId);
    await authContext.internalAdapter.deleteAccounts(userId);
    await authContext.internalAdapter.deleteUser(userId);
  }

  await pool.query(
    "DELETE FROM family_review_decisions WHERE family_cnic = ANY($1::text[])",
    [demoCnics],
  );
  await pool.query(
    "DELETE FROM distributions WHERE cnic = ANY($1::text[])",
    [demoCnics],
  );
  await pool.query("DELETE FROM families WHERE cnic = ANY($1::text[])", [demoCnics]);
  await pool.query("UPDATE stock SET quantity = 0");
}

async function seedAssessmentDemo(): Promise<void> {
  const database = configureAssessmentDatabase();
  const maintenancePool = new Pool({
    connectionString: database.directUrl,
    max: 1,
    connectionTimeoutMillis: 10_000,
  });
  let lockClient: PoolClient | undefined;

  try {
    lockClient = await maintenancePool.connect();
    await lockClient.query("SELECT pg_advisory_lock(728401928)");
    await assertDatabaseTarget(lockClient);
    await ensureAuthSchema();
    await ensurePostgresSchema();

    const managerUserId = await getManagementUserId(lockClient);
    await assertOnlyAssessmentData(lockClient);
    if (database.shouldReset) {
      await clearAssessmentDemo(lockClient);
    }
    await assertPristineDemo(lockClient, managerUserId);

    const familyStore = createPostgresFamilyStore();
    const stockStore = createPostgresStockStore();
    const distributionStore = createPostgresDistributionStore();
    try {
      for (const family of demoFamilies) {
        const result = await familyStore.register(family);
        if (!result.ok) {
          throw new Error(`Could not create fabricated family ${family.name}: ${result.error}`);
        }
      }

      for (const [item, quantity] of Object.entries({
        flour: 20,
        rice: 10,
        sugar: 4,
        oil: 4,
        daal: 4,
      })) {
        const result = await stockStore.add(item, quantity);
        if (!result.ok) {
          throw new Error(`Could not initialize fabricated demo stock for ${item}.`);
        }
      }

      const today = new Date().toISOString().slice(0, 10);
      const distribution = await distributionStore.distribute(demoFamilies[0].cnic, today);
      if (!distribution.ok) {
        throw new Error(`Could not create the fabricated demo distribution: ${distribution.error}`);
      }

      for (const account of demoAccounts) {
        await provisionAccount({
          name: account.name,
          role: account.role,
          familyCnic: account.role === "family" ? account.familyCnic : null,
          createdBy: managerUserId,
          temporary: false,
          username: account.username,
          password: account.password,
        });
      }

      console.log(
        "Assessment demo data seeded. The public demo logins are documented in README.md.",
      );
    } catch (error) {
      try {
        await clearAssessmentDemo(lockClient);
      } catch (cleanupError) {
        throw new AggregateError(
          [error, cleanupError],
          "Assessment demo seeding failed and automatic cleanup failed; inspect only the isolated demo database.",
        );
      }
      throw error;
    }
  } finally {
    if (lockClient) {
      try {
        await lockClient.query("SELECT pg_advisory_unlock(728401928)");
      } finally {
        lockClient.release();
      }
    }
    await maintenancePool.end();
    const appPool = getPostgresPool();
    await appPool.end();
  }
}

loadEnvConfig(process.cwd());
seedAssessmentDemo().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Assessment demo seeding failed.");
  process.exitCode = 1;
});
