# KELBRIC Gmail pass sender

**Sender identity: kelbrictech@gmail.com.** Apps Script uses MailApp (send-only) under the account that deploys it. No inbox-reading scopes are needed.

## Google Apps Script setup

1. Sign in at https://script.google.com using **kelbrictech@gmail.com**.
2. Create a new standalone project named **KELBRIC Discovery Pass Sender**.
3. Replace Code.gs with the exact contents of `integrations/google-apps-script/Code.gs` from this GitHub repository.
4. In the Apps Script function selector choose `initializeBridge`, click **Run**, and authorize mail sending from `kelbrictech@gmail.com`. This initializes a random private bridge secret and invokes a real self-test email.
5. Check the inbox and Spam of `kelbrictech@gmail.com` for **KELBRIC Discovery Pass — Gmail sender test**. Then open **Project Settings (gear) → Script Properties**, find `KELBRIC_BRIDGE_SECRET`, and copy its value privately. Do not publish or paste it into GitHub.
6. Deploy → New deployment → gear → Web app. Description `KELBRIC Sender`. Execute as **Me**, access **Anyone**. Confirm the deploying account is `kelbrictech@gmail.com`. Copy the final `/exec` URL (not `/dev`).
7. In the Neon project **KELBRIC-SHOWROOM** → Functions → `kelbricapi`, configure **GMAIL_BRIDGE_URL** with the `/exec` URL and **GMAIL_BRIDGE_SECRET** with the exact same value as the Script Property. Preserve existing `ADMIN_ACCESS_KEY` and Neon-managed database variables.
8. From the operator dashboard, conduct a test lead walkthrough and approve a 24-hour evaluation pass to an email you control. Check the recipient inbox for the invitation, activate once, confirm that reusing the one-time link fails, and revoke the pass to verify access denial.

## Expected verification

- Apps Script self-test: confirms sending authorization and receipt **from kelbrictech@gmail.com**.
- Backend `/health`: `mail_configured:true`, `mail_provider:gmail_apps_script`, `sender:kelbrictech@gmail.com` once configured.
- Staff approval: sender bridge returns `{ok:true,sender:'kelbrictech@gmail.com'}` after MailApp accepts the email, allowing the backend to mark the pass `sent`.
- Recipient receipt, single-use redemption, expiry, and revocation must be checked separately; an accepted send does not prove inbox delivery.

## Safety

- Do not put the bridge URL and secret together in any public place. Neither secret belongs in GitHub.
- Bridge runs as the Gmail owner, and only authorized backend calls carrying the secret can request a send.
- Consumer Gmail Apps Script quota is currently 100 recipients per day and may change.
- The sender account can always revoke Apps Script authorization. For larger production sending volumes use a transactional provider with a verified domain.
- If the bridge is unreachable, rejects the sender, or is not configured, no usable evaluation pass is issued.
- Do not change the source repository to private until the public showroom hosting has migrated safely.

## Exact brandmark in sent emails

The Apps Script source includes a JPEG crop taken from the uploaded KELBRIC brand sheet. Its `inlineImages` parameter renders the exact wordmark in outgoing Gmail invitations, avoiding remote-image hosting and replacing the `%%KELBRIC_LOGO%%` placeholder in server HTML. This is public branding data, not a secret. After updating Code.gs, redeploy the Web app version to activate code changes.
