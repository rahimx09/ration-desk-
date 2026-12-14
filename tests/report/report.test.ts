import { describe, expect, it } from "vitest";
import { createRationDesk } from "../../lib/ration-desk";

function registerEligible(desk: ReturnType<typeof createRationDesk>, cnic: string, area: string, members = 4) {
  return desk.registerFamily({
    name: "Made-up Report Family",
    cnic,
    phone: "03001234567",
    area,
    members,
    income: members * 8000,
  });
}

describe("monthly report rules", () => {
  it("rejects invalid month values", () => {
    const desk = createRationDesk();
    expect(() => desk.getMonthlyReport("2026-13")).toThrow(
      "Month must be in YYYY-MM format.",
    );
    expect(() => desk.getMonthlyReport("2026-2")).toThrow(
      "Month must be in YYYY-MM format.",
    );
  });

  it("returns zero totals for a month with no distributions", () => {
    const desk = createRationDesk();
    registerEligible(desk, "42101-3000001-1", "Lyari");

    expect(desk.getMonthlyReport("2026-12")).toEqual({
      familiesServed: 0,
      byArea: {
        "Naya Nazimabad": 0,
        Orangi: 0,
        Korangi: 0,
        Lyari: 0,
        Malir: 0,
      },
      stockUsed: { flour: 0, rice: 0, sugar: 0, oil: 0, daal: 0 },
      notServed: ["42101-3000001-1"],
    });
  });

  it("counts area and package usage from successful distributions", () => {
    const desk = createRationDesk();
    registerEligible(desk, "42101-3000002-2", "Lyari", 4);
    registerEligible(desk, "42101-3000003-3", "Malir", 5);
    desk.addStock("flour", 30);
    desk.addStock("rice", 15);
    desk.addStock("sugar", 6);
    desk.addStock("oil", 6);
    desk.addStock("daal", 6);

    expect(desk.distribute("42101-3000002-2", "2026-12-10").ok).toBe(true);
    expect(desk.distribute("42101-3000003-3", "2026-12-11").ok).toBe(true);

    expect(desk.getMonthlyReport("2026-12")).toEqual({
      familiesServed: 2,
      byArea: {
        "Naya Nazimabad": 0,
        Orangi: 0,
        Korangi: 0,
        Lyari: 1,
        Malir: 1,
      },
      stockUsed: { flour: 30, rice: 15, sugar: 6, oil: 6, daal: 6 },
      notServed: [],
    });
  });

  it("excludes another month and excludes review and not-eligible families", () => {
    const desk = createRationDesk();
    registerEligible(desk, "42101-3000004-4", "Orangi", 4);
    desk.registerFamily({
      name: "Made-up Review Family",
      cnic: "42101-3000005-5",
      phone: "03001234567",
      area: "Korangi",
      members: 4,
      income: 32001,
    });
    desk.registerFamily({
      name: "Made-up Ineligible Family",
      cnic: "42101-3000006-6",
      phone: "03001234567",
      area: "Lyari",
      members: 4,
      income: 48001,
    });
    desk.addStock("flour", 10);
    desk.addStock("rice", 5);
    desk.addStock("sugar", 2);
    desk.addStock("oil", 2);
    desk.addStock("daal", 2);
    desk.distribute("42101-3000004-4", "2026-11-10");

    const report = desk.getMonthlyReport("2026-12");
    expect(report.familiesServed).toBe(0);
    expect(report.notServed).toEqual(["42101-3000004-4"]);
  });

  it("does not change report state or stock", () => {
    const desk = createRationDesk();
    registerEligible(desk, "42101-3000007-7", "Lyari");
    desk.addStock("flour", 10);
    desk.addStock("rice", 5);
    desk.addStock("sugar", 2);
    desk.addStock("oil", 2);
    desk.addStock("daal", 2);
    const before = desk.getData();

    desk.getMonthlyReport("2026-12");

    expect(desk.getData()).toEqual(before);
  });
});
