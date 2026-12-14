"use client";

import { useActionState } from "react";
import {
  createStaffAccountAction,
  linkFamilyAccountAction,
  type ProvisionFormState,
} from "./account-actions";

const initialState: ProvisionFormState = { kind: "idle", message: "" };

function Credentials({ state }: { state: ProvisionFormState }) {
  if (state.kind !== "success" || !state.username || !state.password) {
    return null;
  }
  return (
    <dl className="credential-result" aria-label="One-time account credentials">
      {state.maskedFamilyCnic && (
        <div>
          <dt>Linked family</dt>
          <dd>{state.maskedFamilyCnic}</dd>
        </div>
      )}
      <div>
        <dt>Username</dt>
        <dd>{state.username}</dd>
      </div>
      <div>
        <dt>Temporary password</dt>
        <dd>{state.password}</dd>
      </div>
    </dl>
  );
}

function AccountMessage({ state }: { state: ProvisionFormState }) {
  if (!state.message) {
    return null;
  }
  return (
    <>
      <p
        className={state.kind === "error" ? "form-message error" : "form-message success"}
        role={state.kind === "error" ? "alert" : "status"}
      >
        {state.message}
      </p>
      <Credentials state={state} />
    </>
  );
}

export function StaffAccountForm() {
  const [state, formAction, pending] = useActionState(createStaffAccountAction, initialState);
  return (
    <form action={formAction} className="auth-form">
      <label>
        Staff name
        <input name="name" autoComplete="off" maxLength={100} required />
      </label>
      <label>
        Role
        <select name="role" defaultValue="volunteer" required>
          <option value="volunteer">Volunteer</option>
          <option value="supervisor">Supervisor</option>
          <option value="management">Management</option>
        </select>
      </label>
      <button type="submit" disabled={pending}>
        {pending ? "Creating account..." : "Create staff account"}
      </button>
      <AccountMessage state={state} />
    </form>
  );
}

export function FamilyAccountForm() {
  const [state, formAction, pending] = useActionState(linkFamilyAccountAction, initialState);
  return (
    <form action={formAction} className="auth-form">
      <label>
        Registered family CNIC
        <input
          name="cnic"
          type="password"
          autoComplete="off"
          placeholder="42101-1234567-1"
          pattern="\d{5}-\d{7}-\d"
          required
        />
      </label>
      <p className="field-hint">
        Verify the family in person. Credentials are shown once and must be changed at first sign-in.
      </p>
      <button type="submit" disabled={pending}>
        {pending ? "Linking family..." : "Create family access"}
      </button>
      <AccountMessage state={state} />
    </form>
  );
}
