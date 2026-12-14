import { signOutAction } from "./auth-actions";

export function SignOutButton() {
  return (
    <form action={signOutAction}>
      <button className="secondary-button" type="submit">Sign out</button>
    </form>
  );
}
