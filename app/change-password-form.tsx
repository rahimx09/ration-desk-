"use client";

import { useActionState } from "react";
import { changeOwnPasswordAction, type PasswordFormState } from "./auth-actions";

const initialState: PasswordFormState = { kind: "idle", message: "" };

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(changeOwnPasswordAction, initialState);

  return (
    <form action={formAction} className="auth-form">
      <label>
        Current password
        <input name="currentPassword" type="password" autoComplete="current-password" required />
      </label>
      <label>
        New password
        <input
          name="newPassword"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          required
        />
      </label>
      <label>
        Confirm new password
        <input
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          required
        />
      </label>
      <button type="submit" disabled={pending}>
        {pending ? "Changing..." : "Change password"}
      </button>
      {state.message && (
        <p className="form-message error" role="alert" aria-live="assertive">
          {state.message}
        </p>
      )}
    </form>
  );
}
