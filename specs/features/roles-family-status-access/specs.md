# Roles and Family Status Access Specification

## Purpose

Protect Ration Desk operations with server-enforced authentication and roles. Give families read-only access to the status and history of their own linked record.

## Authentication and Account Provisioning

- Use Better Auth username/password authentication and server-side session validation.
- Public signup is disabled; client-submitted role values never create or change authorization.
- Provision the initial management account through `POST /api/bootstrap-management`, protected by `BOOTSTRAP_MANAGEMENT_SECRET` of at least 32 characters. This setup can succeed only once. Remove the secret after successful use.
- Management provisions staff accounts. Supervisors may link family accounts only after in-person identity verification.
- Generated accounts receive a random username and temporary password shown only in the provisioning response. They must change the password before accessing other capabilities.
- Store application role, family link, and password-change requirement separately from Better Auth user/session data. Store password hashes only through Better Auth.
- Do not use email delivery; generated internal account addresses use the reserved `.invalid` domain.
- Online account recovery is not available. Handle lost credentials in person until a separate recovery flow is approved.

## Permission Matrix

| Capability | Volunteer | Supervisor | Management | Family |
|---|---:|---:|---:|---:|
| Register a family | Yes | Yes | Yes | No |
| View/add stock | Yes | Yes | Yes | No |
| Distribute to eligible families | Yes | Yes | Yes | No |
| Review pending cases | No | Yes | Yes | No |
| View monthly reports and export CSV | No | Yes | Yes | No |
| Link family access | No | Yes | Yes | No |
| Create staff accounts | No | No | Yes | No |
| View own linked status/history | No | No | No | Yes |
| View or edit another family's record | No | No | No | No |

Management may perform all staff operations. Supervisors may perform all volunteer operations plus the explicitly listed supervisor operations. Family accounts are read-only.

## Authorization and Privacy

- Validate the session and required capability in every server action and route handler.
- Fail closed for a missing session, missing application account, invalid role, inconsistent family link, or temporary password.
- Derive the family identity only from the authenticated account's server-side link. Ignore client-provided family identifiers as authority.
- Family views contain name, masked CNIC, eligibility status, monthly distribution history, and next availability only.
- Do not expose full CNIC, phone, income, review reason, stock, other family records, or aggregate reports to family users.
- Mask CNICs in every user-facing page, action response, report, and CSV export.

## Supervisor Review

- Only supervisors and management may decide pending review cases.
- Approval changes `review` to `eligible`; rejection changes it to `not_eligible` and requires a non-empty reason.
- Decisions are final. Record the actor, decision, reason when rejected, and timestamp.
- Reject duplicate decisions and leave data unchanged on invalid or unauthorized decisions.
- Review decisions do not alter stock, distribution history, or slip numbering.

## Family Status

- A family user sees only the record linked to its authenticated account.
- Status values are `eligible`, `review`, and `not_eligible`.
- Eligible families see current-month availability unless already served that month; an already served family sees next-month availability.
- Review and not-eligible families do not see availability.
- Availability is informational and does not change server-side distribution eligibility or stock checks.

## Acceptance Criteria

- **AUTH-AC-01:** All protected pages/actions/routes require a valid server-verified session.
- **AUTH-AC-02:** Every protected server entry point checks its capability independently of the UI.
- **AUTH-AC-03:** Volunteers can register families, add stock, and distribute, but cannot access review, reports, or account administration.
- **AUTH-AC-04:** Supervisors can perform volunteer actions, reviews, reports, and family linking, but cannot administer staff accounts.
- **AUTH-AC-05:** Management can perform all staff operations, reports, family linking, and staff account administration.
- **AUTH-AC-06:** Public signup is denied and invalid credentials cannot sign in.
- **AUTH-AC-07:** Temporary-password accounts cannot use other capabilities before changing their password.
- **AUTH-AC-08:** Initial management provisioning requires the one-time secret and cannot create a second initial account.
- **AUTH-AC-09:** Family identity is derived from its authenticated account link; another family's record cannot be selected by request parameters.
- **AUTH-AC-10:** Family results contain only approved fields and masked CNIC values.
- **AUTH-AC-11:** Family accounts cannot mutate family, stock, distribution, review, report, or role data.
- **AUTH-AC-12:** Review approval/rejection semantics are enforced, final, and auditable.
- **AUTH-AC-13:** Review decisions do not mutate stock, distribution history, or slips.
- **AUTH-AC-14:** Existing operational data and behavior remain intact.
- **AUTH-AC-15:** No full CNIC, password, or session secret appears in a user-facing response, log, or export.

## Out of Scope

- SMS, WhatsApp, and email-based account delivery or recovery.
- Online account recovery or self-service family registration.
- Family record editing/deletion and family access to other records.
- Reversing review decisions.
- Changing existing eligibility, stock, distribution, or monthly report rules.
