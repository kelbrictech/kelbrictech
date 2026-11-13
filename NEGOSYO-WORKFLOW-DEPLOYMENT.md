# Negosyo Tech PH workflow deployment

## What is now in the repository

- `negosyo-apply.html`: structured sponsorship intake form.
- `server/negosyo-api-worker.js`: application API, approval lookup, private R2 upload and email notification.
- `migrations/0001_negosyo.sql`: D1 schema for applications and document batches.
- `negosyo-contract.html`: agreement generator; requires an approved application UUID in `?application=`.
- `negosyo-submit.html`: drag-and-drop signed-document upload; requires the application UUID.
- `negosyo-agreement.html`: explains individualized agreement issuance rather than displaying an uncompleted template.

## Cloudflare setup required before live use

1. Create a D1 database named `kelbric-negosyo`.
2. Create a private R2 bucket named `kelbric-negosyo-documents`.
3. Replace `REPLACE_WITH_D1_DATABASE_ID` in `wrangler.negosyo.toml` with the actual D1 database ID.
4. Apply the schema: `wrangler d1 migrations apply kelbric-negosyo --remote --config wrangler.negosyo.toml`.
5. Set Worker secrets: `wrangler secret put RESEND_API_KEY --config wrangler.negosyo.toml`.
6. Configure `MAIL_FROM` as a verified sender identity in Resend and set it as a Worker variable.
7. Deploy with `wrangler deploy --config wrangler.negosyo.toml`.
8. Add a Cloudflare Worker route for `www.kelbrictech.com/api/*` to this Worker. Confirm the website is served on that hostname; if it uses another hostname, adjust the route.
9. Configure Cloudflare Turnstile or rate limiting for the public application endpoint before announcing the form.

## Application review and agreement issuance

Applications enter D1 with status `received`. Kelbric reviews the submission and verifies the business entity, owner, authorized signatory and proposed terms. Only after approval, update the status in D1:

```sql
UPDATE negosyo_applications SET status = 'approved' WHERE reference = 'NTPH-YYYYMMDD-XXXXXXXX';
```

The admin notification email includes the application's UUID. Open:

`https://www.kelbrictech.com/negosyo-contract.html?application=APPLICATION_UUID`

The generator loads the applicant's submitted details. Kelbric must complete the sponsor-controlled terms (start date, tier, scope, hosting, excluded costs, storage responsibilities, Kelbric registration/address, liability cap and venue) before generating the PDF. Do not issue a contract until those terms have been checked and approved.

## Signed document delivery

Give the applicant the application UUID for the signed-document upload page. The Worker validates the application, stores files in the private R2 bucket and emails the uploaded documents as attachments to kelbrictech@gmail.com. Combined attachment size is limited to 18 MB per submission; individual files are limited to 10 MB, maximum five. Check the email delivery status returned by the API. A successful R2 upload does not by itself prove email delivery succeeded.

## Legal review

The agreement is an operational draft for counsel review, not a legal opinion. Have a Philippine lawyer review the final terms before use, especially the quitclaim/release, indemnity, intellectual-property assignment/license, limitation of liability, data-protection obligations, and non-circumvention/non-solicitation restrictions. Do not rely on a blanket waiver of non-waivable statutory rights.
