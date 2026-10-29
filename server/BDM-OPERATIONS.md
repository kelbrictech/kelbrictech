# KELBRIC — BDM Private Showroom Workflow v3

Actual architecture: GitHub Pages visitor + operator UI, Neon Functions API and Postgres, Google Apps Script MailApp authorized for kelbrictech@gmail.com.

## The intended visitor-to-staff journey

1. Visitor selects a featured product, states their business needs, submits email/organization and explicit privacy consent. Receives a reference. No access pass is issued automatically.
2. Admin assigns an active BDM. BDM can email an introductory reply from the showroom (once per lead), or contact by phone and mark contacted.
3. BDM qualifies the need and sets a future walkthrough with a real HTTPS Zoom/Meet link.
4. BDM clicks Email meeting details. The prospect receives the verified date, meeting link and KELBRIC contact; rescheduling resets the confirmation for the revised date.
5. After conducting the actual guided walkthrough, the manager records attendees/outcome notes and marks it complete (server rejects future sessions).
6. Manager chooses 24, 72 or 168 hours and presses Approve & Send Evaluation Pass. Recipient receives a branded, single-use activation link tied to that product.
7. BDM reviews pass history and whether redeemed, can revoke instantly, and saves a next follow-up date and notes.

## Operational safeguards

- Staff login is required. Admin may work across leads; BDM actions require prospect ownership; specialists have no email or approval permission.
- Outbound intro and meeting messages have unique request reservations to prevent double-click duplicates. Ambiguous Gmail responses are stored as uncertain and are not retried automatically. Check Gmail Sent folder if ambiguous.
- Evaluation pass issuance blocks both previously sent and pending passes, and a unique index enforces one open pass per prospect. Revoke the older one before issuing another.
- A Google Apps Script delivery acknowledgement does not guarantee recipient inbox placement.
- Only approved product briefs are exposed behind Evaluation Pass. Individual production application deployments need separate, authenticated integrations before sharing real apps.
- Preserve future booked sessions, especially STELLAR's November 3, 2026 meeting. Do not mark it completed without actually conducting the walkthrough.

## Acceptance checks

- Public form creates lead and reference. Staff assigns BDM.
- BDM intro sends branded Gmail and updates contacted; a repeat request fails safely.
- Qualified lead can schedule and separately email session details; reschedule invalidates previous session details.
- Early walkthrough-complete and early pass-issue return errors.
- Completion plus approval creates only one pending/sent pass and emails a single-use link.
- Client activation and revocation are checked by the server. Follow-up dates persist.

Use server/003_bdm_workflow.sql to reproduce the additive schema. No real client pass should be issued for a future session solely for testing.

## Administrator evaluation pass testing

**Internal test passes** are isolated from customer prospects in the `showroom_evaluation_tests` table. Administrators can send a one-hour or 24-hour test for any curated product to the fixed owner-controlled inbox `arjayb.fb@gmail.com`. The email and authenticated activation screen visibly label it TEST.

Staff dashboard: sign in as Founder/admin → **Test Evaluation Pass** → choose product → **Send test Evaluation Pass**. Check the recipient inbox. Clicking **Activate Evaluation Pass** consumes its one-time email ticket and starts a server-validated session. Reload in the same browser tab to confirm access; opening the original ticket in another browser/tab after redemption must fail. Use **Revoke test pass** in the dashboard and reload the evaluation page to verify denial.

- Authentication and administrator role checked server-side.
- At most five test passes per administrator per 24 hours, and at most one unrevoked pending/sent test pass at a time.
- All ticket and session tokens are stored as SHA-256 hashes in Neon; no token is displayed in the staff dashboard.
- Test invitations are independent of STELLAR's scheduled walkthrough and do not update real lead stages or issue real prospect passes.
- If Gmail confirmation is ambiguous the pass stays pending and cannot be redeemed. Inspect Gmail Sent before revoking/reissuing.
- The Evaluation Pass currently gates curated product briefings. Integration into individual protected app deployments is a separate requirement.

**Production passes** remain BDM-controlled and require an actually completed, documented walkthrough. They use the same one-time redemption and server-verified access endpoint, with separate storage and no test label.
