import { AREAS, createRationDesk, maskCnic, type Area, type Family, type ReviewDecision, type Status } from "./ration-desk";
import { ensurePostgresSchema, withPostgresRead, withPostgresTransaction } from "./postgres-database";
import { isPostgresUniqueViolation, readDatabaseInteger, readDatabaseString } from "./postgres-records";

export type PendingReview = {
  familyId: number;
  name: string;
  maskedCnic: string;
  area: Area;
  members: number;
  income: number;
};

function readFamily(row: Record<string, unknown>): Family {
  const area = readDatabaseString(row, "area");
  const status = readDatabaseString(row, "status");
  if (!AREAS.includes(area as Area)) {
    throw new Error("Invalid area value in review database.");
  }
  if (status !== "eligible" && status !== "review" && status !== "not_eligible") {
    throw new Error("Invalid status value in review database.");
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

export function createPostgresReviewStore() {
  return {
    async getPendingReviews(): Promise<PendingReview[]> {
      await ensurePostgresSchema();
      return withPostgresRead("review.queue.read", async (client) => {
        const { rows } = await client.query(`
          SELECT id, name, cnic, area, members, income
          FROM families
          WHERE status = 'review'
          ORDER BY id
        `);
        return rows.map((row) => {
          const area = readDatabaseString(row, "area");
          if (!AREAS.includes(area as Area)) {
            throw new Error("Invalid area value in review database.");
          }
          return {
            familyId: readDatabaseInteger(row, "id"),
            name: readDatabaseString(row, "name"),
            maskedCnic: maskCnic(readDatabaseString(row, "cnic")),
            area: area as Area,
            members: readDatabaseInteger(row, "members"),
            income: readDatabaseInteger(row, "income"),
          };
        });
      });
    },

    async decide(
      familyId: number,
      decision: ReviewDecision,
      reason: string,
      supervisorId: string,
    ): Promise<
      | { ok: true; status: Status; maskedCnic: string }
      | { ok: false; error: string }
    > {
      if (!Number.isSafeInteger(familyId) || familyId < 1) {
        return { ok: false, error: "Choose a valid review case." };
      }
      await ensurePostgresSchema();
      try {
        return await withPostgresTransaction("review.decision.create", async (client) => {
          const familyResult = await client.query(`
            SELECT id, name, cnic, phone, area, members, income, status
            FROM families
            WHERE id = $1
            FOR UPDATE
          `, [familyId]);
          const familyRow = familyResult.rows[0];
          if (!familyRow) {
            return { ok: false, error: "This family does not have a pending review." };
          }
          const family = readFamily(familyRow);
          const allFamilies = await client.query(`
            SELECT name, cnic, phone, area, members, income, status
            FROM families
            ORDER BY id
          `);
          const result = createRationDesk({
            families: allFamilies.rows.map((row) => readFamily(row)),
          }).decideReview(family.cnic, decision, reason);
          if (!result.ok) {
            return result;
          }

          const update = await client.query(
            "UPDATE families SET status = $1 WHERE id = $2 AND status = 'review'",
            [result.status, familyId],
          );
          if (update.rowCount !== 1) {
            return { ok: false, error: "This family does not have a pending review." };
          }
          await client.query(`
            INSERT INTO family_review_decisions (
              family_cnic, decision, resulting_status, reason, supervisor_user_id
            ) VALUES ($1, $2, $3, $4, $5)
          `, [
            family.cnic,
            decision,
            result.status,
            decision === "reject" ? reason.trim() : null,
            supervisorId,
          ]);
          return {
            ok: true,
            status: result.status,
            maskedCnic: maskCnic(family.cnic),
          };
        });
      } catch (error) {
        if (isPostgresUniqueViolation(error, "family_review_decisions_family_cnic_key")) {
          return { ok: false, error: "This review case has already been decided." };
        }
        throw error;
      }
    },
  };
}
