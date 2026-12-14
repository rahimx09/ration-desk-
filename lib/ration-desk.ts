/**
 * Ration Desk: the business rules.
 *
 * This file is the "contract". The lead's hidden tests call these exact names,
 * so keep every name, input and output below. You build the insides.
 *
 * Rules for this file:
 * - Only rules and data here. No React, no page code, no localStorage, no database.
 * - Every function returns a result. It never shows anything on the screen.
 */

export const AREAS = ["Naya Nazimabad", "Orangi", "Korangi", "Lyari", "Malir"] as const;
export const ITEMS = ["flour", "rice", "sugar", "oil", "daal"] as const;

export type Area = (typeof AREAS)[number];
export type Item = (typeof ITEMS)[number];
export type Status = "eligible" | "review" | "not_eligible";
export type ReviewDecision = "approve" | "reject";

/** What the volunteer types when registering a family. */
export type FamilyInput = {
  name: string;
  cnic: string; // like "42101-1234567-1"
  phone: string; // like "03001234567"
  area: string;
  members: number;
  income: number; // monthly income of the whole family, in rupees
};

export type Family = FamilyInput & { status: Status };

/** Every action returns { ok: true, ... } or { ok: false, error: "clear message" }. */
export type Fail = { ok: false; error: string };
export type Result<T = object> = ({ ok: true } & T) | Fail;

export type MonthlyReport = {
  familiesServed: number;
  byArea: Record<Area, number>; // every area, 0 if nobody was served there
  stockUsed: Record<Item, number>; // every item, 0 if none was used
  notServed: string[]; // CNICs of eligible families not served in this month, in the order they were registered
};

/** Serializable desk state; persistence is handled outside this module. */
export type DeskData = unknown;

export type RationDesk = {
  registerFamily(input: FamilyInput): Result<{ status: Status }>;
  getFamily(cnic: string): Family | undefined;
  addStock(item: string, quantity: number): Result;
  getStock(): Record<Item, number>;
  getLowStockItems(): Item[];
  distribute(cnic: string, date: string): Result<{ slip: string; package: Record<Item, number> }>; // date like "2026-12-14"
  decideReview(
    cnic: string,
    decision: ReviewDecision,
    reason?: string,
  ): Result<{ status: Status }>;
  getMonthlyReport(month: string): MonthlyReport; // month like "2026-12"
  getData(): DeskData;
};

/** Hides the middle of a CNIC: "42101-1234567-1" becomes "42101-*******-1". */
export function maskCnic(cnic: string): string {
  if (!/^\d{5}-\d{7}-\d$/.test(cnic)) {
    return "***";
  }

  return cnic.replace(/^(\d{5})-\d{7}-(\d)$/, "$1-*******-$2");
}

type DistributionRecord = {
  cnic: string;
  date: string;
  slip: string;
  package: Record<Item, number>;
};

type StoredDeskData = {
  families: Family[];
  stock: Record<Item, number>;
  distributions: DistributionRecord[];
  nextSlip: number;
};

const SMALL_PACKAGE: Record<Item, number> = {
  flour: 10,
  rice: 5,
  sugar: 2,
  oil: 2,
  daal: 2,
};

const LARGE_PACKAGE: Record<Item, number> = {
  flour: 20,
  rice: 10,
  sugar: 4,
  oil: 4,
  daal: 4,
};

const LOW_STOCK_LIMIT: Record<Item, number> = SMALL_PACKAGE;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStatus(value: unknown): value is Status {
  return value === "eligible" || value === "review" || value === "not_eligible";
}

function isArea(value: unknown): value is Area {
  return typeof value === "string" && AREAS.some((area) => area === value);
}

function isItem(value: unknown): value is Item {
  return typeof value === "string" && ITEMS.some((item) => item === value);
}

function isFamily(value: unknown): value is Family {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.name === "string" &&
    typeof value.cnic === "string" &&
    /^\d{5}-\d{7}-\d$/.test(value.cnic) &&
    typeof value.phone === "string" &&
    /^03\d{9}$/.test(value.phone) &&
    isArea(value.area) &&
    Number.isInteger(value.members) &&
    typeof value.members === "number" &&
    value.members >= 1 &&
    value.members <= 20 &&
    Number.isSafeInteger(value.income) &&
    typeof value.income === "number" &&
    value.income >= 0 &&
    isStatus(value.status)
  );
}

function isStock(value: unknown): value is Record<Item, number> {
  if (!isRecord(value)) {
    return false;
  }

  return ITEMS.every(
    (item) =>
      Number.isSafeInteger(value[item]) &&
      typeof value[item] === "number" &&
      value[item] >= 0,
  );
}

