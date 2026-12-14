"use server";

import { revalidatePath } from "next/cache";
import { APP_ROLES, createAuthzStore, type AppRole } from "@/lib/authz-store";
import { provisionAccount } from "@/lib/account-service";
import { getCurrentPrincipal, principalHasCapability } from "@/lib/authorization";
import { createReviewStore } from "@/lib/review-store";

export type ProvisionFormState = {
  kind: "idle" | "error" | "success";
  message: string;
  username?: string;
  password?: string;
  maskedFamilyCnic?: string;
};

function getText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function getFailureMessage(principal: Awaited<ReturnType<typeof getCurrentPrincipal>>) {
  return principal ? "You are not allowed to perform this action." : "Sign in to continue.";
}

function isStaffRole(role: string): role is Exclude<AppRole, "family"> {
  return role === "volunteer" || role === "supervisor" || role === "management";
}

export async function createStaffAccountAction(
  _previousState: ProvisionFormState,
  formData: FormData,
): Promise<ProvisionFormState> {
  const principal = await getCurrentPrincipal();
  if (!principal || !principalHasCapability(principal, "manage_staff_accounts")) {
    return { kind: "error", message: getFailureMessage(principal) };
  }

  const name = getText(formData, "name").trim();
  const role = getText(formData, "role");
  if (!name || name.length > 100 || !isStaffRole(role) || !APP_ROLES.includes(role)) {
    return { kind: "error", message: "Enter a staff name and choose a valid staff role." };
  }

  try {
    const credentials = await provisionAccount({
      name,
      role,
      familyCnic: null,
      createdBy: principal.userId,
      temporary: true,
    });
    revalidatePath("/");
    return {
      kind: "success",
      message: "Account created. Share these temporary credentials in person; they are shown only now.",
      username: credentials.username,
      password: credentials.password,
    };
  } catch {
    return { kind: "error", message: "The staff account could not be created." };
  }
}

export async function linkFamilyAccountAction(
  _previousState: ProvisionFormState,
  formData: FormData,
): Promise<ProvisionFormState> {
  const principal = await getCurrentPrincipal();
  if (!principal || !principalHasCapability(principal, "link_family_account")) {
    return { kind: "error", message: getFailureMessage(principal) };
  }

  const cnic = getText(formData, "cnic");
  if (!/^\d{5}-\d{7}-\d$/u.test(cnic)) {
    return { kind: "error", message: "Enter the registered family's CNIC format." };
  }

  try {
    const credentials = await provisionAccount({
      name: "",
      role: "family",
      familyCnic: cnic,
      createdBy: principal.userId,
      temporary: true,
    });
    revalidatePath("/");
    return {
      kind: "success",
      message: `Family account linked to ${credentials.maskedFamilyCnic}. Share the temporary credentials in person; they are shown only now.`,
      username: credentials.username,
      password: credentials.password,
      maskedFamilyCnic: credentials.maskedFamilyCnic ?? undefined,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (
      message === "No registered family matches those details." ||
      message === "This family already has a sign-in account."
    ) {
      return { kind: "error", message };
    }
    return { kind: "error", message: "The family account could not be linked." };
  }
}

export type ReviewFormState = {
  kind: "idle" | "error" | "success";
  message: string;
};

export async function decideFamilyReviewAction(
  _previousState: ReviewFormState,
  formData: FormData,
): Promise<ReviewFormState> {
  const principal = await getCurrentPrincipal();
  if (!principal || !principalHasCapability(principal, "review_cases")) {
    return { kind: "error", message: getFailureMessage(principal) };
  }

  const familyIdText = getText(formData, "familyId");
  const familyId = /^\d+$/.test(familyIdText) ? Number(familyIdText) : Number.NaN;
  const decision = getText(formData, "decision");
  if (decision !== "approve" && decision !== "reject") {
    return { kind: "error", message: "Choose approve or reject." };
  }
  const reason = getText(formData, "reason");
  if (decision === "reject" && !reason.trim()) {
    return { kind: "error", message: "A reason is required to reject a review case." };
  }

  const store = createReviewStore();
  try {
    const result = store.decide(familyId, decision, reason, principal.userId);
    if (!result.ok) {
      return { kind: "error", message: result.error };
    }
    revalidatePath("/");
    return {
      kind: "success",
      message: `Review recorded for ${result.maskedCnic}. Status is now ${result.status.replace("_", " ")}. This decision is final.`,
    };
  } finally {
    store.close();
  }
}
