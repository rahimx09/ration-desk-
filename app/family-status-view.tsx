import type { FamilyStatusView as FamilyStatus } from "@/lib/family-status-store";

function statusLabel(status: FamilyStatus["status"]): string {
  if (status === "not_eligible") {
    return "Not eligible";
  }
  return status[0].toUpperCase() + status.slice(1);
}

export function FamilyStatusView({ status }: { status: FamilyStatus }) {
  let availability: string;
  if (status.currentMonthState === "received") {
    availability = `Ration received this month. Next availability: ${status.availableFromMonth}.`;
  } else if (status.currentMonthState === "available") {
    availability = `No ration has been recorded this month. You may be eligible for ${status.currentMonth}.`;
  } else if (status.currentMonthState === "pending_review") {
    availability = "Your case is waiting for supervisor review. Ration cannot be issued while review is pending.";
  } else {
    availability = "Your current status does not allow ration distribution.";
  }

  return (
    <section aria-labelledby="family-status-heading" className="panel family-status-panel">
      <h2 id="family-status-heading">Your family status</h2>
      <dl className="family-summary">
        <div><dt>Head of family</dt><dd>{status.name}</dd></div>
        <div><dt>CNIC</dt><dd>{status.maskedCnic}</dd></div>
        <div><dt>Eligibility</dt><dd>{statusLabel(status.status)}</dd></div>
      </dl>
      <p className="notice" role="status">{availability}</p>
      <h3>Monthly ration history</h3>
      {status.history.length === 0 ? (
        <p>No ration distribution is recorded for your family yet.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>Month</th><th>Date</th><th>Slip</th><th>Package</th></tr>
            </thead>
            <tbody>
              {status.history.map((entry) => (
                <tr key={entry.slip}>
                  <td>{entry.month}</td>
                  <td>{entry.date}</td>
                  <td>{entry.slip}</td>
                  <td>
                    Flour {entry.package.flour}, rice {entry.package.rice}, sugar {entry.package.sugar},
                    oil {entry.package.oil}, daal {entry.package.daal}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
