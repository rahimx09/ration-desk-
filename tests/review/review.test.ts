import { existsSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { createRationDesk } from "../../lib/ration-desk";
import { createFamilyStore } from "../../lib/family-store";
import { createReviewStore } from "../../lib/review-store";
import { createDistributionStore } from "../../lib/distribution-store";

const reviewInput = {
  name: "Made-up Review Case",
  cnic: "42101-4200001-1",
  phone: "03001234567",
  area: "Korangi",
  members: 4,
  income: 32001,
};

describe("supervisor review decisions", () => {
  it("approves a pending review as eligible and rejects a second decision", () => {
    const desk = createRationDesk();
    desk.registerFamily(reviewInput);
    expect(desk.decideReview(reviewInput.cnic, "approve")).toEqual({
      ok: true,
      status: "eligible",
    });
    expect(desk.decideReview(reviewInput.cnic, "reject", "Not eligible")).toEqual({
      ok: false,
      error: "This family does not have a pending review.",
    });
  });

  it("requires a reason to reject a review case", () => {
    const desk = createRationDesk();
    desk.registerFamily(reviewInput);
    const before = desk.getData();
    expect(desk.decideReview(reviewInput.cnic, "reject", "  ")).toEqual({
      ok: false,
      error: "A reason is required to reject a review case.",
    });
    expect(desk.getData()).toEqual(before);
  });

  it("persists a final rejection with actor and reason without distribution side effects", () => {
    const databasePath = join(tmpdir(), `ration-desk-review-${randomUUID()}.sqlite`);
    const familyStore = createFamilyStore(databasePath);
    familyStore.register(reviewInput);
    familyStore.close();
    const distributionStore = createDistributionStore(databasePath);
    distributionStore.close();

    const reviewStore = createReviewStore(databasePath);
    try {
      const pending = reviewStore.getPendingReviews();
      expect(pending).toEqual([{
        familyId: 1,
        name: "Made-up Review Case",
        maskedCnic: "42101-*******-1",
        area: "Korangi",
        members: 4,
        income: 32001,
      }]);

      expect(reviewStore.decide(pending[0].familyId, "reject", "Income was verified", "fake-supervisor-1")).toEqual({
        ok: true,
        status: "not_eligible",
        maskedCnic: "42101-*******-1",
      });
      expect(reviewStore.getPendingReviews()).toEqual([]);
      expect(reviewStore.decide(pending[0].familyId, "approve", "", "fake-supervisor-2")).toEqual({
        ok: false,
        error: "This family does not have a pending review.",
      });
      const database = new DatabaseSync(databasePath);
      try {
        expect(database.prepare("SELECT status FROM families WHERE cnic = ?").get(reviewInput.cnic))
          .toEqual({ status: "not_eligible" });
        const audit = database.prepare(
          "SELECT decision, reason, supervisor_user_id, decided_at FROM family_review_decisions WHERE family_cnic = ?",
        ).get(reviewInput.cnic);
        expect(audit).toMatchObject({
          decision: "reject",
          reason: "Income was verified",
          supervisor_user_id: "fake-supervisor-1",
        });
        expect(audit).toHaveProperty("decided_at", expect.any(String));
        expect(database.prepare("SELECT COUNT(*) AS count FROM distributions").get())
          .toEqual({ count: 0 });
        expect(database.prepare("SELECT quantity FROM stock WHERE item = 'flour'").get())
          .toEqual({ quantity: 0 });
      } finally {
        database.close();
      }
    } finally {
      reviewStore.close();
      if (existsSync(databasePath)) {
        unlinkSync(databasePath);
      }
    }
  });
});
