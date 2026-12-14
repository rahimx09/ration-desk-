"use server";

import { revalidatePath } from "next/cache";
import { createFamilyStore } from "@/lib/family-store";
import { createStockStore } from "@/lib/stock-store";
import { createDistributionStore } from "@/lib/distribution-store";
import { createReportStore } from "@/lib/report-store";
import type { FamilyInput, Status } from "@/lib/ration-desk";
import type { PublicMonthlyReport } from "@/lib/report-store";
import { getCurrentPrincipal, principalHasCapability } from "@/lib/authorization";

export type FamilyFormState = {
  kind: "idle" | "error" | "success";
  message: string;
  status?: Status;
};

export type StockFormState = {
  kind: "idle" | "error" | "success";
  message: string;
};

export type DistributionFormState = {
  kind: "idle" | "error" | "success";
  message: string;
};

export type ReportFormState = {
  kind: "idle" | "error" | "success";
  message: string;
  report?: PublicMonthlyReport;
  month?: string;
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
  const principal = await getCurrentPrincipal();
  if (!principal || !principalHasCapability(principal, "register_family")) {
    return {
      kind: "error",
      message: principal ? "You are not allowed to register families." : "Sign in to register families.",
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

export async function addStockAction(
  _previousState: StockFormState,
  formData: FormData,
): Promise<StockFormState> {
  const principal = await getCurrentPrincipal();
  if (!principal || !principalHasCapability(principal, "add_stock")) {
    return {
      kind: "error",
      message: principal ? "You are not allowed to change stock." : "Sign in to change stock.",
    };
  }

  const item = getText(formData, "item");
  const quantityText = getText(formData, "quantity");
  const quantity = /^\d+$/.test(quantityText) ? Number(quantityText) : Number.NaN;
  const store = createStockStore();

  try {
    const result = store.add(item, quantity);
    if (!result.ok) {
      return { kind: "error", message: result.error };
    }

    revalidatePath("/");
    return {
      kind: "success",
      message: `Added ${quantity} ${item}. Current stock is ${result.stock[item as keyof typeof result.stock]}.`,
    };
  } finally {
    store.close();
  }
}

export async function distributeAction(
  _previousState: DistributionFormState,
  formData: FormData,
): Promise<DistributionFormState> {
  const principal = await getCurrentPrincipal();
  if (!principal || !principalHasCapability(principal, "distribute")) {
    return {
      kind: "error",
      message: principal ? "You are not allowed to distribute ration." : "Sign in to distribute ration.",
    };
  }

  const cnic = getText(formData, "cnic");
  const date = getText(formData, "date");
  const store = createDistributionStore();

  try {
    const result = store.distribute(cnic, date);
    if (!result.ok) {
      return { kind: "error", message: result.error };
    }

    revalidatePath("/");
    const packageText = Object.entries(result.package)
      .map(([item, quantity]) => `${item}: ${quantity}`)
      .join(", ");
    return {
      kind: "success",
      message: `Distribution successful for ${result.maskedCnic}. Slip: ${result.slip}. Package — ${packageText}.`,
    };
  } catch {
    return {
      kind: "error",
      message: "Distribution could not be saved. No stock or distribution changes were made.",
    };
  } finally {
    store.close();
  }
}

export async function getMonthlyReportAction(
  _previousState: ReportFormState,
  formData: FormData,
): Promise<ReportFormState> {
  const principal = await getCurrentPrincipal();
  if (!principal || !principalHasCapability(principal, "view_reports")) {
    return {
      kind: "error",
      message: principal ? "You are not allowed to view monthly reports." : "Sign in to view monthly reports.",
    };
  }

  const month = getText(formData, "month");
  const store = createReportStore();
  try {
    const report = store.getMonthlyReport(month);
    return {
      kind: "success",
      message: `Monthly report loaded for ${month}.`,
      report,
      month,
    };
  } catch (error) {
    if (error instanceof RangeError) {
      return { kind: "error", message: "Month must be in YYYY-MM format." };
    }
    return {
      kind: "error",
      message: "The monthly report could not be loaded. Saved report data may be invalid.",
    };
  } finally {
    store.close();
  }
}
