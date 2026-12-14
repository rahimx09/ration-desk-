# Ration Desk Roadmap

## Delivery Order

The project will be built in the order required by the client brief. Later features will depend on the data and rules completed in earlier stages.

## Phase 1: Families — Complete

**Goal:** Create a validated family registry.

**Work:**
- [x] Add family registration fields: head of family name, CNIC, phone, area, family members, and monthly household income.
- [x] Validate CNIC format, 11-digit phone format, allowed areas, household size, and income.
- [x] Calculate income per person and classify families as eligible, review, or not eligible.
- [x] Reject duplicate CNIC registrations.
- [x] Mask CNIC values in screen displays and registration results.
- [x] Ensure failed submissions save no family data and show a clear error.
- [x] Persist registrations in local SQLite.
- [x] Add family validation and persistence tests.

**Acceptance:**
- [x] Families are saved with the correct status.
- [x] Invalid or duplicate submissions leave the data unchanged.
- [x] The full CNIC is never shown on the screen.

**Scope note:** Registration is enabled for local development only and disabled in production until staff authentication is implemented. Family account self-service and role permissions remain in Phase 5.

## Phase 2: Stock

**Goal:** Maintain accurate stock for the five ration items.

**Work:**
- [x] Initialize flour, rice, sugar, oil, and daal at zero.
- [x] Allow volunteers or authorized staff to add whole-number quantities above zero.
- [x] Define small packages for 1-4 family members and large packages for 5 or more members.
- [x] Show low-stock warnings.
- [x] Prevent every stock operation from making an item negative.

**Acceptance:**
- [x] Stock starts at zero and remains within valid whole-number quantities.
- [x] Package quantities match family size.
- [x] Invalid stock additions do not change saved stock.

## Phase 3: Distribution Day

**Goal:** Distribute ration only to eligible families while preserving stock and distribution records.

**Work:**
- Refuse unregistered, review, and not-eligible families with clear messages.
- Restrict distribution to one ration package per family per month.
- Check that every required package item is available before distribution.
- Refuse an insufficient-stock distribution without changing stock or family history.
- Reduce stock only after a successful distribution.
- Create and return a unique slip number for every successful distribution.
- Allow supervisors to approve or reject review cases according to the confirmed access workflow.

**Acceptance:**
- Only eligible families receive successful distributions.
- A second distribution in the same month is refused.
- Insufficient stock causes no saved changes.
- Successful distributions have accurate stock reductions and slip numbers.

## Phase 4: Monthly Report

**Goal:** Produce an accurate month-level operational report.

**Work:**
- Count families served in the selected month.
- Count families served in all five areas, including areas with zero distributions.
- Calculate usage for flour, rice, sugar, oil, and daal.
- List eligible families that did not receive ration during the month.
- Export the report as a CSV file.

**Acceptance:**
- Report totals match successful distribution records.
- Every area appears, including areas with zero served families.
- Every stock item appears in item usage totals.
- CSV export contains the required report values.

## Phase 5: Roles and Family Status Access

**Goal:** Apply role-based access consistently across the completed features.

**Work:**
- Add authentication and role permissions for management, supervisors, volunteers, and families.
- Limit volunteer actions to family registration and eligible distributions.
- Limit supervisor actions to review decisions and permitted distribution and stock oversight.
- Limit management access to reports and operational oversight.
- Limit family accounts to their own eligibility, status, monthly distribution history, and next-month availability.
- Prevent masked CNIC and family history from being exposed to unauthorized users.

**Acceptance:**
- A user cannot perform actions assigned to another role.
- Families cannot view or change another family's record.
- Staff permissions remain compatible with the client rules.

## Final Verification

- [x] Complete Vitest suite passes (33 tests).
- [x] Next.js production build passes.
- [x] Family SQLite persistence is covered by tests.
- [x] Family validation, duplicate prevention, and CNIC masking are covered by tests.
- [ ] Verify role permissions and protected routes after Phase 5.
- [ ] Verify stock safety, monthly limits, reports, and CSV export after their phases are complete.
- [x] Use only made-up family details in tests.
