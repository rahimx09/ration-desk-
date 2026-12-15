import { redirect } from "next/navigation";
import { getCurrentPrincipal } from "@/lib/authorization";
import { SignInForm } from "../sign-in-form";

const assessmentDemoAccounts = [
  {
    role: "Management",
    username: "demo_manager",
    password: "DemoManager-Assessment-2026!",
  },
  {
    role: "Supervisor",
    username: "demo_supervisor",
    password: "DemoSupervisor-Assessment-2026!",
  },
  {
    role: "Volunteer",
    username: "demo_volunteer",
    password: "DemoVolunteer-Assessment-2026!",
  },
  {
    role: "Family",
    username: "demo_family",
    password: "DemoFamily-Assessment-2026!",
  },
] as const;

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
      <section aria-labelledby="demo-accounts-heading" className="panel demo-accounts-panel">
        <h2 id="demo-accounts-heading">Assessment demo accounts</h2>
        <p className="demo-accounts-warning">
          These public credentials work only with the isolated assessment demo. Do not use them
          with real welfare data or any other environment.
        </p>
        <dl className="demo-accounts-list">
          {assessmentDemoAccounts.map((account) => (
            <div key={account.role}>
              <dt>{account.role}</dt>
              <dd>
                <span>Username</span>
                <code>{account.username}</code>
              </dd>
              <dd>
                <span>Password</span>
                <code>{account.password}</code>
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
