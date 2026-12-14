import {
  AREAS,
  ITEMS,
  createRationDesk,
  maskCnic,
  type Area,
  type DeskData,
  type Family,
  type Item,
  type Status,
} from "./ration-desk";
import { ensurePostgresSchema, withPostgresTransaction } from "./postgres-database";
import { isPostgresUniqueViolation, readDatabaseInteger, readDatabaseString } from "./postgres-records";

type DistributionSuccess = {
  slip: string;
  package: Record<Item, number>;
  maskedCnic: string;
};

type DistributionView =
  | ({ ok: true } & DistributionSuccess)
  | { ok: false; error: string };

type DistributionRecord = {
  cnic: string;
  date: string;
  slip: string;
  package: Record<Item, number>;
};

function readFamily(row: Record<string, unknown>): Family {
  const area = readDatabaseString(row, "area");
  const status = readDatabaseString(row, "status");
  if (!AREAS.includes(area as Area)) {
    throw new Error("Invalid area value in distribution database.");
  }
  if (status !== "eligible" && status !== "review" && status !== "not_eligible") {
    throw new Error("Invalid status value in distribution database.");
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

function readSlipNumber(slip: string): number {
  const match = /^RD-(\d+)$/u.exec(slip);
  if (!match) {
    throw new Error("Invalid saved slip number.");
  }
  const number = Number(match[1]);
  if (!Number.isSafeInteger(number) || number < 1) {
    throw new Error("Invalid saved slip number.");
  }
  return number;
}

function readDistributions(rows: Array<Record<string, unknown>>): DistributionRecord[] {
  return rows.map((row) => ({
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
}

export function createPostgresDistributionStore() {
  return {
    async distribute(cnic: string, date: string): Promise<DistributionView> {
      await ensurePostgresSchema();
      try {
        return await withPostgresTransaction("distribution.create", async (client) => {
          const familyRows = await client.query(`
            SELECT name, cnic, phone, area, members, income, status
            FROM families
            ORDER BY id
            FOR UPDATE
          `);
          const stockRows = await client.query(
            "SELECT item, quantity FROM stock ORDER BY item FOR UPDATE",
          );
          const distributionRows = await client.query(`
            SELECT cnic, distribution_date, slip, flour, rice, sugar, oil, daal
            FROM distributions
            ORDER BY id
          `);
          const distributions = readDistributions(distributionRows.rows);
          const nextSlip = distributions.length === 0
            ? 1
            : Math.max(...distributions.map((distribution) => readSlipNumber(distribution.slip))) + 1;
          if (!Number.isSafeInteger(nextSlip)) {
            throw new Error("Saved slip sequence is too large.");
          }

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
              throw new Error("Invalid item value in distribution database.");
            }
            stock[item as Item] = readDatabaseInteger(row, "quantity");
            foundItems.add(item as Item);
          }
          for (const item of ITEMS) {
            if (!foundItems.has(item)) {
              throw new Error(`Missing ${item} stock in distribution database.`);
            }
          }

          const saved: DeskData = {
            families: familyRows.rows.map((row) => readFamily(row)),
            stock,
            distributions,
            nextSlip,
          };
          const result = createRationDesk(saved).distribute(cnic, date);
          if (!result.ok) {
            return result;
          }

          await client.query(`
            INSERT INTO distributions (
              cnic, distribution_date, distribution_month, slip,
              flour, rice, sugar, oil, daal
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          `, [
            cnic,
            date,
            date.slice(0, 7),
            result.slip,
            result.package.flour,
            result.package.rice,
            result.package.sugar,
            result.package.oil,
            result.package.daal,
          ]);
          const updatedStock = createRationDesk(saved);
          const stockResult = updatedStock.distribute(cnic, date);
          if (!stockResult.ok) {
            throw new Error("Distribution state changed during the transaction.");
          }
          const newStock = updatedStock.getStock();
          for (const item of ITEMS) {
            await client.query("UPDATE stock SET quantity = $1 WHERE item = $2", [
              newStock[item],
              item,
            ]);
          }
          return {
            ok: true,
            slip: result.slip,
            package: { ...result.package },
            maskedCnic: maskCnic(cnic),
          };
        });
      } catch (error) {
        if (isPostgresUniqueViolation(error, "distributions_cnic_distribution_month_key")) {
          return { ok: false, error: "This family has already received ration this month." };
        }
        throw error;
      }
    },
  };
}
