import { redirect } from "next/navigation";
import { FamilyRegistrationForm } from "./family-registration-form";
import { StockForm } from "./stock-form";
import { DistributionForm } from "./distribution-form";
import { MonthlyReportForm } from "./monthly-report-form";
import { ChangePasswordForm } from "./change-password-form";
import { FamilyAccountForm, StaffAccountForm } from "./account-provision-form";
import { ReviewQueue } from "./review-queue";
import { SignOutButton } from "./sign-out-button";
import { FamilyStatusView } from "./family-status-view";
import { getCurrentPrincipal, principalHasCapability } from "@/lib/authorization";
import { createStockStore } from "@/lib/stock-store";
import { createReviewStore } from "@/lib/review-store";
import { ITEMS } from "@/lib/ration-desk";
import { createFamilyStatusStore } from "@/lib/family-status-store";
import type { PendingReview } from "@/lib/review-store";

function PageHeader({ name, role }: { name: string; role: string }) {
  return (
    <header className="page-header">
      <p className="eyebrow">Welfare desk · Karachi</p>
      <h1>Ration Desk</h1>
      <p>Signed in as {name} · {role.replace("_", " ")}</p>
      <SignOutButton />
    </header>
  );
}

export default async function Home() {
  const principal = await getCurrentPrincipal();
  if (!principal) {
    redirect("/login");
  }

  if (principal.mustChangePassword) {
    return (
      <main className="page-shell">
        <PageHeader name={principal.name} role={principal.role} />
        <section aria-labelledby="password-heading" className="panel auth-panel">
          <h2 id="password-heading">Change your temporary password</h2>
          <p className="section-description">
            You must set a private password before using Ration Desk.
          </p>
          <ChangePasswordForm />
        </section>
      </main>
    );
  }

  if (principal.role === "family") {
    if (!principal.familyCnic) {
      return (
        <main className="page-shell">
          <PageHeader name={principal.name} role={principal.role} />
          <p className="notice" role="alert">This account is not linked to a family record. Contact the welfare desk.</p>
        </main>
      );
    }

    const familyStore = createFamilyStatusStore();
    let familyStatus;
    try {
      familyStatus = familyStore.getStatus(principal.familyCnic);
    } finally {
      familyStore.close();
    }
    if (!familyStatus) {
      return (
        <main className="page-shell">
          <PageHeader name={principal.name} role={principal.role} />
          <p className="notice" role="alert">Your linked family record could not be found. Contact the welfare desk.</p>
        </main>
      );
    }
    return (
      <main className="page-shell">
        <PageHeader name={principal.name} role={principal.role} />
        <FamilyStatusView status={familyStatus} />
      </main>
    );
  }

  const stockStore = createStockStore();
  let stock;
  let lowStockItems;
  try {
    stock = stockStore.getStock();
    lowStockItems = stockStore.getLowStockItems();
  } finally {
    stockStore.close();
  }

  const canReview = principalHasCapability(principal, "review_cases");
  let pendingReviews: PendingReview[] = [];
  if (canReview) {
    const reviewStore = createReviewStore();
    try {
      pendingReviews = reviewStore.getPendingReviews();
    } finally {
      reviewStore.close();
    }
  }

  return (
    <main className="page-shell">
      <PageHeader name={principal.name} role={principal.role} />

      <section aria-labelledby="registration-heading" className="panel">
        <h2 id="registration-heading">Register a family</h2>
        <p className="section-description">
          All fields are required. Families in review or not-eligible status cannot receive ration.
        </p>
        <FamilyRegistrationForm />
      </section>

      <section aria-labelledby="stock-heading" className="panel stock-panel">
        <h2 id="stock-heading">Ration stock</h2>
        <p className="section-description">
          Current quantities for each ration item. Low stock is shown when an item is below
          the small-package quantity.
        </p>
        <div className="stock-grid" aria-label="Current stock">
          {ITEMS.map((item) => (
            <article
              className={lowStockItems.includes(item) ? "stock-card low-stock" : "stock-card"}
              key={item}
            >
              <h3>{item}</h3>
              <strong>{stock[item]}</strong>
              {lowStockItems.includes(item) && <span>Low stock</span>}
            </article>
          ))}
        </div>
        <StockForm />
      </section>

      <section aria-labelledby="distribution-heading" className="panel distribution-panel">
        <h2 id="distribution-heading">Distribution day</h2>
        <p className="section-description">
          Verify a registered eligible family and distribute one package once per calendar month.
        </p>
        <DistributionForm />
      </section>

      {canReview && (
        <section aria-labelledby="review-heading" className="panel review-panel">
          <h2 id="review-heading">Pending family reviews</h2>
          <p className="section-description">
            Approvals make a family eligible. Rejections make the family not eligible and require a reason.
            Decisions are final and recorded with the supervisor account.
          </p>
          <ReviewQueue reviews={pendingReviews} />
        </section>
      )}

      {principalHasCapability(principal, "link_family_account") && (
        <section aria-labelledby="family-account-heading" className="panel account-panel">
          <h2 id="family-account-heading">Create family status access</h2>
          <p className="section-description">
            Verify the family in person. Family accounts can view their own status and history only.
          </p>
          <FamilyAccountForm />
        </section>
      )}

      {principalHasCapability(principal, "manage_staff_accounts") && (
        <section aria-labelledby="staff-account-heading" className="panel account-panel">
          <h2 id="staff-account-heading">Create staff account</h2>
          <p className="section-description">
            Share the one-time credentials in person. New staff must change the temporary password.
          </p>
          <StaffAccountForm />
        </section>
      )}

      {principalHasCapability(principal, "view_reports") && (
        <section aria-labelledby="report-heading" className="panel report-panel">
          <h2 id="report-heading">Monthly report</h2>
          <p className="section-description">
            View distribution totals, area counts, ration usage, and eligible families not served.
          </p>
          <MonthlyReportForm />
        </section>
      )}
    </main>
  );
}
