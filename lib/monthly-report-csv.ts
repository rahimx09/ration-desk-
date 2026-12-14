import { AREAS, ITEMS, maskCnic, type MonthlyReport } from "./ration-desk";

function escapeCsv(value: string | number): string {
  const text = String(value);
  if (/[",\r\n]/u.test(text)) {
    return `"${text.replace(/"/gu, '""')}"`;
  }
  return text;
}

function maskReportCnic(cnic: string): string {
  if (/^\d{5}-\*{7}-\d$/u.test(cnic)) {
    return cnic;
  }
  return maskCnic(cnic);
}

export function buildMonthlyReportCsv(month: string, report: MonthlyReport): string {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/u.test(month)) {
    throw new RangeError("Month must be in YYYY-MM format.");
  }

  const rows: Array<Array<string | number>> = [
    ["month", "families_served", ...AREAS.map((area) => `${area}_served`), ...ITEMS.map((item) => `${item}_used`) , "eligible_not_served"],
    [
      month,
      report.familiesServed,
      ...AREAS.map((area) => report.byArea[area]),
      ...ITEMS.map((item) => report.stockUsed[item]),
      report.notServed.map(maskReportCnic).join("; "),
    ],
  ];

  return `${rows.map((row) => row.map(escapeCsv).join(",")).join("\r\n")}\r\n`;
}
