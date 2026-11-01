# KELBRIC Showroom — Production Configuration and BDM Operations

## Verified production stack (reviewed October 30, 2026)

- **Frontend:** Cloudflare Worker at https://kelbrictech.kelbrictech.workers.dev/ (existing user-provided production address; verify Worker deployment separately)
- **Repository:** https://github.com/kelbrictech/kelbrictech — **private**, confirmed via authenticated GitHub API. The Cloudflare Worker is a separate deployment.
- **Backend:** Neon Functions `kelbricapi`, Node.js 24, project `KELBRIC-SHOWROOM`
- **Database:** Neon Postgres, with staff, prospects, outreach, pass issuance, redemption and audit tables
- **Sender:** `kelbrictech@gmail.com` via the authenticated Google Apps Script bridge
- **Credentials:** Neon Function environment variables `ADMIN_ACCESS_KEY`, `GMAIL_BRIDGE_URL`, `GMAIL_BRIDGE_SECRET`. Their **values must never be committed or displayed**.
- **Web app:** https://script.google.com/d/1_obzjGGzXwzSjM4a7yGpei9FNWv1Y-4XlZ-P_ijLE817HeQL2yG5dXVf/edit

The administrator-only **Production configuration** section in `showroom-admin.html` reads `GET /v2/staff/configuration` from the live Neon backend. It shows runtime, delivery configuration, approved product scopes, live record counts, production pass policy, and links to hosting settings. It is read-only and never returns secret values.

The former administrator-only test-pass and diagnostic-send **UI controls and API routes have been retired**. Historical test database records, if any, are not deleted. The live production pass workflow is the supported path.

## Production task flow

1. Visitor selects a featured product and submits the Discovery request; a reference is displayed.
2. Administrator assigns the request to an active Business Development Manager.
3. BDM contacts the prospect (email or direct outreach) and qualifies the business need.
4. BDM schedules a future guided walkthrough, attaches a genuine Zoom/Meet HTTPS URL, and emails meeting details from the KELBRIC sender.
5. Staff conducts the walkthrough. After the scheduled meeting has begun, the assigned BDM enters factual outcome notes and marks the walkthrough completed.
6. Assigned BDM or administrator selects **24 hours, 72 hours, or seven days**, then clicks **Approve & Send Evaluation Pass**. A unique ticket is stored only as a hash and emailed to the prospect.
7. Recipient deliberately clicks **Activate Evaluation Pass**, consuming the single-use ticket. Their subsequent authenticated session is checked against Neon for expiry or revocation.
8. BDM tracks active, pending, activated, expired and revoked passes and enters next follow-up details.

## Exact access boundary — important

**The production Evaluation Pass currently gates a curated briefing about each featured application.** Server-side briefings do not expose source code or unreleased app specifications. The pass **does not currently authenticate a visitor directly into the actual STAYVIA application or any other external application**. For that, each app must implement its own server-side authorization integration with KELBRIC and must keep proprietary application code in controlled repositories/deployments.

Do not represent a design-stage product as an operational demo. Product development status is rendered from the `PREVIEW` registry in `server/index.mjs`.

## Administrative inspection

Sign into https://kelbrictech.kelbrictech.workers.dev/showroom-admin.html as an administrator. Under **Production configuration**, click **Refresh configuration**. Compare that read-only snapshot against the prospect pipeline, production pass records, Neon Functions deployment, GitHub repository settings, and Google Apps Script deployment. Configuration presence is not itself a guarantee of recipient inbox delivery.

## Production protections

- Self-service pass creation is disabled.
- Staff sessions are required; managers may approve only assigned prospects (administrators have oversight).
- The server requires a recorded completed walkthrough before production pass issuance.
- Pass durations are limited to 24, 72 and 168 hours.
- Tickets are one-time and stored as SHA-256 hashes; recipient sessions are checked against expiry and revocation.
- Pending/sent pass duplication is blocked in API and via a unique Postgres index.
- All products' **interactive app deployments** remain a separate integration milestone.


## Cloudflare deployment alignment (2026-10-31)

- Canonical public showroom: **https://kelbrictech.kelbrictech.workers.dev/**
- Authorized CORS browser origin in `server/index.mjs`: **https://kelbrictech.kelbrictech.workers.dev** (exact origin, no trailing slash)
- Evaluation Pass invitation URLs: **https://kelbrictech.kelbrictech.workers.dev/evaluation.html?ticket=…**
- Staff dashboard: **https://kelbrictech.kelbrictech.workers.dev/showroom-admin.html**
- Visitor discovery: **https://kelbrictech.kelbrictech.workers.dev/discovery.html?app=stayvia**
- Keep the GitHub repository private. The Cloudflare Worker must be configured to serve the latest frontend files; simply committing the repository does not establish Worker deployment.
- Client-side code, images, and static files publicly served by Cloudflare remain publicly retrievable irrespective of GitHub privacy.
