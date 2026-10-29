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