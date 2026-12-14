import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { maskCnic } from "./ration-desk";

export const APP_ROLES = ["volunteer", "supervisor", "management", "family"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export type AppAccount = {
  userId: string;
  role: AppRole;
  familyCnic: string | null;
  mustChangePassword: boolean;
  isBootstrap: boolean;
};

function getDefaultDatabasePath(): string {
  return process.env.RATION_DESK_DB_PATH
    ? resolve(process.env.RATION_DESK_DB_PATH)
    : resolve(process.cwd(), "data", "ration-desk.sqlite");
}

function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && APP_ROLES.includes(value as AppRole);
}

export function createAuthzStore(databasePath = getDefaultDatabasePath()): {
  initialize(): void;
  getAccount(userId: string): AppAccount | undefined;
  createAccount(account: AppAccount, createdBy: string | null): void;
  setPasswordChanged(userId: string): void;
  hasManagementAccount(): boolean;
  hasFamilyAccount(familyCnic: string): boolean;
  getFamilyForLink(cnic: string): { name: string; maskedCnic: string; status: string } | undefined;
  deleteAccount(userId: string): void;
  close(): void;
} {
  const resolvedPath = databasePath === ":memory:" ? ":memory:" : resolve(databasePath);
  if (resolvedPath !== ":memory:") {
    mkdirSync(dirname(resolvedPath), { recursive: true });
  }

  const database = new DatabaseSync(resolvedPath);

  return {
    initialize() {
      database.exec(`
        CREATE TABLE IF NOT EXISTS app_accounts (
          user_id TEXT PRIMARY KEY,
          role TEXT NOT NULL CHECK (role IN ('volunteer', 'supervisor', 'management', 'family')),
          family_cnic TEXT UNIQUE,
          must_change_password INTEGER NOT NULL CHECK (must_change_password IN (0, 1)),
          is_bootstrap INTEGER NOT NULL DEFAULT 0 CHECK (is_bootstrap IN (0, 1)),
          created_by TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CHECK (
            (role = 'family' AND family_cnic IS NOT NULL)
            OR (role != 'family' AND family_cnic IS NULL)
          )
        );
        CREATE UNIQUE INDEX IF NOT EXISTS one_bootstrap_management_account
          ON app_accounts(is_bootstrap)
          WHERE is_bootstrap = 1;
      `);
    },

    getAccount(userId) {
      const row = database
        .prepare(
          "SELECT user_id, role, family_cnic, must_change_password, is_bootstrap FROM app_accounts WHERE user_id = ?",
        )
        .get(userId) as Record<string, unknown> | undefined;
      if (!row) {
        return undefined;
      }

      if (
        typeof row.user_id !== "string" ||
        !isAppRole(row.role) ||
        (row.family_cnic !== null && typeof row.family_cnic !== "string") ||
        (row.must_change_password !== 0 && row.must_change_password !== 1) ||
        (row.is_bootstrap !== 0 && row.is_bootstrap !== 1)
      ) {
        throw new Error("Stored account authorization data is invalid.");
      }

      const familyCnic = row.family_cnic as string | null;
      if ((row.role === "family") !== (familyCnic !== null)) {
        throw new Error("Stored account family link is invalid.");
      }

      return {
        userId: row.user_id,
        role: row.role,
        familyCnic,
        mustChangePassword: row.must_change_password === 1,
        isBootstrap: row.is_bootstrap === 1,
      };
    },

    createAccount(account, createdBy) {
      if (!isAppRole(account.role)) {
        throw new TypeError("Choose a valid account role.");
      }
      if ((account.role === "family") !== (account.familyCnic !== null)) {
        throw new TypeError("Family accounts must link to exactly one registered family.");
      }

      database.prepare(`
        INSERT INTO app_accounts (
          user_id, role, family_cnic, must_change_password, is_bootstrap, created_by
        ) VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        account.userId,
        account.role,
        account.familyCnic,
        account.mustChangePassword ? 1 : 0,
        account.isBootstrap ? 1 : 0,
        createdBy,
      );
    },

    setPasswordChanged(userId) {
      const result = database
        .prepare("UPDATE app_accounts SET must_change_password = 0 WHERE user_id = ?")
        .run(userId);
      if (result.changes !== 1) {
        throw new Error("Account authorization data was not found.");
      }
    },

    hasManagementAccount() {
      const row = database
        .prepare("SELECT 1 AS exists_flag FROM app_accounts WHERE role = 'management' LIMIT 1")
        .get() as { exists_flag: number } | undefined;
      return row !== undefined;
    },

    hasFamilyAccount(familyCnic) {
      const row = database
        .prepare("SELECT 1 AS exists_flag FROM app_accounts WHERE family_cnic = ? LIMIT 1")
        .get(familyCnic) as { exists_flag: number } | undefined;
      return row !== undefined;
    },

    getFamilyForLink(cnic) {
      const row = database
        .prepare("SELECT name, cnic, status FROM families WHERE cnic = ?")
        .get(cnic) as Record<string, unknown> | undefined;
      if (!row) {
        return undefined;
      }
      if (
        typeof row.name !== "string" ||
        typeof row.cnic !== "string" ||
        typeof row.status !== "string"
      ) {
        throw new Error("Stored family data is invalid.");
      }
      const maskedCnic = maskCnic(row.cnic);
      if (
        maskedCnic === "***" ||
        (row.status !== "eligible" && row.status !== "review" && row.status !== "not_eligible")
      ) {
        throw new Error("Stored family data is invalid.");
      }
      return {
        name: row.name,
        maskedCnic,
        status: row.status,
      };
    },

    deleteAccount(userId) {
      database.prepare("DELETE FROM app_accounts WHERE user_id = ?").run(userId);
    },

    close() {
      database.close();
    },
  };
}