function isDistribution(value: unknown): value is DistributionRecord {
  if (!isRecord(value) || typeof value.cnic !== "string" || typeof value.slip !== "string") {
    return false;
  }

  return (
    isValidDate(value.date) &&
    isStock(value.package)
  );
}

function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function makeDefaultStock(): Record<Item, number> {
  return { flour: 0, rice: 0, sugar: 0, oil: 0, daal: 0 };
}

function loadSavedData(saved?: DeskData): StoredDeskData {
  if (saved === undefined) {
    return {
      families: [],
      stock: makeDefaultStock(),
      distributions: [],
      nextSlip: 1,
    };
  }

  if (!isRecord(saved)) {
    throw new TypeError("Saved ration desk data must be an object.");
  }

  const families = saved.families === undefined ? [] : saved.families;
  const stock = saved.stock === undefined ? makeDefaultStock() : saved.stock;
  const distributions = saved.distributions === undefined ? [] : saved.distributions;
  const nextSlip = saved.nextSlip === undefined ? 1 : saved.nextSlip;

  if (!Array.isArray(families) || !families.every(isFamily)) {
    throw new TypeError("Saved family data is invalid.");
  }
  if (!isStock(stock)) {
    throw new TypeError("Saved stock data is invalid.");
  }
  if (!Array.isArray(distributions) || !distributions.every(isDistribution)) {
    throw new TypeError("Saved distribution data is invalid.");
  }
  if (!Number.isSafeInteger(nextSlip) || typeof nextSlip !== "number" || nextSlip < 1) {
    throw new TypeError("Saved slip number is invalid.");
  }
  if (new Set(families.map((family) => family.cnic)).size !== families.length) {
    throw new TypeError("Saved family data contains duplicate CNICs.");
  }

  const registeredCnics = new Set(families.map((family) => family.cnic));
  if (distributions.some((distribution) => !registeredCnics.has(distribution.cnic))) {
    throw new TypeError("Saved distribution data references an unknown family.");
  }

  return {
    families: families.map((family) => ({ ...family })),
    stock: { ...stock },
    distributions: distributions.map((distribution) => ({
      ...distribution,
      package: { ...distribution.package },
    })),
    nextSlip,
  };
}

function getEligibilityStatus(income: number, members: number): Status {
  if (income <= 8000 * members) {
    return "eligible";
  }
  if (income <= 12000 * members) {
    return "review";
  }
  return "not_eligible";
}

function clonePackage(packageContents: Record<Item, number>): Record<Item, number> {
  return { ...packageContents };
}

/**
 * Makes a desk. With saved data (from getData), it continues from that data.
 * Each desk keeps its own data: two desks never share families, stock or slips.
 */
