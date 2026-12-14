"use server";

import { revalidatePath } from "next/cache";
import { createFamilyStore } from "@/lib/family-store";
import type { FamilyInput, Status } from "@/lib/ration-desk";

export type FamilyFormState = {
  kind: "idle" | "error" | "success";
  message: string;
  status?: Status;
};

function getText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function getWholeNumber(formData: FormData, key: string): number {
  const value = getText(formData, key);
  return /^\d+$/.test(value) ? Number(value) : Number.NaN;
}

export async function registerFamilyAction(
  _previousState: FamilyFormState,
  formData: FormData,
): Promise<FamilyFormState> {
  if (process.env.NODE_ENV === "production") {
    return {
      kind: "error",
      message: "Family registration is disabled until staff sign-in is configured.",
    };
  }

  const input: FamilyInput = {
    name: getText(formData, "name"),
    cnic: getText(formData, "cnic"),
    phone: getText(formData, "phone"),
    area: getText(formData, "area"),
    members: getWholeNumber(formData, "members"),
    income: getWholeNumber(formData, "income"),
  };

  const store = createFamilyStore();
  try {
    const result = store.register(input);
    if (!result.ok) {
      return { kind: "error", message: result.error };
    }

    revalidatePath("/");
    return {
      kind: "success",
      status: result.status,
      message: `Family registered. CNIC: ${result.maskedCnic}. Status: ${result.status.replace("_", " ")}.`,
    };
  } finally {
    store.close();
  }
}
