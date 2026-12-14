import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { getCurrentPrincipal } = vi.hoisted(() => ({
  getCurrentPrincipal: vi.fn(),
}));

vi.mock("@/lib/authorization", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/authorization")>();
  return { ...actual, getCurrentPrincipal };
});

import {
  addStockAction,
  distributeAction,
  getMonthlyReportAction,
  registerFamilyAction,
} from "../../app/actions";
import {
  createStaffAccountAction,
  decideFamilyReviewAction,
  linkFamilyAccountAction,
} from "../../app/account-actions";
import { GET as getMonthlyReportCsv } from "../../app/api/monthly-report/route";
import { POST as bootstrapManagement } from "../../app/api/bootstrap-management/route";

describe("protected entry points", () => {
  beforeEach(() => {
    getCurrentPrincipal.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("denies anonymous and family requests to operational server actions", async () => {
    const data = new FormData();
    getCurrentPrincipal.mockResolvedValue(null);
    expect((await registerFamilyAction({ kind: "idle", message: "" }, data)).kind).toBe("error");
    expect((await addStockAction({ kind: "idle", message: "" }, data)).kind).toBe("error");
    expect((await distributeAction({ kind: "idle", message: "" }, data)).kind).toBe("error");
    expect((await getMonthlyReportAction({ kind: "idle", message: "" }, data)).kind).toBe("error");

    getCurrentPrincipal.mockResolvedValue({
      userId: "fake-family-user",
      name: "Made-up Family",
      username: "madeup_family",
      role: "family",
      familyCnic: "42101-4000001-1",
      mustChangePassword: false,
    });
    expect((await registerFamilyAction({ kind: "idle", message: "" }, data)).kind).toBe("error");
    expect((await addStockAction({ kind: "idle", message: "" }, data)).kind).toBe("error");
    expect((await distributeAction({ kind: "idle", message: "" }, data)).kind).toBe("error");
    expect((await getMonthlyReportAction({ kind: "idle", message: "" }, data)).kind).toBe("error");
  });

  it("denies volunteer account administration and review actions", async () => {
    getCurrentPrincipal.mockResolvedValue({
      userId: "fake-volunteer-user",
      name: "Made-up Volunteer",
      username: "madeup_volunteer",
      role: "volunteer",
      familyCnic: null,
      mustChangePassword: false,
    });
    const data = new FormData();
    expect((await createStaffAccountAction({ kind: "idle", message: "" }, data)).kind).toBe("error");
    expect((await linkFamilyAccountAction({ kind: "idle", message: "" }, data)).kind).toBe("error");
    expect((await decideFamilyReviewAction({ kind: "idle", message: "" }, data)).kind).toBe("error");
  });

  it("protects the CSV route and first-management bootstrap from direct anonymous requests", async () => {
    getCurrentPrincipal.mockResolvedValue(null);
    const csvResponse = await getMonthlyReportCsv(
      new NextRequest("http://localhost/api/monthly-report?month=2026-12"),
    );
    expect(csvResponse.status).toBe(401);

    getCurrentPrincipal.mockResolvedValue({
      userId: "fake-family-user",
      name: "Made-up Family",
      username: "madeup_family",
      role: "family",
      familyCnic: "42101-4000001-1",
      mustChangePassword: false,
    });
    const forbiddenCsvResponse = await getMonthlyReportCsv(
      new NextRequest("http://localhost/api/monthly-report?month=2026-12"),
    );
    expect(forbiddenCsvResponse.status).toBe(403);

    vi.stubEnv("BOOTSTRAP_MANAGEMENT_SECRET", "made-up-bootstrap-secret-with-at-least-32-chars");
    const bootstrapResponse = await bootstrapManagement(new NextRequest(
      "http://localhost/api/bootstrap-management",
      {
        method: "POST",
        headers: { authorization: "Bearer incorrect-made-up-secret" },
        body: JSON.stringify({
          name: "Made-up Admin",
          username: "madeup_admin",
          password: "made-up-bootstrap-password",
        }),
      },
    ));
    expect(bootstrapResponse.status).toBe(403);
  });
});
