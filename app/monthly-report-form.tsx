"use client";

import { useActionState } from "react";
import { AREAS, ITEMS } from "@/lib/ration-desk";
import { getMonthlyReportAction, type ReportFormState } from "./actions";

const initialState: ReportFormState = { kind: "idle", message: "" };

export function MonthlyReportForm() {
  const [state, formAction, pending] = useActionState(getMonthlyReportAction, initialState);
  const report = state.report;

  return (
    <div className="report-view">
      <form action={formAction} className="report-form">
        <label>
          Report month
          <input name="month" type="month" required />
        </label>
        <button type="submit" disabled={pending}>
          {pending ? "Loading..." : "Load report"}
        </button>
        {state.month && (
          <a
            className="csv-link"
            href={`/api/monthly-report?month=${encodeURIComponent(state.month)}`}
          >
            Download CSV
          </a>
        )}
      </form>

      {state.message && (
        <p
          className={state.kind === "error" ? "form-message error" : "form-message success"}
          role={state.kind === "error" ? "alert" : "status"}
        >
          {state.message}
        </p>
      )}

      {report && (
        <div className="report-results">
          <p className="families-served">
            <strong>{report.familiesServed}</strong> families served
          </p>

          <div className="report-grid">
            <article>
              <h3>By area</h3>
              <dl>
                {AREAS.map((area) => (
                  <div key={area}>
                    <dt>{area}</dt>
                    <dd>{report.byArea[area]}</dd>
                  </div>
                ))}
              </dl>
            </article>

            <article>
              <h3>Stock used</h3>
              <dl>
                {ITEMS.map((item) => (
                  <div key={item}>
                    <dt>{item}</dt>
                    <dd>{report.stockUsed[item]}</dd>
                  </div>
                ))}
              </dl>
            </article>
          </div>

          <section className="not-served-section">
            <h3>Eligible families not served</h3>
            {report.notServed.length === 0 ? (
              <p>All eligible families received ration this month.</p>
            ) : (
              <ul>
                {report.notServed.map((cnic) => (
                  <li key={cnic}>{cnic}</li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
