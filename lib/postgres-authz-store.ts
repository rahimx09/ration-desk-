import { ensurePostgresSchema, withPostgresRead, withPostgresTransaction } from "./postgres-database";
import { isPostgresUniqueViolation, readDatabaseString } from "./postgres-records";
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

function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && APP_ROLES.includes(value as AppRole);
}

export function createPostgresAuthzStore() {
  return {
    async initialize(): Promise<void> {
      await ensurePostgresSchema();
    },

    async getAccount(userId: string): Promise<AppAccount | undefined> {
      await ensurePostgresSchema();
      return withPostgresRead("authorization.account.read", async (client) => {
        const { rows } = await client.query(
          "SELECT user_id, role, family_cnic, must_change_password, is_bootstrap FROM app_accounts WHERE user_id = $1",
          [userId],
        );
        const row = rows[0];
        if (!row) {
          return undefined;
        }
        if (
          !isAppRole(row.role) ||
          (row.family_cnic !== null && typeof row.family_cnic !== "string") ||
          typeof row.must_change_password !== "boolean" ||
          typeof row.is_bootstrap !== "boolean"
        ) {
          throw new Error("Stored account authorization data is invalid.");
        }
        const familyCnic = row.family_cnic as string | null;
        if ((row.role === "family") !== (familyCnic !== null)) {
          throw new Error("Stored account family link is invalid.");
        }
        return {
          userId: readDatabaseString(row, "user_id"),
          role: row.role,
          familyCnic,
          mustChangePassword: row.must_change_password,
          isBootstrap: row.is_bootstrap,
        };
      });
    },

    async createAccount(account: AppAccount, createdBy: string | null): Promise<void> {
      if (!isAppRole(account.role)) {
        throw new TypeError("Choose a valid account role.");
      }
      if ((account.role === "family") !== (account.familyCnic !== null)) {
        throw new TypeError("Family accounts must link to exactly one registered family.");
      }
      await ensurePostgresSchema();
      await withPostgresTransaction("authorization.account.create", async (client) => {
        await client.query(`
          INSERT INTO app_accounts (
            user_id, role, family_cnic, must_change_password, is_bootstrap, created_by
          ) VALUES ($1, $2, $3, $4, $5, $6)
        `, [
          account.userId,
          account.role,
          account.familyCnic,
          account.mustChangePassword,
          account.isBootstrap,
          createdBy,
        ]);
      });
    },

    async setPasswordChanged(userId: string): Promise<void> {
      await ensurePostgresSchema();
      await withPostgresTransaction("authorization.password.update", async (client) => {
        const result = await client.query(
          "UPDATE app_accounts SET must_change_password = FALSE WHERE user_id = $1",
          [userId],
        );
        if (result.rowCount !== 1) {
          throw new Error("Account authorization data was not found.");
        }
      });
    },

    async hasManagementAccount(): Promise<boolean> {
      await ensurePostgresSchema();
      return withPostgresRead("authorization.management.exists", async (client) => {
        const result = await client.query(
          "SELECT 1 FROM app_accounts WHERE role = 'management' LIMIT 1",
        );
        return result.rowCount !== 0;
      });
    },

    async hasFamilyAccount(familyCnic: string): Promise<boolean> {
      await ensurePostgresSchema();
      return withPostgresRead("authorization.family.exists", async (client) => {
        const result = await client.query(
          "SELECT 1 FROM app_accounts WHERE family_cnic = $1 LIMIT 1",
          [familyCnic],
        );
        return result.rowCount !== 0;
      });
    },

    async getFamilyForLink(
      cnic: string,
    ): Promise<{ name: string; maskedCnic: string; status: string } | undefined> {
      await ensurePostgresSchema();
      return withPostgresRead("authorization.family.read", async (client) => {
        const { rows } = await client.query(
          "SELECT name, cnic, status FROM families WHERE cnic = $1",
          [cnic],
        );
        const row = rows[0];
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
        return { name: row.name, maskedCnic, status: row.status };
      });
    },

    async deleteAccount(userId: string): Promise<void> {
      await ensurePostgresSchema();
      await withPostgresTransaction("authorization.account.delete", async (client) => {
        await client.query("DELETE FROM app_accounts WHERE user_id = $1", [userId]);
      });
    },

    isUniqueViolation(error: unknown, constraint: string): boolean {
      return isPostgresUniqueViolation(error, constraint);
    },
  };
}
