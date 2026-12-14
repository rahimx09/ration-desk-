import { redirect } from "next/navigation";
import { getCurrentPrincipal } from "@/lib/authorization";
import { SignInForm } from "../sign-in-form";

export default async function LoginPage() {
  const principal = await getCurrentPrincipal();
  if (principal) {
    redirect("/");
  }

  return (
    <main className="page-shell">
      <header className="page-header">
        <p className="eyebrow">Welfare desk · Karachi</p>
        <h1>Ration Desk</h1>
        <p>Sign in with the account credentials provided by your supervisor.</p>
      </header>
      <section aria-labelledby="login-heading" className="panel auth-panel">
        <h2 id="login-heading">Sign in</h2>
        <SignInForm />
      </section>
    </main>
  );
}
