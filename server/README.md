# KELBRIC Full-stack Showroom — build record

## Architecture

GitHub Pages still hosts the original brand website and mobile-first \`discovery.html\`.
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
- CORS only allows \`https://kelbrictech.github.io\`; it is not an authentication mechanism.
- The API is publicly reachable; bot-prevention and IP-based throttles are still needed
  before promotional traffic. Per-pass limits alone do not stop mass pass creation.
- Old data must be routinely purged after expiry; there is no retention cron yet.
- Public GitHub repositories remain independently accessible.
- The two reserved magic-link tables are not currently used: email verification is not implemented.

## Testing

- Source-code syntax: \`node --check server/index.mjs\`
- Live API: \`curl -sS https://<neon-function-url>/health\`
- Browser: exercise STAYVIA > business > choices > pass > inquiry; then check operator queue.
- Check CORS from the actual GitHub Pages origin.
- Confirm emails are never displayed except behind administrator bearer authorization.

## Next phases

- Verified email sign-in (transactional email provider + single-use expiring tokens).
- Stronger bot controls / quotas, retention jobs, privacy request processing.
- Production protected demo authorization enforced at each demo origin.
