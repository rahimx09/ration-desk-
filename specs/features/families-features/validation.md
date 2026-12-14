# Family Feature Validation Rules

Validate all registration fields and the duplicate-CNIC constraint before saving. Any failure rejects the entire registration: no family or partial data is saved.

| Field | Required validation | Invalid cases |
|---|---|---|
| Head of family name | Must be present and contain at least one non-whitespace character. | Missing or blank/whitespace-only value. No additional character rules are specified. |
| CNIC | Must match `^\d{5}-\d{7}-\d$`, e.g. `42101-1234567-1`. | Wrong digit count, missing/extra separators, non-digits, or surrounding characters. No CNIC checksum validation is specified. |
| Phone | Must match `^03\d{9}$`: exactly 11 digits, beginning with `03`. | Wrong length, any non-digit, or a prefix other than `03`. |
| Area | Must exactly match one of `Naya Nazimabad`, `Orangi`, `Korangi`, `Lyari`, or `Malir`. | Missing value or any other area. |
| Family members | Must be an integer from 1 through 20, inclusive. | Fractional, non-numeric, zero, negative, or greater than 20. |
| Monthly family income | Must be a non-negative integer number of rupees. | Missing, non-numeric, fractional, or negative value. No maximum income is specified. |
| CNIC uniqueness | CNIC must not already belong to a registered family. | Any duplicate registration. |

## Eligibility Calculation

Let `income` be the family’s total monthly income and `members` its validated family size. Compare the values without rounding:

- `income <= 8000 * members` → `eligible`
- `8000 * members < income <= 12000 * members` → `review`
- `income > 12000 * members` → `not_eligible`

For example, a family with 4 members and income Rs 32,000 is `eligible`; Rs 32,001 is `review`; Rs 48,000 is `review`; and Rs 48,001 is `not_eligible`.

A `review` status means a supervisor must check the case and the family receives no ration while that review is pending. The supervisor’s decision options and their effect on status are not specified yet.

## Error and Save Behavior

- Give a clear message identifying the invalid field or duplicate CNIC.
- Do not save any fields if any validation fails.
- Do not change existing families or other saved data on failure.
- Enforce CNIC uniqueness in SQLite as well as application-level validation.

## CNIC Display

Do not render the full CNIC in the interface. For a valid CNIC such as `42101-1234567-1`, display `42101-*******-1`. Use the shared `maskCnic` rule rather than duplicating masking logic in components.

## Validation Questions

- The implementation rejects whitespace-only names but preserves surrounding whitespace in non-blank names; confirm whether names should instead be trimmed.
- The implementation treats zero income as valid because “whole number of rupees” is interpreted as a non-negative integer.
- The implementation requires exact CNIC formatting and uses that exact value for duplicate detection; confirm whether normalization is desired.