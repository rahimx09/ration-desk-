# Project Mission

## 1. Project Overview

Ration Desk is a simple web application for a welfare desk in Karachi. It will replace the desk's paper register and WhatsApp process with one system for registering families, managing ration stock, distributing packages, and producing monthly reports.

The system will use role-based access so that management, supervisors, volunteers, and families can access only the information and actions relevant to their responsibilities. It will help welfare staff make correct eligibility and distribution decisions while keeping an accurate record of stock and monthly activity.

## 2. Problem Statement

The current manual process has several risks:

- Families can receive ration more than once in the same month.
- Stock quantities are not updated or monitored reliably, so items can run out without warning.
- The welfare desk cannot easily determine how many families received help at the end of a month.
- Area-level and item usage totals require manual collection from registers.

Ration Desk will provide a reliable record of families, stock, distributions, and monthly usage so that the desk can operate consistently and transparently.

## 3. Project Goals

- Record families with validated family, CNIC, phone, area, household size, and income information.
- Determine eligibility consistently using income per family member.
- Maintain accurate stock quantities for flour, rice, sugar, oil, and daal.
- Prevent duplicate ration distributions and invalid stock changes.
- Give a clear reason when a family is ineligible, must be reviewed, is not registered, or cannot receive ration because stock is insufficient.
- Provide a useful monthly report for distributions and remaining eligibility work.
- Give each role access only to its permitted features and data.
- Let registered families check their eligibility status, monthly ration history, and next-month availability.

## 4. Target Users

- **Volunteers:** Register families and process eligible ration distributions.
- **Supervisors:** Review families classified as "review", oversee distribution and stock activity, and approve or reject review cases.
- **Management:** Monitor monthly family counts, area totals, item usage, and eligible families who have not yet received ration.
- **Families:** Check their own eligibility or review status, ration received for a selected month, and when they become eligible to receive ration again.


## 5. Core Capabilities

The project will be delivered in four stages:

1. **Families:** Register and validate families, reject duplicate CNICs, classify eligibility by income per person, and protect CNIC privacy on screen.
2. **Stock:** Track the five stock items, accept valid incoming quantities, assign small or large packages, and warn when stock is running low.
3. **Distribution:** Verify registration and eligibility, prevent a second distribution in the same month, check all required package items before changing stock, reduce stock only after a successful distribution, and issue a slip number.
4. **Monthly report:** Count distributions by month and area, total item usage, list eligible families who have not received ration, and export the report as CSV.

Family, stock, distribution, and monthly report data must remain persistent and consistent. Role-based authentication must ensure that staff and families only see and perform actions permitted for their role. Family accounts or status checks must be limited to their own family record and must not expose another family's data or full CNIC.

## 6. Project Boundaries

### In Scope

- The four features and database described in the client brief.
- Input validation and clear error messages.
- CNIC masking in screen displays.
- Monthly and area-based distribution reporting.
- CSV export of the monthly report.
- Low-stock warnings and stock protection against negative quantities.
- Role-based login and permissions for management, supervisors, volunteers, and families.
- Self-service status and monthly ration history for families.
- Use of made-up names, CNICs, and phone numbers during development and testing.

### Out of Scope

- Editing or deleting existing families.
- Sending SMS or WhatsApp messages.
- Printing or print-specific layouts.
- Family access to another family's record or stock and distribution details.
- Volunteer or supervisor access to actions reserved for management, if management-only actions are added.
- Real or personally identifiable people's data.

## 7. Success Criteria

- Every family registration follows all Family feature validation rules, and an invalid submission changes no saved data.
- Duplicate CNICs are rejected.
- Eligibility is calculated from income per family member and correctly classified as eligible, review, or not eligible.
- Full CNIC values are never displayed on screen.
- Stock never becomes negative and only whole-number quantities above zero are accepted for incoming stock.
- A family can receive ration at most once in a calendar month.
- Insufficient stock prevents distribution and leaves both stock and distribution records unchanged.
- Successful distributions reduce the correct item quantities and receive a slip number.
- Monthly reports show all five areas, including areas with zero distributions, and include the required family and item totals.
- Eligible families who did not receive ration in the selected month appear in the report.
- The monthly report can be downloaded as CSV.
- Management can access all reports and operational oversight permitted to management.
- Supervisors can review and decide "review" cases and do not receive staff privileges assigned only to management.
- Volunteers can register families and distribute ration but cannot access management-only reports or perform management-only actions.
- Families can see only their own eligibility, review status, monthly ration history, and next-month availability.