export function createRationDesk(saved?: DeskData): RationDesk {
  const data = loadSavedData(saved);

  return {
    registerFamily(input) {
      if (!isRecord(input)) {
        return { ok: false, error: "Enter all family details." };
      }

      if (typeof input.name !== "string" || input.name.trim().length === 0) {
        return { ok: false, error: "Head of family name is required." };
      }
      if (typeof input.cnic !== "string" || !/^\d{5}-\d{7}-\d$/.test(input.cnic)) {
        return { ok: false, error: "CNIC must be in the format 42101-1234567-1." };
      }
      if (typeof input.phone !== "string" || !/^03\d{9}$/.test(input.phone)) {
        return { ok: false, error: "Phone must be 11 digits and start with 03." };
      }
      if (!isArea(input.area)) {
        return { ok: false, error: "Choose one of the listed areas." };
      }
      if (
        typeof input.members !== "number" ||
        !Number.isInteger(input.members) ||
        input.members < 1 ||
        input.members > 20
      ) {
        return { ok: false, error: "Family members must be a whole number from 1 to 20." };
      }
      if (
        typeof input.income !== "number" ||
        !Number.isSafeInteger(input.income) ||
        input.income < 0
      ) {
        return { ok: false, error: "Monthly family income must be a non-negative whole number." };
      }
      if (data.families.some((family) => family.cnic === input.cnic)) {
        return { ok: false, error: "This CNIC is already registered." };
      }

      const status = getEligibilityStatus(input.income, input.members);
      data.families.push({
        name: input.name,
        cnic: input.cnic,
        phone: input.phone,
        area: input.area,
        members: input.members,
        income: input.income,
        status,
      });

      return { ok: true, status };
    },

    getFamily(cnic) {
      const family = data.families.find((savedFamily) => savedFamily.cnic === cnic);
      return family ? { ...family } : undefined;
    },

    addStock(item, quantity) {
      if (!isItem(item)) {
        return { ok: false, error: "Choose a valid stock item." };
      }
      if (!Number.isSafeInteger(quantity) || quantity <= 0) {
        return { ok: false, error: "Stock quantity must be a whole number above 0." };
      }
      if (data.stock[item] + quantity > Number.MAX_SAFE_INTEGER) {
        return { ok: false, error: "Stock quantity is too large." };
      }

      data.stock[item] += quantity;
      return { ok: true };
    },

    getStock() {
      return { ...data.stock };
    },

    getLowStockItems() {
      return ITEMS.filter((item) => data.stock[item] < LOW_STOCK_LIMIT[item]);
    },

    distribute(cnic, date) {
      if (!isValidDate(date)) {
        return { ok: false, error: "Distribution date must be a valid date in YYYY-MM-DD format." };
      }

      const family = data.families.find((savedFamily) => savedFamily.cnic === cnic);
      if (!family) {
        return { ok: false, error: "This CNIC is not registered." };
      }
      if (family.status === "review") {
        return { ok: false, error: "This family needs supervisor review before receiving ration." };
      }
      if (family.status === "not_eligible") {
        return { ok: false, error: "This family is not eligible for ration." };
      }

      const month = date.slice(0, 7);
      if (data.distributions.some(
        (distribution) => distribution.cnic === cnic && distribution.date.slice(0, 7) === month,
      )) {
        return { ok: false, error: "This family has already received ration this month." };
      }

      const packageContents = family.members <= 4 ? SMALL_PACKAGE : LARGE_PACKAGE;
      const insufficientItem = ITEMS.find((item) => data.stock[item] < packageContents[item]);
      if (insufficientItem) {
        return {
          ok: false,
          error: `Not enough ${insufficientItem} in stock to prepare this family's package.`,
        };
      }

      const slip = `RD-${String(data.nextSlip).padStart(6, "0")}`;
      const packageCopy = clonePackage(packageContents);
      for (const item of ITEMS) {
        data.stock[item] -= packageContents[item];
      }
      data.distributions.push({ cnic, date, slip, package: packageCopy });
      data.nextSlip += 1;

      return { ok: true, slip, package: packageCopy };
    },

    decideReview(cnic, decision, reason) {
      if (!/^\d{5}-\d{7}-\d$/.test(cnic)) {
        return { ok: false, error: "Enter a valid registered family CNIC." };
      }
      if (decision !== "approve" && decision !== "reject") {
        return { ok: false, error: "Choose approve or reject." };
      }
      const family = data.families.find((savedFamily) => savedFamily.cnic === cnic);
      if (!family) {
        return { ok: false, error: "This family is not registered." };
      }
      if (family.status !== "review") {
        return { ok: false, error: "This family does not have a pending review." };
      }
      if (decision === "reject" && (typeof reason !== "string" || reason.trim().length === 0)) {
        return { ok: false, error: "A reason is required to reject a review case." };
      }

      const status: Status = decision === "approve" ? "eligible" : "not_eligible";
      family.status = status;
      return { ok: true, status };
    },

    getMonthlyReport(month) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        throw new RangeError("Month must be in YYYY-MM format.");
      }

      const byArea: Record<Area, number> = {
        "Naya Nazimabad": 0,
        Orangi: 0,
        Korangi: 0,
        Lyari: 0,
        Malir: 0,
      };
      const stockUsed = makeDefaultStock();
      const distributions = data.distributions.filter(
        (distribution) => distribution.date.slice(0, 7) === month,
      );

      for (const distribution of distributions) {
        const family = data.families.find((savedFamily) => savedFamily.cnic === distribution.cnic);
        if (!family) {
          throw new Error("Distribution data references an unknown family.");
        }
        if (!isArea(family.area)) {
          throw new Error("Distribution data references a family with an invalid area.");
        }
        byArea[family.area] += 1;
        for (const item of ITEMS) {
          stockUsed[item] += distribution.package[item];
        }
      }

      const servedCnics = new Set(distributions.map((distribution) => distribution.cnic));

      return {
        familiesServed: distributions.length,
        byArea,
        stockUsed,
        notServed: data.families
          .filter((family) => family.status === "eligible" && !servedCnics.has(family.cnic))
          .map((family) => family.cnic),
      };
    },

    getData() {
      return {
        families: data.families.map((family) => ({ ...family })),
        stock: { ...data.stock },
        distributions: data.distributions.map((distribution) => ({
          ...distribution,
          package: { ...distribution.package },
        })),
        nextSlip: data.nextSlip,
      };
    },
  };
}
