import { randomBytes, randomUUID } from "node:crypto";
import { ensureAuthSchema, getAuthContext } from "./auth";
import { createAuthzStore, type AppRole } from "./authz-store";

export type ProvisionedCredentials = {
  userId: string;
  username: string;
  password: string;
  maskedFamilyCnic: string | null;
};

function newCredentials() {
  return {
    username: `rd${randomBytes(9).toString("hex")}`,
    password: randomBytes(24).toString("base64url"),
  };
}

export async function provisionAccount(input: {
  name: string;
  role: AppRole;
  familyCnic: string | null;
  createdBy: string | null;
  temporary: boolean;
  bootstrap?: boolean;
  username?: string;
  password?: string;
}): Promise<ProvisionedCredentials> {
  await ensureAuthSchema();
  const credentials = input.username && input.password
    ? { username: input.username, password: input.password }
    : newCredentials();
  const authz = createAuthzStore();
  let family: { name: string; maskedCnic: string; status: string } | undefined;
  try {
    authz.initialize();
    if (input.role === "family") {
      if (!input.familyCnic || !/^\d{5}-\d{7}-\d$/u.test(input.familyCnic)) {
        throw new TypeError("Enter a valid registered family CNIC.");
      }
      family = authz.getFamilyForLink(input.familyCnic);
      if (!family) {
        throw new Error("No registered family matches those details.");
      }
      if (authz.hasFamilyAccount(input.familyCnic)) {
        throw new Error("This family already has a sign-in account.");
      }
    } else if (input.familyCnic !== null) {
      throw new TypeError("Staff accounts cannot be linked to family records.");
    }

    if (input.bootstrap && (input.role !== "management" || authz.hasManagementAccount())) {
      throw new Error("Initial management setup is unavailable.");
    }

    const context = await getAuthContext();
    const email = `account-${randomUUID()}@ration-desk.invalid`;
    const user = await context.internalAdapter.createUser(
      {
        name: input.role === "family" ? family!.name : input.name.trim(),
        email,
        emailVerified: false,
        username: credentials.username,
      },
      { method: "admin" },
    );

    try {
      const password = await context.password.hash(credentials.password);
      await context.internalAdapter.createAccount({
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password,
      });
      authz.createAccount(
        {
          userId: user.id,
          role: input.role,
          familyCnic: input.familyCnic,
          mustChangePassword: input.temporary,
          isBootstrap: input.bootstrap === true,
        },
        input.createdBy,
      );
      return {
        userId: user.id,
        username: credentials.username,
        password: credentials.password,
        maskedFamilyCnic: family?.maskedCnic ?? null,
      };
    } catch (error) {
      authz.deleteAccount(user.id);
      await context.internalAdapter.deleteAccounts(user.id);
      await context.internalAdapter.deleteUser(user.id);
      throw error;
    }
  } finally {
    authz.close();
  }
}
