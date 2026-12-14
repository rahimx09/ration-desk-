# Families Feature Specification

## Purpose

Register welfare recipient families with valid information, calculate an initial eligibility status consistently, and protect their personal information. This is the first feature in the client’s required delivery order.

## Users

- **Volunteers:** Register families and view family information needed for desk operations.
- **Supervisors:** Check cases classified as `review`; these families cannot receive ration until the review requirement is resolved.
- **Families:** In the role-based system described by the mission, check only their own eligibility status and relevant ration status. Access depends on a secure association between the signed-in family account and its family record.

Role permissions must be enforced on the server as well as reflected in the interface. A family must never be able to access another family’s record.

## Family Registration

The registration form collects:

- Head of family name
- CNIC
- Phone number
- Area
- Number of family members
- Total monthly family income in rupees

All fields are required. Before saving, validate every field and check that the CNIC has not already been registered. If any check fails, save nothing and show a clear, field-appropriate error.

On successful registration, calculate the initial eligibility status from total monthly income divided by the number of family members:

| Income per person | Initial status | Distribution allowed |
|---|---|---|
| Up to and including Rs 8,000 | `eligible` | Yes, subject to distribution and stock rules |
| More than Rs 8,000 and up to and including Rs 12,000 | `review` | No, while review is pending |
| More than Rs 12,000 | `not_eligible` | No |

The calculation must use the exact income and member values; do not round the per-person amount before applying the thresholds.

## Privacy

- Never display the full CNIC on screen.
- Display a valid CNIC in the masked form `42101-*******-1`.
- Family self-service must be restricted to the authenticated family’s own record.
- Do not use real people’s names, CNICs, or phone numbers in development or tests.

## Out of Scope

- Editing or deleting a registered family.
- Distributing ration or changing stock.
- Monthly reporting and CSV export.
- SMS, WhatsApp, and printing.
- Defining an authentication provider or family account enrollment flow; those details need confirmation.

## Acceptance Criteria

- **FAM-AC-01:** A valid family can be registered with all required fields.
- **FAM-AC-02:** A missing or invalid field is rejected with a clear message, and no family is saved.
- **FAM-AC-03:** A CNIC already in the registry cannot be registered again, and the registry remains unchanged.
- **FAM-AC-04:** Eligibility boundaries are applied exactly: Rs 8,000 per person is eligible; an amount above Rs 8,000 through Rs 12,000 requires review; an amount above Rs 12,000 is not eligible.
- **FAM-AC-05:** A family classified as `review` is not allowed to receive ration while the review is pending.
- **FAM-AC-06:** Any CNIC displayed in the interface is masked; the complete CNIC is not rendered.
- **FAM-AC-07 (deferred):** Once family authentication is implemented, a family account can access only its own family status and permitted information. Family self-service is not enabled in the current implementation.
- **FAM-AC-08:** A successful registration survives application reloads through the local SQLite data layer.

## Current Implementation Boundary

The first implementation uses local SQLite for persistence. Registration is available during local development only and is disabled in production until staff sign-in and role authorization are configured. Family account enrollment and self-service, and supervisor review decisions, remain deferred.

## Questions for Follow-up

- How is a family account created and securely linked to its registered family?
- What can a supervisor decide for a `review` case, and how does that decision affect the family’s distribution eligibility?
- Should duplicate detection treat any formatting differences as equivalent? The specified CNIC format currently requires exact formatting.