import { describe, expect, it } from "vitest";
import { createRationDesk } from "../../lib/ration-desk";

describe("stock rules", () => {
  it("starts with zero quantities for all five items", () => {
    const desk = createRationDesk();

    expect(desk.getStock()).toEqual({
      flour: 0,
      rice: 0,
      sugar: 0,
      oil: 0,
      daal: 0,
    });
  });

  it("adds a valid whole-number quantity only to the selected item", () => {
    const desk = createRationDesk();

    expect(desk.addStock("flour", 25)).toEqual({ ok: true });
    expect(desk.getStock()).toEqual({
      flour: 25,
      rice: 0,
      sugar: 0,
      oil: 0,
      daal: 0,
    });
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid quantity %s without changing stock",
    (quantity) => {
      const desk = createRationDesk();
      const before = desk.getData();

      expect(desk.addStock("rice", quantity)).toMatchObject({ ok: false });
      expect(desk.getData()).toEqual(before);
    },
  );

  it("rejects an unknown item without changing stock", () => {
    const desk = createRationDesk();
    const before = desk.getData();

    expect(desk.addStock("beans", 10)).toEqual({
      ok: false,
      error: "Choose a valid stock item.",
    });
    expect(desk.getData()).toEqual(before);
  });

  it("rejects an addition that would exceed the safe-integer limit", () => {
    const desk = createRationDesk();
    desk.addStock("oil", Number.MAX_SAFE_INTEGER);

    expect(desk.addStock("oil", 1)).toEqual({
      ok: false,
      error: "Stock quantity is too large.",
    });
  });

  it("reports items below small-package thresholds", () => {
    const desk = createRationDesk();

    expect(desk.getLowStockItems()).toEqual([
      "flour",
      "rice",
      "sugar",
      "oil",
      "daal",
    ]);

    desk.addStock("flour", 10);
    desk.addStock("rice", 5);
    desk.addStock("sugar", 2);
    desk.addStock("oil", 2);
    desk.addStock("daal", 2);

    expect(desk.getLowStockItems()).toEqual([]);
  });

  it("uses the small package for 1-4 members", () => {
    const desk = createRationDesk({
      families: [
        {
          name: "Made-up Family",
          cnic: "42101-1234567-1",
          phone: "03001234567",
          area: "Lyari",
          members: 4,
          income: 32000,
          status: "eligible",
        },
      ],
      stock: { flour: 10, rice: 5, sugar: 2, oil: 2, daal: 2 },
    });

    expect(desk.distribute("42101-1234567-1", "2026-12-14")).toEqual({
      ok: true,
      slip: "RD-000001",
      package: { flour: 10, rice: 5, sugar: 2, oil: 2, daal: 2 },
    });
  });

  it("uses the large package for 5 or more members", () => {
    const desk = createRationDesk({
      families: [
        {
          name: "Made-up Family",
          cnic: "42101-1234567-2",
          phone: "03001234567",
          area: "Lyari",
          members: 5,
          income: 40000,
          status: "eligible",
        },
      ],
      stock: { flour: 20, rice: 10, sugar: 4, oil: 4, daal: 4 },
    });

    expect(desk.distribute("42101-1234567-2", "2026-12-14")).toEqual({
      ok: true,
      slip: "RD-000001",
      package: { flour: 20, rice: 10, sugar: 4, oil: 4, daal: 4 },
    });
  });
});
