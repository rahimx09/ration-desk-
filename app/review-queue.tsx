"use client";

import { useActionState } from "react";
import {
  decideFamilyReviewAction,
  type ReviewFormState,
} from "./account-actions";
import type { PendingReview } from "@/lib/review-store";

const initialState: ReviewFormState = { kind: "idle", message: "" };

function ReviewDecisionForm({ family }: { family: PendingReview }) {
  const [state, formAction, pending] = useActionState(decideFamilyReviewAction, initialState);
  return (
    <form action={formAction} className="review-form">
      <input type="hidden" name="familyId" value={family.familyId} />
      <label>
        Rejection reason (required to reject)
        <input name="reason" maxLength={500} />
      </label>
      <div className="review-actions">
        <button name="decision" value="approve" type="submit" disabled={pending}>
          Approve
        </button>
        <button name="decision" value="reject" type="submit" disabled={pending}>
          Reject
        </button>
      </div>
      {state.message && (
        <p
          className={state.kind === "error" ? "form-message error" : "form-message success"}
          role={state.kind === "error" ? "alert" : "status"}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}

export function ReviewQueue({ reviews }: { reviews: PendingReview[] }) {
  if (reviews.length === 0) {
    return <p>No families are waiting for review.</p>;
  }
  return (
    <div className="review-list">
      {reviews.map((family) => (
        <article className="review-card" key={family.familyId}>
          <h3>{family.name}</h3>
          <dl>
            <div><dt>CNIC</dt><dd>{family.maskedCnic}</dd></div>
            <div><dt>Area</dt><dd>{family.area}</dd></div>
            <div><dt>Household size</dt><dd>{family.members}</dd></div>
            <div><dt>Monthly income</dt><dd>Rs {family.income.toLocaleString()}</dd></div>
            <div><dt>Income per person</dt><dd>Rs {Math.floor(family.income / family.members).toLocaleString()}</dd></div>
          </dl>
          <ReviewDecisionForm family={family} />
        </article>
      ))}
    </div>
  );
}
