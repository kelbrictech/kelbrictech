# KELBRIC Full-stack Showroom — build record

## Architecture

Cloudflare Pages now serves the Kelbric public website and mobile-first discovery.html at https://kelbric.com; https://www.kelbric.com is an active alias.
Neon Functions (Node 24) handles API requests; a dedicated Neon Postgres project
\`KELBRIC-SHOWROOM\` stores anonymous server-issued passes, explicitly submitted inquiries,
and small event records. Server secrets are injected at runtime, never committed.

Backend source: \`server/index.mjs\`
Schema: \`server/schema.sql\`
Operator UI: \`showroom-admin.html\`
API health: \`GET /health\`.

The frontend must use the deployed Neon Function invocation URL in \`discovery.js\`
and \`showroom-admin.html\`. Never store a database URL or admin token in source.

## Endpoints

- \`POST /v1/passes\` issue random anonymous 30-day pass, persist its SHA-256 hash.
- \`GET /v1/passes/me\` validate a pass; \`DELETE /v1/passes/me\` delete it and its cascade data.
- \`POST /v1/events\` pass-authenticated event, capped at 100 per 24h per pass.
- \`POST /v1/inquiries\` pass-authenticated explicit consent, capped at 3 per 24h per pass.
- \`GET /v1/admin/summary\` and \`GET /v1/admin/inquiries\` authenticated by server-side ADMIN_ACCESS_KEY.
- \`PATCH /v1/admin/inquiries/:id\` allow status updates with admin authentication.

## Security and scope

- The anonymous Discovery Pass proves possession of a random bearer token, **not identity**.
- Email addresses submitted with inquiries are **unverified**; do not treat them as
  consent to send marketing. The marketing checkbox defaults to false.
- The administrative key is never embedded in public code. Enter it only in the private operator UI.
- CORS allows https://kelbric.com, https://www.kelbric.com, and the legacy Worker origin https://kelbrictech.kelbrictech.workers.dev; it is not an authentication mechanism.
- The API is publicly reachable; bot-prevention and IP-based throttles are still needed
  before promotional traffic. Per-pass limits alone do not stop mass pass creation.
- Old data must be routinely purged after expiry; there is no retention cron yet.
- Public GitHub repositories remain independently accessible.
- The two reserved magic-link tables are not currently used: email verification is not implemented.

## Testing

- Source-code syntax: \`node --check server/index.mjs\`
- Live API: \`curl -sS https://<neon-function-url>/health\`
- Browser: exercise STAYVIA > business > choices > pass > inquiry; then check operator queue.
- Check CORS from https://kelbric.com and https://www.kelbric.com.
- Confirm emails are never displayed except behind administrator bearer authorization.

## Next phases

- Verified email sign-in (transactional email provider + single-use expiring tokens).
- Stronger bot controls / quotas, retention jobs, privacy request processing.
- Production protected demo authorization enforced at each demo origin.

## Connected deployment (2026-10-29)

- Neon project: `little-field-57201189` (KELBRIC-SHOWROOM), Singapore.
- Function slug: `kelbricapi` on the default Neon branch.
- API: `https://br-snowy-recipe-a1zg9qyq-kelbricapi.compute.c-1.ap-southeast-1.aws.neon.tech/`.
- Frontend: Cloudflare Pages showroom at https://kelbric.com/discovery.html.
- Operator UI: `showroom-admin.html` (no credential in source).
- Inquiries are consent-gated; addresses are unverified. There is no verified email login, anti-bot protection beyond per-pass request limits, or automatic retention cleanup.
- Deployment status reported by Neon: completed. Live browser/API health request not independently verified through the available network reader.
