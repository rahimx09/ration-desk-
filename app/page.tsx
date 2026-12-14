import { FamilyRegistrationForm } from "./family-registration-form";

export default function Home() {
  const registrationEnabled = process.env.NODE_ENV !== "production";

  return (
    <main className="page-shell">
      <header className="page-header">
        <p className="eyebrow">Welfare desk · Karachi</p>
        <h1>Ration Desk</h1>
        <p>Register families and determine their initial ration eligibility.</p>
      </header>

      {!registrationEnabled && (
        <p className="notice" role="status">
          Registration is disabled until staff sign-in and role permissions are configured.
        </p>
      )}

      {registrationEnabled && (
        <>
          <p className="notice">
            Local development only: staff sign-in is not configured. Do not expose this service
            publicly. Production registration is disabled until authentication is added.
          </p>
          <section aria-labelledby="registration-heading" className="panel">
            <h2 id="registration-heading">Register a family</h2>
            <p className="section-description">
              All fields are required. Families in review or not-eligible status cannot receive
              ration while the review is pending or if not eligible.
            </p>
            <FamilyRegistrationForm />
          </section>
        </>
      )}
    </main>
  );
}
