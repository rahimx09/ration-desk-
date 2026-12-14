import { NextResponse, type NextRequest } from "next/server";
import { buildMonthlyReportCsv } from "@/lib/monthly-report-csv";
import { createReportStore } from "@/lib/report-store";
import { getCurrentPrincipal, principalHasCapability } from "@/lib/authorization";

export async function GET(request: NextRequest) {
  const principal = await getCurrentPrincipal();
  if (!principal) {
    return NextResponse.json({ error: "Sign in to view monthly reports." }, { status: 401 });
  }
  if (!principalHasCapability(principal, "view_reports")) {
    return NextResponse.json({ error: "You are not allowed to view monthly reports." }, { status: 403 });
  }

  const month = request.nextUrl.searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/u.test(month)) {
    return NextResponse.json(
      { error: "Month must be in YYYY-MM format." },
      { status: 400 },
    );
  }

  const store = createReportStore();
  try {
    const report = store.getMonthlyReport(month);
    const csv = buildMonthlyReportCsv(month, report);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="ration-report-${month}.csv"`,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "The monthly report could not be generated." },
      { status: 500 },
    );
  } finally {
    store.close();
  }
}
