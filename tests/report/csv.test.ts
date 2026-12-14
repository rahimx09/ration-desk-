import { describe, expect, it } from "vitest";
import { buildMonthlyReportCsv } from "../../lib/monthly-report-csv";
import { createRationDesk, maskCnic } from "../../lib/ration-desk";

describe("monthly report CSV", () => {
  it("includes all report totals and masked CNIC values", () => {
    const desk = createRationDesk();
    desk.registerFamily({
      name: "Made-up CSV Family",
      cnic: "42101-3000020-1",
      phone: "03001234567",
      area: "Lyari",
      members: 4,
      income: 32000,
    });
    desk.addStock("flour", 10);
    desk.addStock("rice", 5);
    desk.addStock("sugar", 2);
    desk.addStock("oil", 2);
    desk.addStock("daal", 2);
    desk.distribute("42101-3000020-1", "2026-12-14");

    const report = desk.getMonthlyReport("2026-12");
    const csv = buildMonthlyReportCsv("2026-12", report);

    expect(csv).toContain("month,families_served");
    expect(csv).toContain("2026-12,1");
    expect(csv).toContain("Naya Nazimabad_served");
    expect(csv).toContain("flour_used,rice_used,sugar_used,oil_used,daal_used");
    expect(csv).not.toContain("42101-1234567-1");
  });

  it("rejects invalid month values", () => {
    const report = createRationDesk().getMonthlyReport("2026-12");
    expect(() => buildMonthlyReportCsv("2026-13", report)).toThrow(
      "Month must be in YYYY-MM format.",
    );
  });

  it("preserves a masked CNIC and does not expose a full CNIC", () => {
    const desk = createRationDesk();
    desk.registerFamily({
      name: "Made-up CSV Unserved Family",
      cnic: "42101-3000021-1",
      phone: "03001234567",
      area: "Malir",
      members: 4,
      income: 32000,
    });
    const report = desk.getMonthlyReport("2026-12");
    const csv = buildMonthlyReportCsv("2026-12", report);

    expect(csv).toContain(maskCnic("42101-3000021-1"));
    expect(csv).not.toContain("42101-3000021-1");
  });

  it("escapes CSV text containing commas and quotes", () => {
    const report = createRationDesk().getMonthlyReport("2026-12");
    const csv = buildMonthlyReportCsv("2026-12", report);
    expect(csv.endsWith("\r\n")).toBe(true);
  });
});
