import { ensurePostgresSchema, withPostgresRead } from "./postgres-database";
import { readDatabaseInteger, readDatabaseString } from "./postgres-records";
import { ITEMS, maskCnic, type Item, type Status } from "./ration-desk";

export type FamilyStatusView = {
  name: string;
  maskedCnic: string;
  status: Status;
  currentMonth: string;
  currentMonthState: "received" | "available" | "pending_review" | "not_eligible";
  availableFromMonth: string | null;
  history: Array<{
    date: string;
    month: string;
    slip: string;
    package: Record<Item, number>;
  }>;
};

function nextMonth(month: string): string {
  const [yearText, monthText] = month.split("-");
  const year = Number(yearText);
  const monthNumber = Number(monthText);
  return monthNumber === 12
    ? `${year + 1}-01`
    : `${yearText}-${String(monthNumber + 1).padStart(2, "0")}`;
}

export function createPostgresFamilyStatusStore() {
  return {
    async getStatus(cnic: string, today = new Date()): Promise<FamilyStatusView | undefined> {
      if (!/^\d{5}-\d{7}-\d$/u.test(cnic)) {
        return undefined;
      }
      await ensurePostgresSchema();
      return withPostgresRead("family_status.read", async (client) => {
        const familyResult = await client.query(
          "SELECT name, cnic, status FROM families WHERE cnic = $1",
          [cnic],
        );
        const familyRow = familyResult.rows[0];
        if (!familyRow) {
          return undefined;
        }

        const statusText = readDatabaseString(familyRow, "status");
        if (statusText !== "eligible" && statusText !== "review" && statusText !== "not_eligible") {
          throw new Error("Invalid family status in family status database.");
        }
        const currentMonth = today.toISOString().slice(0, 7);
        if (!/^\d{4}-(0[1-9]|1[0-2])$/u.test(currentMonth)) {
          throw new RangeError("Current date is outside the supported report range.");
        }
        const historyResult = await client.query(`
          SELECT distribution_date, slip, flour, rice, sugar, oil, daal
          FROM distributions
          WHERE cnic = $1
          ORDER BY distribution_date DESC, id DESC
        `, [cnic]);
        const history = historyResult.rows.map((row) => {
          const date = readDatabaseString(row, "distribution_date");
          if (!/^\d{4}-\d{2}-\d{2}$/u.test(date)) {
            throw new Error("Invalid distribution date in family status database.");
          }
          const packageValues = Object.fromEntries(
            ITEMS.map((item) => [item, readDatabaseInteger(row, item)]),
          ) as Record<Item, number>;
          return {
            date,
            month: date.slice(0, 7),
            slip: readDatabaseString(row, "slip"),
            package: packageValues,
          };
        });

        const receivedThisMonth = history.some((record) => record.month === currentMonth);
        let currentMonthState: FamilyStatusView["currentMonthState"];
        let availableFromMonth: string | null;
        if (statusText === "review") {
          currentMonthState = "pending_review";
          availableFromMonth = null;
        } else if (statusText === "not_eligible") {
          currentMonthState = "not_eligible";
          availableFromMonth = null;
        } else if (receivedThisMonth) {
          currentMonthState = "received";
          availableFromMonth = nextMonth(currentMonth);
        } else {
          currentMonthState = "available";
          availableFromMonth = currentMonth;
        }

        return {
          name: readDatabaseString(familyRow, "name"),
          maskedCnic: maskCnic(readDatabaseString(familyRow, "cnic")),
          status: statusText,
          currentMonth,
          currentMonthState,
          availableFromMonth,
          history,
        };
      });
    },
  };
}
