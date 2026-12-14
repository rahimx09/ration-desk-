import { FamilyRegistrationForm } from "./family-registration-form";
import { StockForm } from "./stock-form";
import { DistributionForm } from "./distribution-form";
import { MonthlyReportForm } from "./monthly-report-form";
import { createStockStore } from "@/lib/stock-store";
import { ITEMS } from "@/lib/ration-desk";

export default function Home() {
  const registrationEnabled = process.env.NODE_ENV !== "production";
  const stockStore = createStockStore();
  let stock;
  let lowStockItems;
  try {
    stock = stockStore.getStock();
    lowStockItems = stockStore.getLowStockItems();
  } finally {
    stockStore.close();
  }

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

      <section aria-labelledby="stock-heading" className="panel stock-panel">
        <h2 id="stock-heading">Ration stock</h2>
        <p className="section-description">
          Current quantities for each ration item. Low stock is shown when the item is below
          the small-package quantity.
        </p>

        <div className="stock-grid" aria-label="Current stock">
          {ITEMS.map((item) => (
            <article
              className={
                lowStockItems.includes(item) ? "stock-card low-stock" : "stock-card"
              }
              key={item}
            >
              <h3>{item}</h3>
              <strong>{stock[item]}</strong>
              {lowStockItems.includes(item) && <span>Low stock</span>}
            </article>
          ))}
        </div>

        {registrationEnabled ? (
          <StockForm />
        ) : (
          <p className="notice" role="status">
            Stock changes are disabled until staff sign-in and role permissions are configured.
          </p>
        )}
      </section>

      <section aria-labelledby="distribution-heading" className="panel distribution-panel">
        <h2 id="distribution-heading">Distribution day</h2>
        <p className="section-description">
          Verify a registered eligible family and distribute one package once per calendar month.
        </p>

        {registrationEnabled ? (
          <DistributionForm />
        ) : (
          <p className="notice" role="status">
            Distribution is disabled until staff sign-in and role permissions are configured.
          </p>
        )}
      </section>

      <section aria-labelledby="report-heading" className="panel report-panel">
        <h2 id="report-heading">Monthly report</h2>
        <p className="section-description">
          View distribution totals, area counts, ration usage, and eligible families not served.
        </p>

        {registrationEnabled ? (
          <MonthlyReportForm />
        ) : (
          <p className="notice" role="status">
            Monthly reports are disabled until management sign-in and role permissions are configured.
          </p>
        )}
      </section>
    </main>
  );
}
