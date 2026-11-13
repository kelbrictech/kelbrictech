# Negosyo Tech PH workflow deployment

## Current provisioned infrastructure

- D1 database: `kelbric-negosyo`
- D1 database ID: `8f127d16-141d-4415-bd3f-e9b03306c257`
- Region: APAC
- Schema: applied; `negosyo_applications`, `negosyo_uploads`, and `negosyo_rate_limits` tables verified.
- Worker: `kelbric-negosyo-api`
- Worker deployment ID: `95252d4cd3e4487ca6d7db86e7eb38a1`
- Worker URL: `https://kelbric-negosyo-api.kelbrictech.workers.dev`
- Worker has a D1 binding and is enabled on the account's workers.dev subdomain.
- The three public workflow pages now call the Worker URL directly with CORS enabled.
- Health endpoint: `https://kelbric-negosyo-api.kelbrictech.workers.dev/api/health` (reports D1, email configuration and R2 binding status without exposing credentials).

## Remaining external prerequisites

1. **R2:** R2 is not enabled for the connected Cloudflare account. The API returns error 10042 and directs account owners to enable R2 in the Cloudflare Dashboard. After enabling it, create a private bucket named `kelbric-negosyo-documents`, add the `BUCKET` binding in `wrangler.negosyo.toml`, and redeploy. Until then, the Worker supports email-only document delivery; it does not claim R2 storage.
2. **Email:** Add `RESEND_API_KEY` as a Worker secret and `MAIL_FROM` as a verified sender address. Without these, application records still save in D1, but the notification status is returned as failed. Signed document email delivery also requires these settings.
3. **Custom domain:** The connected Cloudflare account currently returns no DNS zone for `kelbrictech.com`. The API is therefore exposed on workers.dev and the workflow pages call it directly. To use `https://www.kelbrictech.com/api/*`, add/transfer the domain zone into this account or use the account that currently manages the zone, then create the Worker route.
4. **Abuse protection:** The API now applies D1-backed hourly rate limits (10 application attempts and 8 upload attempts per IP hash). Add Turnstile server-side verification as an additional layer before broadly promoting the public intake form.

## Deployment config

`wrangler.negosyo.toml` already contains the provisioned D1 ID. It intentionally omits the R2 binding until R2 has been activated. Deploy from the repository with:

```bash
wrangler deploy --config wrangler.negosyo.toml
```

Set email configuration with:

```bash
wrangler secret put RESEND_API_KEY --config wrangler.negosyo.toml
```

Set `MAIL_FROM` to a verified sender identity as a Worker variable. Do not commit credentials to GitHub.

## Application review and agreement issuance

Applications enter D1 with status `received`. Kelbric reviews the submission and verifies the business entity, owner, authorized signatory and proposed terms. Only after approval, update the status in D1:

```sql
UPDATE negosyo_applications SET status = 'approved' WHERE reference = 'NTPH-YYYYMMDD-XXXXXXXX';
```

The admin notification email includes the application's UUID. Open:

`https://www.kelbrictech.com/negosyo-contract.html?application=APPLICATION_UUID`

The generator loads the applicant's submitted details. Kelbric must complete the sponsor-controlled terms (start date, tier, scope, hosting, excluded costs, storage responsibilities, Kelbric registration/address, liability cap and venue) before generating the PDF. Do not issue a contract until those terms have been checked and approved.

## Signed document delivery

Give the applicant the application UUID for the signed-document upload page. The Worker validates the application and emails uploaded documents as attachments to `kelbrictech@gmail.com`. If R2 is enabled and bound, files are also retained in the private bucket; until then the Worker reports `storageStatus: email_only`. Combined attachment size is limited to 18 MB per submission; individual files are limited to 10 MB, maximum five. Check both email and storage status returned by the API.

## Legal review

The agreement is an operational draft for counsel review, not a legal opinion. Have a Philippine lawyer review the final terms before use, especially the quitclaim/release, indemnity, intellectual-property assignment/license, limitation of liability, data-protection obligations, and non-circumvention/non-solicitation restrictions. Do not rely on a blanket waiver of non-waivable statutory rights.
