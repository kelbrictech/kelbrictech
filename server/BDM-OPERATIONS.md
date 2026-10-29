# KELBRIC Private Showroom — BDM Access V2

Deployed architecture: GitHub Pages frontend; Neon Functions API; dedicated Neon PostgreSQL showroom database.

Public workflow: Product selection → business context → needs → requested timeline → staff walkthrough request. No visitor self-issues a pass.

Staff workflow: First-time admin onboarding → named BDM accounts → claim/assign prospects → contacted → qualified → schedule virtual meeting → mark walkthrough complete with notes → approve limited evaluation pass → transactional email → one-time activation → expiration or revocation.

First administrator: open showroom-admin.html, expand First-time administrator setup, enter the previously configured administrator key, name, email, and a 14+ character password. The backend accepts bootstrap only when no staff account exists. Thereafter use individual logins and rotate the old bootstrap key.

BDMs can update leads they own, schedule calls, approve/revoke passes. Admin manages staff and all leads. Specialists have read-only access to scheduled and completed walkthroughs.

Email: use Google Apps Script MailApp under kelbrictech@gmail.com. Deploy integrations/google-apps-script/Code.gs as execute-as-me Web app, authorize with that Gmail account, set secret in Script Properties, then configure Neon Function GMAIL_BRIDGE_URL and GMAIL_BRIDGE_SECRET. Until both are configured no usable passes are issued. Never commit secrets.

Passes: after a completed walkthrough, BDM approves a 24/72/168-hour invitation. Email contains a one-time ticket; server stores only its hash. Redemption creates a server-checked scoped session. Evaluation page receives curated product information only, not privately hosted app code.

Security limitations: auth uses salted scrypt staff passwords and hashed sessions. Login attempts per email capped. Visitor inquiry requests have basic per-email caps; implement additional anti-bot protections. Retention automation and actual protected deployment of underlying apps still required. Email is unverified until the emailed ticket is redeemed. Shared prior administrator key should be rotated after bootstrap.

Host warning: GitHub Pages might stop hosting when the repository becomes private depending on subscription; move public showroom to a private-source-compatible host before changing repository visibility.

Acceptance: verify GitHub Pages deploy, submit a sample request, bootstrap an admin, claim and schedule a lead, complete a walkthrough, configure email, issue pass, redeem once, verify revocation and 403/401 without staff access.

Status at code delivery: Neon function deployment reported completed; source JavaScript syntax checked; live email end-to-end test not conducted because email provider is not configured.