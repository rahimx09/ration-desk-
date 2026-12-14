import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins";
import { createAuthzStore } from "./authz-store";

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
  const instance = betterAuth({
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
  authDatabases.set(instance, database);
  return instance;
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
    globalAuth.rationDeskAuth = createRationDeskAuth(
      getDefaultDatabasePath(),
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
      const auth = getAuth();
      const context = await auth.$context;
      await context.runMigrations();
      const store = createAuthzStore();
      try {
        store.initialize();
      } finally {
        store.close();
      }
    })();
  }
  await globalAuth.rationDeskAuthSchema;
}

export async function getAuthContext() {
  await ensureAuthSchema();
  return getAuth().$context;
}
