import {
  AREAS,
  ITEMS,
  createRationDesk,
  maskCnic,
  type Area,
  type DeskData,
  type Family,
  type Item,
  type MonthlyReport,
  type Status,
} from "./ration-desk";
import { ensurePostgresSchema, withPostgresRead } from "./postgres-database";
import { readDatabaseInteger, readDatabaseString } from "./postgres-records";

export type PublicMonthlyReport = Omit<MonthlyReport, "notServed"> & {
  notServed: string[];
};

function readFamily(row: Record<string, unknown>): Family {
  const area = readDatabaseString(row, "area");
  const status = readDatabaseString(row, "status");
  if (!AREAS.includes(area as Area)) {
    throw new Error("Invalid area value in report database.");
  }
  if (status !== "eligible" && status !== "review" && status !== "not_eligible") {
    throw new Error("Invalid status value in report database.");
  }
  return {
    name: readDatabaseString(row, "name"),
    cnic: readDatabaseString(row, "cnic"),
    phone: readDatabaseString(row, "phone"),
    area: area as Area,
    members: readDatabaseInteger(row, "members"),
    income: readDatabaseInteger(row, "income"),
    status: status as Status,
  };
}

export function createPostgresReportStore() {
  return {
    async getMonthlyReport(month: string): Promise<PublicMonthlyReport> {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        throw new RangeError("Month must be in YYYY-MM format.");
      }
      await ensurePostgresSchema();
      return withPostgresRead("report.month.read", async (client) => {
        const familyRows = await client.query(`
          SELECT name, cnic, phone, area, members, income, status
          FROM families
          ORDER BY id
        `);
        const stockRows = await client.query("SELECT item, quantity FROM stock");
        const stock = {
          flour: 0,
          rice: 0,
          sugar: 0,
          oil: 0,
          daal: 0,
        } satisfies Record<Item, number>;
        const foundItems = new Set<Item>();
        for (const row of stockRows.rows) {
          const item = readDatabaseString(row, "item");
          if (!ITEMS.includes(item as Item)) {
            throw new Error("Invalid item value in report database.");
          }
          stock[item as Item] = readDatabaseInteger(row, "quantity");
          foundItems.add(item as Item);
        }
        for (const item of ITEMS) {
          if (!foundItems.has(item)) {
            throw new Error(`Missing ${item} stock in report database.`);
          }
        }

        const distributionRows = await client.query(`
          SELECT cnic, distribution_date, slip, flour, rice, sugar, oil, daal
          FROM distributions
          ORDER BY id
        `);
        const distributions = distributionRows.rows.map((row) => ({
          cnic: readDatabaseString(row, "cnic"),
          date: readDatabaseString(row, "distribution_date"),
          slip: readDatabaseString(row, "slip"),
          package: {
            flour: readDatabaseInteger(row, "flour"),
            rice: readDatabaseInteger(row, "rice"),
            sugar: readDatabaseInteger(row, "sugar"),
            oil: readDatabaseInteger(row, "oil"),
            daal: readDatabaseInteger(row, "daal"),
          },
        }));
        const saved: DeskData = {
          families: familyRows.rows.map((row) => readFamily(row)),
          stock,
          distributions,
          nextSlip: distributions.length + 1,
        };
        const report = createRationDesk(saved).getMonthlyReport(month);
        return {
          ...report,
          notServed: report.notServed.map((cnic) => maskCnic(cnic)),
        };
      });
    },
  };
}
