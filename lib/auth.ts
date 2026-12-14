import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins";
import {
  ensurePostgresSchema,
  getPostgresPool,
  withPostgresMigrationPool,
} from "./postgres-database";

function getDefaultDatabasePath(): string {
  return process.env.RATION_DESK_DB_PATH
    ? resolve(process.env.RATION_DESK_DB_PATH)
    : resolve(process.cwd(), "data", "ration-desk.sqlite");
}

export function createRationDeskAuth(
  databasePath: string,
  secret: string,
  baseURL = "http://localhost:3000",
) {
  const resolvedPath = databasePath === ":memory:" ? ":memory:" : resolve(databasePath);
  if (resolvedPath !== ":memory:") {
    mkdirSync(dirname(resolvedPath), { recursive: true });
  }

  const database = new DatabaseSync(resolvedPath);
  const instance = createAuthWithDatabase(database, secret, baseURL);
  authDatabases.set(instance, database);
  return instance;
}

function createAuthWithDatabase(
  database: DatabaseSync | ReturnType<typeof getPostgresPool>,
  secret: string,
  baseURL: string,
) {
  return betterAuth({
    database,
    secret,
    baseURL,
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 12,
    },
    plugins: [username({ immutableUsername: true }), nextCookies()],
    session: {
      expiresIn: 60 * 60 * 24,
      updateAge: 60 * 60,
      freshAge: 60 * 15,
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 10,
    },
    advanced: {
      useSecureCookies: process.env.NODE_ENV === "production",
    },
  });
}

type RationDeskAuth = ReturnType<typeof createRationDeskAuth>;
const authDatabases = new WeakMap<object, DatabaseSync>();

export function closeRationDeskAuth(instance: RationDeskAuth): void {
  const database = authDatabases.get(instance);
  if (database) {
    database.close();
    authDatabases.delete(instance);
  }
}

type AuthGlobal = typeof globalThis & {
  rationDeskAuth?: RationDeskAuth;
  rationDeskAuthSchema?: Promise<void>;
};

function getSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (secret && secret.length >= 32) {
    return secret;
  }
  if (process.env.NODE_ENV !== "production") {
    return "local-development-only-secret-change-before-deploy";
  }
  throw new Error("BETTER_AUTH_SECRET must be set to at least 32 characters.");
}

export function getAuth(): RationDeskAuth {
  const globalAuth = globalThis as AuthGlobal;
  if (!globalAuth.rationDeskAuth) {
    const baseURL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
    globalAuth.rationDeskAuth = createAuthWithDatabase(
      getPostgresPool(),
      getSecret(),
      baseURL,
    );
  }
  return globalAuth.rationDeskAuth;
}

export async function ensureAuthSchema(): Promise<void> {
  const globalAuth = globalThis as AuthGlobal;
  if (!globalAuth.rationDeskAuthSchema) {
    globalAuth.rationDeskAuthSchema = (async () => {
      await withPostgresMigrationPool("schema.migrate.auth", async (pool) => {
        const migrationAuth = createAuthWithDatabase(
          pool,
          getSecret(),
          process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
        );
        const migrationLock = await pool.connect();
        let lockHeld = false;
        try {
          await migrationLock.query("SELECT pg_advisory_lock(728401926)");
          lockHeld = true;
          const context = await migrationAuth.$context;
          await context.runMigrations();
          await migrationLock.query("SELECT pg_advisory_unlock(728401926)");
          lockHeld = false;
        } finally {
          migrationLock.release(lockHeld);
        }
      });
      await ensurePostgresSchema();
    })().catch((error: unknown) => {
      globalAuth.rationDeskAuthSchema = undefined;
      throw error;
    });
  }
  await globalAuth.rationDeskAuthSchema;
}

export async function getAuthContext() {
  await ensureAuthSchema();
  return getAuth().$context;
}
