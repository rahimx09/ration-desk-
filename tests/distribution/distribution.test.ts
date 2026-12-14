import { describe, expect, it } from "vitest";
import { createRationDesk } from "../../lib/ration-desk";

function addSmallFamilyStock(desk: ReturnType<typeof createRationDesk>) {
  for (const [item, quantity] of [
    ["flour", 10],
    ["rice", 5],
    ["sugar", 2],
    ["oil", 2],
    ["daal", 2],
  ] as const) {
    desk.addStock(item, quantity);
  }
}

describe("distribution rules", () => {
  it("distributes the small package and creates the first slip", () => {
    const desk = createRationDesk();
    desk.registerFamily({
      name: "Made-up Small Family",
      cnic: "42101-1000001-1",
      phone: "03001234567",
      area: "Lyari",
      members: 4,
      income: 32000,
    });
    addSmallFamilyStock(desk);

    expect(desk.distribute("42101-1000001-1", "2026-12-14")).toEqual({
      ok: true,
      slip: "RD-000001",
      package: { flour: 10, rice: 5, sugar: 2, oil: 2, daal: 2 },
    });
  });

  it("distributes the large package to 5 or more members", () => {
    const desk = createRationDesk();
    desk.registerFamily({
      name: "Made-up Large Family",
      cnic: "42101-1000002-2",
      phone: "03001234567",
      area: "Malir",
      members: 5,
      income: 40000,
    });
    for (const [item, quantity] of [
      ["flour", 20],
      ["rice", 10],
      ["sugar", 4],
      ["oil", 4],
      ["daal", 4],
    ] as const) {
      desk.addStock(item, quantity);
    }

    expect(desk.distribute("42101-1000002-2", "2026-12-14")).toEqual({
      ok: true,
      slip: "RD-000001",
      package: { flour: 20, rice: 10, sugar: 4, oil: 4, daal: 4 },
    });
  });

  it("refuses unregistered, review, and not-eligible families", () => {
    const desk = createRationDesk();

    expect(desk.distribute("42101-1000003-3", "2026-12-14")).toEqual({
      ok: false,
      error: "This CNIC is not registered.",
    });

    desk.registerFamily({
      name: "Made-up Review Family",
      cnic: "42101-1000004-4",
      phone: "03001234567",
      area: "Orangi",
      members: 4,
      income: 32001,
    });
    expect(desk.distribute("42101-1000004-4", "2026-12-14")).toEqual({
      ok: false,
      error: "This family needs supervisor review before receiving ration.",
    });

    desk.registerFamily({
      name: "Made-up Ineligible Family",
      cnic: "42101-1000005-5",
      phone: "03001234567",
      area: "Korangi",
      members: 4,
      income: 48001,
    });
    expect(desk.distribute("42101-1000005-5", "2026-12-14")).toEqual({
      ok: false,
      error: "This family is not eligible for ration.",
    });
  });

  it.each([
    "",
    "2026-2-14",
    "2026-12-32",
    "2026-02-29",
    "2026-12-14 ",
  ])("rejects invalid date %s", (date) => {
    const desk = createRationDesk();
    expect(desk.distribute("42101-1000006-6", date)).toEqual({
      ok: false,
      error: "Distribution date must be a valid date in YYYY-MM-DD format.",
    });
  });

  it("allows a valid leap day", () => {
    const desk = createRationDesk();
    desk.registerFamily({
      name: "Made-up Leap Family",
      cnic: "42101-1000007-7",
      phone: "03001234567",
      area: "Naya Nazimabad",
      members: 1,
      income: 8000,
    });
    for (const [item, quantity] of [
      ["flour", 10],
      ["rice", 5],
      ["sugar", 2],
      ["oil", 2],
      ["daal", 2],
    ] as const) {
      desk.addStock(item, quantity);
    }

    expect(desk.distribute("42101-1000007-7", "2028-02-29")).toMatchObject({
      ok: true,
    });
  });

  it("prevents a second distribution in the same month and allows a later month", () => {
    const desk = createRationDesk();
    desk.registerFamily({
      name: "Made-up Monthly Family",
      cnic: "42101-1000008-8",
      phone: "03001234567",
      area: "Lyari",
      members: 4,
      income: 32000,
    });
    desk.addStock("flour", 20);
    desk.addStock("rice", 10);
    desk.addStock("sugar", 4);
    desk.addStock("oil", 4);
    desk.addStock("daal", 4);

    expect(desk.distribute("42101-1000008-8", "2026-12-14").ok).toBe(true);
    expect(desk.distribute("42101-1000008-8", "2026-12-31")).toEqual({
      ok: false,
      error: "This family has already received ration this month.",
    });
    expect(desk.distribute("42101-1000008-8", "2027-01-01")).toMatchObject({
      ok: true,
      slip: "RD-000002",
    });
  });

  it("refuses insufficient stock without changing desk state", () => {
    const desk = createRationDesk();
    desk.registerFamily({
      name: "Made-up Stock Family",
      cnic: "42101-1000009-9",
      phone: "03001234567",
      area: "Lyari",
      members: 4,
      income: 32000,
    });
    desk.addStock("rice", 5);
    desk.addStock("sugar", 2);
    desk.addStock("oil", 2);
    desk.addStock("daal", 2);
    const before = desk.getData();

    expect(desk.distribute("42101-1000009-9", "2026-12-14")).toEqual({
      ok: false,
      error: "Not enough flour in stock to prepare this family's package.",
    });
    expect(desk.getData()).toEqual(before);
  });

  it("reduces stock exactly and returns sequential slips", () => {
    const desk = createRationDesk();
    desk.registerFamily({
      name: "Made-up Sequence Family",
      cnic: "42101-1000010-1",
      phone: "03001234567",
      area: "Lyari",
      members: 4,
      income: 32000,
    });
    desk.registerFamily({
      name: "Made-up Sequence Family Two",
      cnic: "42101-1000011-1",
      phone: "03001234567",
      area: "Malir",
      members: 1,
      income: 8000,
    });
    for (const [item, quantity] of [
      ["flour", 20],
      ["rice", 10],
      ["sugar", 4],
      ["oil", 4],
      ["daal", 4],
    ] as const) {
      desk.addStock(item, quantity);
    }

    expect(desk.distribute("42101-1000010-1", "2026-12-14")).toMatchObject({
      ok: true,
      slip: "RD-000001",
    });
    expect(desk.distribute("42101-1000011-1", "2026-12-14")).toMatchObject({
      ok: true,
      slip: "RD-000002",
    });
    expect(desk.getStock()).toEqual({
      flour: 0,
      rice: 0,
      sugar: 0,
      oil: 0,
      daal: 0,
    });
  });
});
