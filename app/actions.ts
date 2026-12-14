"use server";

import { revalidatePath } from "next/cache";
import { createPostgresFamilyStore } from "@/lib/postgres-family-store";
import { createPostgresStockStore } from "@/lib/postgres-stock-store";
import { createPostgresDistributionStore } from "@/lib/postgres-distribution-store";
import { createPostgresReportStore } from "@/lib/postgres-report-store";
import type { FamilyInput, Status } from "@/lib/ration-desk";
import type { PublicMonthlyReport } from "@/lib/postgres-report-store";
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

  const store = createPostgresFamilyStore();
  const result = await store.register(input);
  if (!result.ok) {
    return { kind: "error", message: result.error };
  }

  revalidatePath("/");
  return {
    kind: "success",
    status: result.status,
    message: `Family registered. CNIC: ${result.maskedCnic}. Status: ${result.status.replace("_", " ")}.`,
  };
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
  const store = createPostgresStockStore();
  const result = await store.add(item, quantity);
  if (!result.ok) {
    return { kind: "error", message: result.error };
  }

  revalidatePath("/");
  return {
    kind: "success",
    message: `Added ${quantity} ${item}. Current stock is ${result.stock[item as keyof typeof result.stock]}.`,
  };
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
  const store = createPostgresDistributionStore();
  try {
    const result = await store.distribute(cnic, date);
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
  const store = createPostgresReportStore();
  try {
    const report = await store.getMonthlyReport(month);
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
  }
}
