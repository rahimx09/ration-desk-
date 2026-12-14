"use server";

import { APIError } from "better-auth/api";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ensureAuthSchema, getAuth } from "@/lib/auth";
import { createAuthzStore } from "@/lib/authz-store";
import { getCurrentPrincipal } from "@/lib/authorization";

export type LoginFormState = {
  kind: "idle" | "error";
  message: string;
};

export type PasswordFormState = {
  kind: "idle" | "error";
  message: string;
};

function getText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function signInAction(
  _previousState: LoginFormState,
  formData: FormData,
): Promise<LoginFormState> {
  const username = getText(formData, "username");
  const password = getText(formData, "password");
  if (!/^[a-zA-Z0-9_.]{3,30}$/u.test(username) || password.length === 0) {
    return { kind: "error", message: "Enter your username and password." };
  }

  await ensureAuthSchema();
  try {
    const result = await getAuth().api.signInUsername({
      body: { username, password, rememberMe: true },
      headers: await headers(),
    });
    const store = createAuthzStore();
    let account;
    try {
      store.initialize();
      account = store.getAccount(result.user.id);
    } finally {
      store.close();
    }
    if (!account) {
      await getAuth().api.signOut({ headers: await headers() });
      return { kind: "error", message: "This account does not have Ration Desk access." };
    }
    redirect("/");
  } catch (error) {
    if (error instanceof APIError) {
      return { kind: "error", message: "Username or password is incorrect." };
    }
    throw error;
  }
}

export async function signOutAction(): Promise<void> {
  await ensureAuthSchema();
  await getAuth().api.signOut({ headers: await headers() });
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function changeOwnPasswordAction(
  _previousState: PasswordFormState,
  formData: FormData,
): Promise<PasswordFormState> {
  const principal = await getCurrentPrincipal();
  if (!principal) {
    return { kind: "error", message: "Sign in before changing your password." };
  }

  const currentPassword = getText(formData, "currentPassword");
  const newPassword = getText(formData, "newPassword");
  const confirmPassword = getText(formData, "confirmPassword");
  if (newPassword.length < 12 || newPassword.length > 128) {
    return { kind: "error", message: "New password must be between 12 and 128 characters." };
  }
  if (newPassword !== confirmPassword) {
    return { kind: "error", message: "New password and confirmation do not match." };
  }

  await ensureAuthSchema();
  try {
    await getAuth().api.changePassword({
      body: { currentPassword, newPassword, revokeOtherSessions: true },
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) {
      return { kind: "error", message: "Current password is incorrect or the new password was rejected." };
    }
    throw error;
  }

  const store = createAuthzStore();
  try {
    store.initialize();
    store.setPasswordChanged(principal.userId);
  } finally {
    store.close();
  }

  revalidatePath("/", "layout");
  redirect("/");
}
