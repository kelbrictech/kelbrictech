# Negosyo Tech PH workflow deployment

## Current provisioned infrastructure

- D1 database: `kelbric-negosyo` (`8f127d16-141d-4415-bd3f-e9b03306c257`, APAC).
- D1 schema applied: `negosyo_applications`, `negosyo_uploads`, `negosyo_rate_limits`.
- Worker: `kelbric-negosyo-api`
- Worker URL: `https://kelbric-negosyo-api.kelbrictech.workers.dev`
- D1 binding: `DB`; private R2 binding: `BUCKET` → `kelbric-negosyo-documents`.
- The three public workflow pages call the Worker URL directly with CORS enabled.
- Health endpoint: `https://kelbric-negosyo-api.kelbrictech.workers.dev/api/health`. It reports database, Gmail-secret and R2-binding status without exposing credentials.

## Email delivery

The Worker sends transactional notifications through Gmail SMTP using:
- Sender: `kelbrictech@gmail.com`
- Recipient: `kelbrictech@gmail.com`
- SMTP: `smtp.gmail.com:465` with implicit TLS and AUTH LOGIN.
- Required Worker secret: `GMAIL_APP_PASSWORD` (Google App Password; never commit it to GitHub).

The secret has been configured in the Worker. Do not replace it with a normal Google account password. If Gmail revokes the app password, generate a new one and update the same Worker secret.

## Deployment config

`wrangler.negosyo.toml` contains the provisioned D1 and R2 bindings. Deploy from the repository with:

```bash
wrangler deploy --config wrangler.negosyo.toml
```

The Worker source uses Cloudflare's outbound TCP socket API to connect to Gmail SMTP over port 465. Cloudflare blocks outbound port 25; this implementation does not use port 25.

## Application review and agreement issuance

Applications enter D1 with status `received`. Kelbric reviews the submission and verifies the business entity, owner, authorized signatory and proposed terms. Only after approval, update the status in D1:

```sql
UPDATE negosyo_applications SET status = 'approved' WHERE reference = 'NTPH-YYYYMMDD-XXXXXXXX';
```

The notification email includes the application's UUID. Open:

`https://kelbric-negosyo-api.kelbrictech.workers.dev/negosyo-contract.html?application=APPLICATION_UUID`

The generator loads the applicant's submitted details. Kelbric must complete the sponsor-controlled terms (start date, tier, scope, hosting, excluded costs, storage responsibilities, Kelbric registration/address, liability cap and venue) before generating the PDF. Do not issue a contract until those terms have been checked and approved.

## Signed document delivery

The Worker accepts 1–5 PDF/JPG/PNG files (10 MB each, 16 MB combined), validates file signatures, stores them in the private R2 bucket, and emails a notification with the files attached to `kelbrictech@gmail.com`. The D1 upload record stores the R2 object keys. Check the API response for both `emailStatus` and `storageStatus`.

## Verification status and remaining work

- Confirmed: D1 connection and tables, R2 bucket creation and binding, Gmail App Password secret binding, Worker code deployment, and health endpoint.
- Not yet confirmed: live Gmail SMTP authentication/delivery from a Worker invocation; end-to-end browser tests for applicant intake, contract PDF and document upload; public website deployment/route integration.
- The corporate website is now deployed at https://kelbric.com through Cloudflare Pages. The Negosyo API remains on workers.dev as a backend endpoint; it is not the corporate homepage.
- D1-backed hourly rate limits are enabled (10 application attempts and 8 upload attempts per IP hash). Turnstile server-side verification remains a recommended additional layer before broad public promotion.

## Legal review

The agreement is an operational draft for counsel review, not a legal opinion. Have a Philippine lawyer review the final terms before use, especially the quitclaim/release, indemnity, intellectual-property assignment/license, limitation of liability, data-protection obligations, and non-circumvention/non-solicitation restrictions. Do not rely on a blanket waiver of non-waivable statutory rights.


## Public program pages

The public HTML pages in this repository are also deployed through Cloudflare Pages at https://kelbric.com/ (including /negosyo-tech-ph.html, application, agreement, contract, baseline and document-submission pages). The API remains available at https://kelbric-negosyo-api.kelbrictech.workers.dev/ under /api/*; this workers.dev URL is a backend endpoint, not the public website. The Worker root may continue to redirect to /negosyo-tech-ph.html for compatibility.
