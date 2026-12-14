import { AREAS, createRationDesk, maskCnic, type Area, type Family, type FamilyInput, type Result, type Status } from "./ration-desk";
import { ensurePostgresSchema, withPostgresTransaction } from "./postgres-database";
import { isPostgresUniqueViolation, readDatabaseInteger, readDatabaseString } from "./postgres-records";

type FamilyRegistration = Result<{ status: Status; maskedCnic: string }>;

function readFamily(row: Record<string, unknown>): Family {
  const area = readDatabaseString(row, "area");
  const status = readDatabaseString(row, "status");
  if (!AREAS.includes(area as Area)) {
    throw new Error("Invalid area value in family database.");
  }
  if (status !== "eligible" && status !== "review" && status !== "not_eligible") {
    throw new Error("Invalid status value in family database.");
  }
  return {
    name: readDatabaseString(row, "name"),
    cnic: readDatabaseString(row, "cnic"),
    phone: readDatabaseString(row, "phone"),
    area: area as Area,
    members: readDatabaseInteger(row, "members"),
    income: readDatabaseInteger(row, "income"),
    status,
  };
}

export function createPostgresFamilyStore() {
  return {
    async register(input: FamilyInput): Promise<FamilyRegistration> {
      await ensurePostgresSchema();
      try {
        return await withPostgresTransaction("family.register", async (client) => {
          const { rows } = await client.query(`
            SELECT name, cnic, phone, area, members, income, status
            FROM families
            ORDER BY id
          `);
          const families = rows.map((row) => readFamily(row));
          const result = createRationDesk({ families }).registerFamily(input);
          if (!result.ok) {
            return result;
          }

          await client.query(`
            INSERT INTO families (name, cnic, phone, area, members, income, status)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
          `, [
            input.name,
            input.cnic,
            input.phone,
            input.area,
            input.members,
            input.income,
            result.status,
          ]);
          return {
            ok: true,
            status: result.status,
            maskedCnic: maskCnic(input.cnic),
          };
        });
      } catch (error) {
        if (isPostgresUniqueViolation(error, "families_cnic_key")) {
          return { ok: false, error: "This CNIC is already registered." };
        }
        throw error;
      }
    },
  };
}
