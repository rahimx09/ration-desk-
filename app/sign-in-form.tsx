"use client";

import { useActionState } from "react";
import { signInAction, type LoginFormState } from "./auth-actions";

const initialState: LoginFormState = { kind: "idle", message: "" };

export function SignInForm() {
  const [state, formAction, pending] = useActionState(signInAction, initialState);

  return (
    <form action={formAction} className="auth-form">
      <label>
        Username
        <input name="username" type="text" autoComplete="username" required />
      </label>
      <label>
        Password
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      <button type="submit" disabled={pending}>
        {pending ? "Signing in..." : "Sign in"}
      </button>
      {state.message && (
        <p className="form-message error" role="alert" aria-live="assertive">
          {state.message}
        </p>
      )}
    </form>
  );
}
