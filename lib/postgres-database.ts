import { attachDatabasePool, metric } from "@vercel/functions";
import { Pool, type PoolClient } from "pg";

type PostgresGlobal = typeof globalThis & {
  rationDeskPostgresPool?: Pool;
  rationDeskPostgresSchema?: Promise<void>;
};

function getConnectionString(): string {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL must be set to connect to the application database.");
  }
  return connectionString;
}

function getMigrationConnectionString(): string {
  const connectionString = process.env.DATABASE_URL_UNPOOLED;
  if (!connectionString) {
    throw new Error("DATABASE_URL_UNPOOLED must be set for database schema migrations.");
  }
  return connectionString;
}

export function getPostgresPool(): Pool {
  const globalPostgres = globalThis as PostgresGlobal;
  if (!globalPostgres.rationDeskPostgresPool) {
    const pool = new Pool({
      connectionString: getConnectionString(),
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
    });
    attachDatabasePool(pool);
    globalPostgres.rationDeskPostgresPool = pool;
  }
  return globalPostgres.rationDeskPostgresPool;
}

export async function withPostgresMigrationPool<T>(
  operation: string,
  callback: (pool: Pool) => Promise<T>,
): Promise<T> {
  const startedAt = performance.now();
  let outcome = "error";
  const pool = new Pool({
    connectionString: getMigrationConnectionString(),
    max: 2,
    connectionTimeoutMillis: 10_000,
  });
  try {
    const result = await callback(pool);
    outcome = "success";
    return result;
  } finally {
    try {
      await pool.end();
    } finally {
      metric("ration_desk.database.operations", 1, { operation, outcome });
      metric("ration_desk.database.duration_ms", performance.now() - startedAt, { operation });
    }
  }
}

async function withPostgresClient<T>(
  operation: string,
  callback: (client: PoolClient) => Promise<T>,
  pool = getPostgresPool(),
  recordMetrics = true,
): Promise<T> {
  const startedAt = performance.now();
  let outcome = "error";
  let client: PoolClient | undefined;
  try {
    client = await pool.connect();
    const result = await callback(client);
    outcome = "success";
    return result;
  } finally {
    client?.release();
    if (recordMetrics) {
      metric("ration_desk.database.operations", 1, { operation, outcome });
      metric("ration_desk.database.duration_ms", performance.now() - startedAt, { operation });
    }
  }
}

function withPostgresTransactionOnPool<T>(
  pool: Pool,
  operation: string,
  callback: (client: PoolClient) => Promise<T>,
  recordMetrics = true,
): Promise<T> {
  return withPostgresClient(operation, async (client) => {
    await client.query("BEGIN");
    try {
      const result = await callback(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }, pool, recordMetrics);
}

export function withPostgresTransaction<T>(
  operation: string,
  callback: (client: PoolClient) => Promise<T>,
): Promise<T> {
  return withPostgresTransactionOnPool(getPostgresPool(), operation, callback);
}

export function withPostgresRead<T>(
  operation: string,
  callback: (client: PoolClient) => Promise<T>,
): Promise<T> {
  return withPostgresClient(operation, callback);
}

async function migrateSchema(): Promise<void> {
  await withPostgresMigrationPool("schema.migrate", (pool) =>
    withPostgresTransactionOnPool(pool, "schema.migrate", async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(728401927)");
    await client.query(`
      CREATE TABLE IF NOT EXISTS ration_desk_schema_migrations (
        version INTEGER PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    const migration = await client.query(
      "SELECT version FROM ration_desk_schema_migrations WHERE version = 1",
    );
    if (migration.rowCount) {
      return;
    }

    await client.query(`
      CREATE TABLE IF NOT EXISTS families (
        id BIGSERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        cnic TEXT NOT NULL UNIQUE,
        phone TEXT NOT NULL,
        area TEXT NOT NULL CHECK (area IN ('Naya Nazimabad', 'Orangi', 'Korangi', 'Lyari', 'Malir')),
        members BIGINT NOT NULL CHECK (members BETWEEN 1 AND 20),
        income BIGINT NOT NULL CHECK (income BETWEEN 0 AND 9007199254740991),
        status TEXT NOT NULL CHECK (status IN ('eligible', 'review', 'not_eligible')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS stock (
        item TEXT PRIMARY KEY CHECK (item IN ('flour', 'rice', 'sugar', 'oil', 'daal')),
        quantity BIGINT NOT NULL CHECK (quantity BETWEEN 0 AND 9007199254740991)
      )
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS distributions (
        id BIGSERIAL PRIMARY KEY,
        cnic TEXT NOT NULL REFERENCES families(cnic),
        distribution_date TEXT NOT NULL,
        distribution_month TEXT NOT NULL,
        slip TEXT NOT NULL UNIQUE,
        flour BIGINT NOT NULL CHECK (flour BETWEEN 0 AND 9007199254740991),
        rice BIGINT NOT NULL CHECK (rice BETWEEN 0 AND 9007199254740991),
        sugar BIGINT NOT NULL CHECK (sugar BETWEEN 0 AND 9007199254740991),
        oil BIGINT NOT NULL CHECK (oil BETWEEN 0 AND 9007199254740991),
        daal BIGINT NOT NULL CHECK (daal BETWEEN 0 AND 9007199254740991),
        UNIQUE (cnic, distribution_month)
      )
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS app_accounts (
        user_id TEXT PRIMARY KEY,
        role TEXT NOT NULL CHECK (role IN ('volunteer', 'supervisor', 'management', 'family')),
        family_cnic TEXT UNIQUE REFERENCES families(cnic),
        must_change_password BOOLEAN NOT NULL,
        is_bootstrap BOOLEAN NOT NULL DEFAULT FALSE,
        created_by TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CHECK (
          (role = 'family' AND family_cnic IS NOT NULL)
          OR (role != 'family' AND family_cnic IS NULL)
        )
      )
    `);
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS one_bootstrap_management_account
        ON app_accounts(is_bootstrap)
        WHERE is_bootstrap = TRUE
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS family_review_decisions (
        id BIGSERIAL PRIMARY KEY,
        family_cnic TEXT NOT NULL UNIQUE REFERENCES families(cnic),
        decision TEXT NOT NULL CHECK (decision IN ('approve', 'reject')),
        resulting_status TEXT NOT NULL CHECK (resulting_status IN ('eligible', 'not_eligible')),
        reason TEXT,
        supervisor_user_id TEXT NOT NULL,
        decided_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await client.query(`
      INSERT INTO stock (item, quantity)
      VALUES ('flour', 0), ('rice', 0), ('sugar', 0), ('oil', 0), ('daal', 0)
      ON CONFLICT (item) DO NOTHING
    `);
    await client.query(
      "INSERT INTO ration_desk_schema_migrations (version) VALUES (1)",
    );
  }, false));
}

export async function ensurePostgresSchema(): Promise<void> {
  const globalPostgres = globalThis as PostgresGlobal;
  if (!globalPostgres.rationDeskPostgresSchema) {
    globalPostgres.rationDeskPostgresSchema = migrateSchema().catch((error: unknown) => {
      globalPostgres.rationDeskPostgresSchema = undefined;
      throw error;
    });
  }
  await globalPostgres.rationDeskPostgresSchema;
}
