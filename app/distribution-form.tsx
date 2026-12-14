"use client";

import { useActionState } from "react";
import { distributeAction, type DistributionFormState } from "./actions";

const initialState: DistributionFormState = { kind: "idle", message: "" };

export function DistributionForm() {
  const [state, formAction, pending] = useActionState(distributeAction, initialState);

  return (
    <form action={formAction} className="distribution-form">
      <label>
        Family CNIC
        <input
          name="cnic"
          type="password"
          inputMode="text"
          autoComplete="off"
          placeholder="42101-1234567-1"
          pattern="\d{5}-\d{7}-\d"
          title="Use the format 42101-1234567-1."
          required
        />
        <span className="field-hint">The CNIC is masked in every result.</span>
      </label>

      <label>
        Distribution date
        <input name="date" type="date" required />
      </label>

      <button type="submit" disabled={pending}>
        {pending ? "Processing..." : "Distribute ration"}
      </button>

      {state.message && (
        <p
          className={state.kind === "error" ? "form-message error" : "form-message success"}
          role={state.kind === "error" ? "alert" : "status"}
          aria-live={state.kind === "error" ? "assertive" : "polite"}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
