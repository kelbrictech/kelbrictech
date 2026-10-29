/**
 * KELBRIC Discovery Pass Gmail sender
 *
 * Run/Deploy this Google Apps Script under kelbrictech@gmail.com.
 * Script Properties must include KELBRIC_BRIDGE_SECRET (a random 32+ byte
 * value, shared with the Neon Function environment under GMAIL_BRIDGE_SECRET).
 *
 * Deploy > New deployment > Web app
 * Execute as: Me (kelbrictech@gmail.com)
 * Who has access: Anyone (the endpoint itself validates the shared secret)
 *
 * Do NOT add the shared secret to this file or to GitHub.
 */
var KELBRIC_SENDER = 'kelbrictech@gmail.com';
function jsonResponse_(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
      .setMimeType(ContentService.MimeType.JSON);
}
function doGet() {
  // Do not publish connection or quota details to unauthenticated callers.
  return jsonResponse_({ok:false,error:'Use authenticated POST'});
}
function doPost(e) {
  try {
    var expected = PropertiesService.getScriptProperties().getProperty('KELBRIC_BRIDGE_SECRET');
    if (!expected || expected.length < 40) return jsonResponse_({ok:false,error:'Sender bridge is not configured'});
    var input = JSON.parse(e && e.postData && e.postData.contents || '{}');
    if (!input || typeof input !== 'object' || input.secret !== expected)
      return jsonResponse_({ok:false,error:'Unauthorized'});
    var actualSender = Session.getEffectiveUser().getEmail().trim().toLowerCase();
    if (actualSender !== KELBRIC_SENDER)
      return jsonResponse_({ok:false,error:'The script must execute as kelbrictech@gmail.com'});
    var to = input.to, subject = input.subject, text = input.text, html = input.html;
    if (typeof to !== 'string' || to.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(to) ||
        typeof subject !== 'string' || subject.length > 180 ||
        typeof text !== 'string' || !text || text.length > 10000 ||
        typeof html !== 'string' || !html || html.length > 15000)
      return jsonResponse_({ok:false,error:'Invalid mail parameters'});
    if (MailApp.getRemainingDailyQuota() < 1)
      return jsonResponse_({ok:false,error:'Daily Gmail sending quota exhausted'});
    MailApp.sendEmail({
      to:to,
      subject:subject,
      body:text,
      htmlBody:html,
      name:'KELBRIC Technologies',
      replyTo:KELBRIC_SENDER
    });
    return jsonResponse_({ok:true,sender:KELBRIC_SENDER});
  } catch (err) {
    console.error('KELBRIC mail bridge failure',String(err && err.message || err));
    return jsonResponse_({ok:false,error:'Email sending failed; check Apps Script executions'});
  }
}

/**
 * First-run setup: create a private bridge secret, then send a REAL
 * self-test email from the currently signed-in Google account.
 * Retrieve the generated secret only from Project Settings → Script Properties.
 */
function initializeBridge() {
  var sender = Session.getEffectiveUser().getEmail().trim().toLowerCase();
  if (sender !== KELBRIC_SENDER) throw new Error('Run this as kelbrictech@gmail.com');
  var properties = PropertiesService.getScriptProperties();
  if (!properties.getProperty('KELBRIC_BRIDGE_SECRET')) {
    var value = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    properties.setProperty('KELBRIC_BRIDGE_SECRET', value);
  }
  testGmailSender();
  console.log('Bridge initialized. Retrieve KELBRIC_BRIDGE_SECRET under Project Settings → Script Properties. Never paste it into source code.');
}

/** Run once in Apps Script to authorize sending and confirm the owner account. */
function testGmailSender() {
  var actualSender = Session.getEffectiveUser().getEmail().trim().toLowerCase();
  if (actualSender !== KELBRIC_SENDER)
    throw new Error('Sign in as kelbrictech@gmail.com before deploying this script.');
  MailApp.sendEmail({
    to:KELBRIC_SENDER,
    subject:'KELBRIC Discovery Pass — Gmail sender test',
    body:'This is a real sender-authorization test from the KELBRIC Google Apps Script. If this email arrived, MailApp can send from the account.',
    name:'KELBRIC Technologies',
    replyTo:KELBRIC_SENDER
  });
  console.log('Gmail send invoked by ' + actualSender);
}
