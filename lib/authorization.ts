import { headers } from "next/headers";
import { ensureAuthSchema, getAuth } from "./auth";
import { createAuthzStore, type AppRole } from "./authz-store";
import { roleHasCapability, type Capability } from "./role-permissions";

export type Principal = {
  userId: string;
  name: string;
  username: string;
  role: AppRole;
  familyCnic: string | null;
  mustChangePassword: boolean;
};

export async function getCurrentPrincipal(): Promise<Principal | null> {
  const requestHeaders = await headers();
  await ensureAuthSchema();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) {
    return null;
  }

  const store = createAuthzStore();
  try {
    store.initialize();
    const account = store.getAccount(session.user.id);
    if (!account || typeof session.user.username !== "string") {
      return null;
    }

    return {
      userId: session.user.id,
      name: session.user.name,
      username: session.user.username,
      role: account.role,
      familyCnic: account.familyCnic,
      mustChangePassword: account.mustChangePassword,
    };
  } finally {
    store.close();
  }
}

export function principalHasCapability(
  principal: Principal | null,
  capability: Capability,
): boolean {
  if (!principal || (principal.mustChangePassword && capability !== "change_password")) {
    return false;
  }
  return roleHasCapability(principal.role, capability);
}
