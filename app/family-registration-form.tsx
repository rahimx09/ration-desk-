"use client";

import { useActionState } from "react";
import { registerFamilyAction, type FamilyFormState } from "./actions";
import { AREAS } from "@/lib/ration-desk";

const initialState: FamilyFormState = { kind: "idle", message: "" };

export function FamilyRegistrationForm() {
  const [state, formAction, pending] = useActionState(registerFamilyAction, initialState);

  return (
    <form action={formAction} className="family-form">
      <label>
        Head of family
        <input name="name" type="text" autoComplete="name" required />
      </label>

      <label>
        CNIC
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
        <span className="field-hint">Entered CNIC is obscured and shown masked after registration.</span>
      </label>

      <label>
        Phone
        <input
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="03001234567"
          pattern="03\d{9}"
          title="Enter 11 digits beginning with 03."
          required
        />
      </label>

      <label>
        Area
        <select name="area" defaultValue="" required>
          <option value="" disabled>
            Choose an area
          </option>
          {AREAS.map((area) => (
            <option value={area} key={area}>
              {area}
            </option>
          ))}
        </select>
      </label>

      <label>
        Family members
        <input name="members" type="number" min="1" max="20" step="1" required />
      </label>

      <label>
        Monthly family income (Rs)
        <input name="income" type="number" min="0" step="1" required />
      </label>

      <button type="submit" disabled={pending}>
        {pending ? "Registering..." : "Register family"}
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
