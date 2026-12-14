import { NextResponse, type NextRequest } from "next/server";
import { buildMonthlyReportCsv } from "@/lib/monthly-report-csv";
import { createReportStore } from "@/lib/report-store";

export async function GET(request: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Monthly reports require management sign-in and role authorization." },
      { status: 403 },
    );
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
