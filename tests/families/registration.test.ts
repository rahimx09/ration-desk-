import { describe, expect, it } from "vitest";
import {
  AREAS,
  createRationDesk,
  maskCnic,
  type FamilyInput,
} from "../../lib/ration-desk";

const validFamily: FamilyInput = {
  name: "Sample Family",
  cnic: "42101-1234567-1",
  phone: "03001234567",
  area: "Korangi",
  members: 4,
  income: 32000,
};

describe("family registration", () => {
  it("registers valid details and assigns the eligibility status", () => {
    const desk = createRationDesk();

    expect(desk.registerFamily(validFamily)).toEqual({ ok: true, status: "eligible" });
    expect(desk.getFamily(validFamily.cnic)).toEqual({
      ...validFamily,
      status: "eligible",
    });
  });

  it.each([
    ["blank name", { ...validFamily, name: "   " }],
    ["malformed CNIC", { ...validFamily, cnic: "4210112345671" }],
    ["malformed phone", { ...validFamily, phone: "0300123456" }],
    ["phone with a wrong prefix", { ...validFamily, phone: "04001234567" }],
    ["phone containing a non-digit", { ...validFamily, phone: "0300123456A" }],
    ["unlisted area", { ...validFamily, area: "Gulshan" }],
    ["zero members", { ...validFamily, members: 0 }],
    ["too many members", { ...validFamily, members: 21 }],
    ["fractional members", { ...validFamily, members: 2.5 }],
    ["non-numeric members", { ...validFamily, members: Number.NaN }],
    ["negative income", { ...validFamily, income: -1 }],
    ["fractional income", { ...validFamily, income: 100.5 }],
    ["non-numeric income", { ...validFamily, income: Number.NaN }],
    ["unsafe income", { ...validFamily, income: Number.MAX_SAFE_INTEGER + 1 }],
  ])("rejects %s without saving a family", (_case, input) => {
    const desk = createRationDesk();

    expect(desk.registerFamily(input)).toMatchObject({ ok: false });
    expect(desk.getFamily(validFamily.cnic)).toBeUndefined();
    expect((desk.getData() as { families: unknown[] }).families).toHaveLength(0);
  });

  it.each(AREAS)("accepts the configured area %s", (area) => {
    const desk = createRationDesk();

    expect(desk.registerFamily({ ...validFamily, area })).toMatchObject({ ok: true });
  });

  it("accepts zero income and both supported member-count endpoints", () => {
    const desk = createRationDesk();

    expect(
      desk.registerFamily({ ...validFamily, cnic: "42101-1234567-2", members: 1, income: 0 }),
    ).toEqual({ ok: true, status: "eligible" });
    expect(
      desk.registerFamily({ ...validFamily, cnic: "42101-1234567-3", members: 20, income: 0 }),
    ).toEqual({ ok: true, status: "eligible" });
  });

  it.each([
    [32000, "eligible"],
    [32001, "review"],
    [48000, "review"],
    [48001, "not_eligible"],
  ] as const)("classifies income %i for a four-person family as %s", (income, status) => {
    const desk = createRationDesk();

    expect(
      desk.registerFamily({ ...validFamily, cnic: "42101-1234567-4", income }),
    ).toEqual({ ok: true, status });
  });

  it("rejects duplicate CNICs and leaves the saved family unchanged", () => {
    const desk = createRationDesk();
    expect(desk.registerFamily(validFamily).ok).toBe(true);
    const before = desk.getData();

    expect(desk.registerFamily({ ...validFamily, name: "Another Family" })).toEqual({
      ok: false,
      error: "This CNIC is already registered.",
    });
    expect(desk.getData()).toEqual(before);
  });

  it("masks valid CNICs and does not expose malformed values", () => {
    expect(maskCnic("42101-1234567-1")).toBe("42101-*******-1");
    expect(maskCnic("not-a-cnic")).toBe("***");
  });

  it("restores registered families from serialized desk data", () => {
    const firstDesk = createRationDesk();
    firstDesk.registerFamily(validFamily);

    const restoredDesk = createRationDesk(firstDesk.getData());
    expect(restoredDesk.getFamily(validFamily.cnic)).toEqual({
      ...validFamily,
      status: "eligible",
    });
    expect(restoredDesk.registerFamily(validFamily)).toMatchObject({ ok: false });
  });

  it("blocks a family with pending review from distribution", () => {
    const desk = createRationDesk();
    const reviewFamily = { ...validFamily, income: 32001 };
    desk.registerFamily(reviewFamily);

    expect(desk.distribute(reviewFamily.cnic, "2026-12-14")).toEqual({
      ok: false,
      error: "This family needs supervisor review before receiving ration.",
    });
  });
});
