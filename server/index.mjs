import {createHash,randomBytes,timingSafeEqual,scryptSync} from 'node:crypto';

const APPS=new Set(['stayvia','healthnote','fitinerary','praktista','creatoready']);
const TIMES=new Set(['urgent','soon','research']);
const ORIGINS=new Set(['https://kelbric.com','https://www.kelbric.com','https://kelbrictech.kelbrictech.workers.dev']);
const STAGES=['new','contacted','qualified','scheduled','walkthrough_complete','closed_lost'];
const SITE='https://kelbric.com/';
const MAX_BODY=9000;
const hash=v=>createHash('sha256').update(v).digest('hex');
const generate=()=>randomBytes(32).toString('base64url');
const emailOK=v=>typeof v==='string'&&v.length<=254&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v);
const tidy=(v,n=500)=>typeof v==='string'?v.trim().slice(0,n):'';
const safe=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===b.length&&a.length>0&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const GMAIL_SENDER='kelbrictech@gmail.com';
const configuredBridge=()=>Boolean(
  process.env.GMAIL_BRIDGE_SECRET &&
  process.env.GMAIL_BRIDGE_SECRET.length>=40 &&
  /^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(process.env.GMAIL_BRIDGE_URL||'')
);
const mailConfigured=()=>configuredBridge();
const passHash=p=>{
  const salt=randomBytes(16).toString('hex');
  const digest=scryptSync(p,salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024}).toString('hex');
  return 'scrypt:'+salt+':'+digest;
};
const checkPass=(input,stored)=>{
  try{
    const [algo,salt,expected]=String(stored).split(':');
    if(algo!=='scrypt'||!salt||!expected)return false;
    const digest=scryptSync(input,salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024});
    return timingSafeEqual(digest,Buffer.from(expected,'hex'));
  }catch{return false;}
};
const allowedPassword=p=>typeof p==='string'&&p.length>=14&&p.length<=128;
function cors(origin){return ORIGINS.has(origin)?{'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Methods':'GET,POST,PATCH,DELETE,OPTIONS','Access-Control-Allow-Headers':'Content-Type,Authorization','Access-Control-Max-Age':'300'}:{};}
function reply(value,status=200,origin=null){return new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',...cors(origin)}});}
function fail(message,status=400){return Object.assign(new Error(message),{status});}
async function readJSON(req){
  if(Number(req.headers.get('content-length')||0)>MAX_BODY)throw fail('Request too large',413);
  const body=await req.text();if(body.length>MAX_BODY)throw fail('Request too large',413);
  try{const obj=JSON.parse(body);if(!obj||Array.isArray(obj)||typeof obj!=='object')throw Error();return obj;}catch{throw fail('Invalid JSON request',400);}
}
async function sql(query,params=[]){
  const cs=process.env.DATABASE_URL;if(!cs)throw Error('Database not configured');
  const host=new URL(cs).hostname;
  const response=await fetch('https://'+host+'/sql',{method:'POST',
    headers:{'Neon-Connection-String':cs,'Neon-Raw-Text-Output':'true','Neon-Array-Mode':'false','Content-Type':'application/json'},
    body:JSON.stringify({query,params:params.map(x=>x===null?null:String(x))}),signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('Database unavailable ('+response.status+')');
  const data=await response.json();if(!Array.isArray(data.rows))throw Error('Database response invalid');
  return data.rows;
}
const authToken=req=>/^Bearer ([A-Za-z0-9_-]{20,160})$/.exec(req.headers.get('authorization')||'')?.[1]||'';
async function staff(req){
  const token=authToken(req);if(!token)return null;
  const rows=await sql("SELECT s.id,s.name,s.email,s.role,s.active FROM showroom_staff_sessions se JOIN showroom_staff s ON s.id=se.staff_id WHERE se.token_hash=$1 AND se.expires_at>now() AND s.active=true LIMIT 1",[hash(token)]);
  return rows[0]||null;
}
function requireManager(s){if(!s||!['admin','bdm'].includes(s.role))throw fail('Business Development Manager access required',403);}
function requireAdmin(s){if(!s||s.role!=='admin')throw fail('Administrator access required',403);}
async function audit(s,action,target,info={}){
  await sql('INSERT INTO showroom_bdm_audit(actor_staff_id,action,target_id,data) VALUES ($1::uuid,$2,$3,$4::jsonb)',[s?.id||null,action,target||null,JSON.stringify(info)]);
}
async function prospectForStaff(s,id){
  const rows=await sql('SELECT * FROM showroom_prospects WHERE id=$1::uuid',[id]);const p=rows[0];
  if(!p)throw fail('Prospect not found',404);
  if(s.role!=='admin'&&s.role==='bdm'&&p.assigned_staff_id!==s.id)throw fail('Claim this prospect first or ask an administrator to assign it',403);
  if(s.role==='specialist'&&!['scheduled','walkthrough_complete'].includes(p.stage))throw fail('Access denied',403);
  return p;
}
function validateId(v){if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v||''))throw fail('Invalid ID',400);return v;}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PREVIEW={
 stayvia:{title:'STAYVIA',status:'DESIGN approved · BUILD underway',text:'The approved single-property hotel workflow includes reservations, front desk, housekeeping and billing. This is a curated design briefing; functional evaluation awaits verified implementation.',path:'Availability → Reservation → Confirmation → Check-in → Housekeeping'},
 healthnote:{title:'HEALTHNOTE',status:'Prototype · synthetic data only',text:'The demonstration describes source-labelled lab record tracking and on-device archiving. Never upload real medical information to the current prototype.',path:'Sample capture → provenance → timeline'},
 fitinerary:{title:'FITINERARY',status:'Client-side planning application',text:'Adult meal-planning concepts cover recipes, grocery consolidation and PDF export. Calorie information is an estimate and is not medical advice.',path:'Preferences → meal plan → grocery summary'},
 praktista:{title:'PRAKTISTA',status:'Concept · no verified working demo',text:'A guided product discussion about rehearsal and collaboration requirements. The functional application is not represented as available.',path:'Discovery → requirements → feasibility'},
 creatoready:{title:'Creato’Ready',status:'Static package; deployment not independently verified',text:'Media preparation concepts include browser-based image and video export, with local processing where supported.',path:'Input → processing → export'}
};

/**
 * Google ContentService responds to a POST with a 302 redirect to an
 * ephemeral script.googleusercontent.com/macros/echo result.
 * Some 2026 Google responses return a temporary 404 at that second hop.
 *
 * Never retry the POST: the email may have been sent successfully already.
 * Retry ONLY GET to the same response URL, so no duplicate mail is sent.
 */
async function gmailBridgePost(payload){
  if(!mailConfigured())throw fail('Gmail bridge is not configured',503);
  let response;
  try{
    response=await fetch(process.env.GMAIL_BRIDGE_URL,{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({secret:process.env.GMAIL_BRIDGE_SECRET,...payload}),
      signal:AbortSignal.timeout(16000),redirect:'manual'
    });
  }catch{
    throw fail('Gmail bridge POST failed before confirmation. Check the exact deployed Web app URL and Apps Script executions before trying again.',503);
  }

  if([301,302,303,307,308].includes(response.status)){
    const target=response.headers.get('location')||'';
    let redirectURL;
    try{
      redirectURL=new URL(target,process.env.GMAIL_BRIDGE_URL);
    }catch{throw fail('Gmail response redirected to an invalid URL; check Apps Script deployment.',503);}
    if(redirectURL.protocol!=='https:'||
       redirectURL.hostname!=='script.googleusercontent.com'||
       !redirectURL.pathname.startsWith('/macros/echo'))
      throw fail('Gmail POST redirected outside Google ContentService. Check Web app Execute as Me / Anyone settings.',503);

    const echoURL=redirectURL.href;
    for(let attempt=1;attempt<=4;attempt++){
      try{
        response=await fetch(echoURL,{
          method:'GET',redirect:'manual',signal:AbortSignal.timeout(7500)
        });
      }catch{
        if(attempt===4)throw fail('Gmail sent-response endpoint unreachable. Check Apps Script executions and Gmail Sent before retrying.',503);
        await new Promise(resolve=>setTimeout(resolve,1000*attempt));
        continue;
      }
      if(response.status===404&&attempt<4){
        await new Promise(resolve=>setTimeout(resolve,1000*attempt));
        continue;
      }
      break;
    }
    if(response.status===404)
      throw fail('Google ContentService returned 404 after POST. The email may already have been sent; check Apps Script executions and Gmail Sent before another attempt.',503);
    if([301,302,303,307,308].includes(response.status))
      throw fail('Google ContentService returned an unexpected secondary redirect. Check Apps Script executions.',503);
  }else if(response.status===404){
    throw fail('Google Web app URL returned HTTP 404 on initial POST. Copy the exact Web app /exec URL from Manage deployments; do not use a Library deployment.',503);
  }
  if(!response.ok)throw fail('Google Gmail bridge returned HTTP '+response.status+'. Inspect Web app deployment and Apps Script executions.',503);

  const result=await response.json().catch(()=>null);
  if(!result)throw fail('Google returned a non-JSON response after the POST; check Apps Script executions before retrying.',503);
  if(result.ok!==true||result.sender!==GMAIL_SENDER){
    const known=new Set(['Unauthorized','Sender bridge is not configured','The script must execute as kelbrictech@gmail.com','Invalid mail parameters','Daily Gmail sending quota exhausted','Email sending failed; check Apps Script executions']);
    const reason=known.has(result.error)?result.error:'Unexpected sender response';
    throw fail('Gmail bridge rejected request: '+reason+'. Verify the matching Script Property secret and sender account.',503);
  }
  return true;
}

async function sendEmail(email,app,url,hours){
  if(!mailConfigured())throw fail('Gmail sender is not configured. Connect the authorized KELBRIC Apps Script bridge.',503);
  const name=PREVIEW[app].title,period=hours===168?'7 days':hours===1?'1 hour':hours+' hours';
  const subject='Your KELBRIC '+name+' Evaluation Pass';
  const text=[
    'KELBRIC TECHNOLOGIES',
    "BUILDING INTELLIGENT SOLUTIONS. EMPOWERING WHAT'S NEXT.",
    '',
    'Hello,',
    '',
    'Following your guided walkthrough, our Business Development team has approved a limited evaluation of '+name+'.',
    '',
    'Product: '+name,
    'Access duration: '+period,
    'Activation link: '+url,
    '',
    'This is a single-use invitation. Only approved showroom material is accessible, and the pass can be revoked at any time.',
    'If you did not request this invitation, you can ignore this email.',
    '',
    'Regards,',
    'Business Development',
    'KELBRIC Technologies',
    'kelbrictech@gmail.com'
  ].join('\n');
  const html=[
    '<html><body style="margin:0;padding:0;background:#F3F5F8;font-family:Arial,Helvetica,sans-serif">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F5F8"><tr><td align="center" style="padding:32px 16px">',
    '<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;background:#FFFFFF;border:1px solid #D1D5DB">',
    '<tr><td style="padding:30px 38px 24px;border-bottom:4px solid #1565C0">%%KELBRIC_LOGO%%</td></tr>',
    '<tr><td style="padding:36px 38px 30px">',
    '<p style="font-size:11px;letter-spacing:2px;font-weight:bold;color:#1565C0;margin:0 0 16px">PRIVATE SHOWROOM / EVALUATION ACCESS</p>',
    '<h1 style="font-size:27px;line-height:1.25;margin:0 0 22px;color:#0D1B2A">Your '+esc(name)+' Evaluation Pass</h1>',
    '<p style="font-size:15px;line-height:1.7;color:#343B43">Hello,</p>',
    '<p style="font-size:15px;line-height:1.7;color:#343B43">Following your guided walkthrough, our Business Development team has approved a limited evaluation of <strong>'+esc(name)+'</strong>.</p>',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F5F8;border-left:3px solid #1565C0;margin:22px 0 26px"><tr><td style="padding:18px 20px">',
    '<p style="font-size:13px;color:#5B616B;margin:0 0 10px">APPROVED PRODUCT<br><strong style="font-size:17px;color:#0D1B2A">'+esc(name)+'</strong></p>',
    '<p style="font-size:13px;color:#5B616B;margin:0">ACCESS DURATION<br><strong style="font-size:17px;color:#0D1B2A">'+period+'</strong></p>',
    '</td></tr></table>',
    '<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#1565C0"><a href="'+esc(url)+'" style="display:inline-block;padding:16px 24px;color:#FFFFFF;text-decoration:none;font-weight:bold;font-size:14px">Activate Evaluation Pass</a></td></tr></table>',
    '<p style="font-size:13px;color:#5B616B;line-height:1.7;margin:25px 0 8px">Single-use invitation. Access expires automatically and may be revoked. It includes only approved showroom content; source code is excluded.</p>',
    '<p style="font-size:12px;word-break:break-all;color:#5B616B">'+esc(url)+'</p>',
    '<p style="font-size:14px;line-height:1.7;color:#343B43;margin-top:26px">If you did not request this invitation, please ignore this message.</p>',
    '<p style="font-size:14px;line-height:1.7;color:#343B43;margin:22px 0 0">Regards,<br><strong>KELBRIC Technologies</strong><br>Business Development</p>',
    '</td></tr>',
    '<tr><td style="background:#0D1B2A;padding:22px 38px"><p style="font-size:10px;line-height:1.6;letter-spacing:1px;color:#FFFFFF;margin:0">BUILDING INTELLIGENT SOLUTIONS.<br><span style="color:#75B3FF">EMPOWERING WHAT&#39;S NEXT.</span></p><p style="font-size:12px;color:#D1D5DB;margin:15px 0 0">kelbrictech@gmail.com</p></td></tr>',
    '</table></td></tr></table></body></html>'
  ].join('');
  await gmailBridgePost({to:email,subject,text,html});
  return true;
}

/**
 * Staff-only connectivity diagnostic. It sends a clearly identified email
 * to the owner's test inbox; it never creates or authorizes a client pass.
 */

async function sendWalkthroughMessage(p,manager,kind){
  const product=PREVIEW[p.app_id].title;
  const intro=kind==='intro';
  const when=intro?'':new Date(p.meeting_start).toLocaleString('en-PH',{timeZone:'Asia/Manila',year:'numeric',month:'long',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  const title=intro?'Your '+product+' inquiry':'Your '+product+' walkthrough details';
  const first=intro?'Thank you for contacting KELBRIC Technologies about '+product+'. Our Business Development team would like to understand your goals. Please reply with a convenient time for a short conversation.':'Your staff-led '+product+' walkthrough is scheduled for '+when+'. Please join using the meeting link below.';
  const after=intro?'After discussing your needs, our team can arrange a guided demonstration. Any evaluation access requires a completed walkthrough and manager approval.':'The walkthrough is led by a KELBRIC representative. Private evaluation access, if appropriate, is considered after the session.';
  const link=intro?'':p.meeting_url;
  const lines=['KELBRIC TECHNOLOGIES',"BUILDING INTELLIGENT SOLUTIONS. EMPOWERING WHAT'S NEXT.",'', 'Hello,','',first,'',after,'',...(link?['Meeting time: '+when,'Meeting URL: '+link,'']:[]),'Inquiry reference: '+p.id,'','Please reply to this email with questions.','','Regards,',manager.name,'KELBRIC Business Development',GMAIL_SENDER];
  const html=[
    '<html><body style="margin:0;padding:28px 14px;background:#F3F5F8;font:15px/1.7 Arial,sans-serif">',
    '<table role="presentation" align="center" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:white;border:1px solid #D1D5DB">',
    '<tr><td style="padding:28px 36px;border-bottom:4px solid #1565C0">%%KELBRIC_LOGO%%</td></tr>',
    '<tr><td style="padding:30px 36px;color:#0D1B2A"><p style="color:#1565C0;letter-spacing:1px;font-size:11px">PRIVATE SHOWROOM / BUSINESS DEVELOPMENT</p><h1 style="font-size:26px;line-height:1.3">'+esc(title)+'</h1>',
    '<p>Hello,</p><p>'+esc(first)+'</p><p>'+esc(after)+'</p>',
    ...(link?['<p><strong>'+esc(when)+'</strong></p><p><a style="display:inline-block;background:#1565C0;color:white;text-decoration:none;padding:14px 18px" href="'+esc(link)+'">Join virtual walkthrough</a></p><p style="overflow-wrap:anywhere;font-size:12px">'+esc(link)+'</p>']:[]),
    '<p style="font-size:12px;color:#5B616B">Inquiry reference: '+esc(p.id)+'</p>',
    '<p>Reply directly to this email with questions.</p><p>Regards,<br>'+esc(manager.name)+'<br>KELBRIC Business Development</p></td></tr>',
    '<tr><td style="background:#0D1B2A;color:white;padding:22px 36px;font-size:11px;letter-spacing:1px">BUILDING INTELLIGENT SOLUTIONS.<br><span style="color:#7BBEFF">EMPOWERING WHAT&#39;S NEXT.</span></td></tr>',
    '</table></body></html>'
  ].join('');
  await gmailBridgePost({to:p.email,subject:'KELBRIC '+product+' — '+(intro?'Thank you for your inquiry':'Virtual walkthrough confirmation'),text:lines.join('\n'),html});
  return true;
}

async function handle(req){
  const u=new URL(req.url),path=u.pathname.replace(/\/+$/,'')||'/',origin=req.headers.get('origin'),method=req.method.toUpperCase();
  if(method==='OPTIONS')return new Response(null,{status:204,headers:cors(origin)});
  if(origin&&!ORIGINS.has(origin))return reply({error:'Origin not permitted'},403,origin);
  const ok=(v,status=200)=>reply(v,status,origin);
  if(path==='/health'&&method==='GET'){await sql('SELECT 1');return ok({ok:true,version:3,staff_auth:true,mail_configured:mailConfigured(),mail_provider:mailConfigured()?'gmail_apps_script':'unconfigured',sender:GMAIL_SENDER,self_service_passes:false});}
  if(path==='/v1/passes'&&method==='POST')return ok({error:'Self-service passes have been disabled. Request a guided walkthrough.'},410);
  if(path.startsWith('/v1/'))return ok({error:'Legacy API retired. Use the managed showroom.'},410);

  if(method==='POST'&&path==='/v2/bootstrap'){
    const body=await readJSON(req),key=process.env.ADMIN_ACCESS_KEY||'';
    if(!key||!safe(body.admin_key,key))throw fail('Invalid bootstrap credentials',401);
    if(!emailOK(body.email)||!allowedPassword(body.password)||tidy(body.name,120).length<2)throw fail('Valid email, name and password of at least 14 characters required',400);
    const rows=await sql("INSERT INTO showroom_staff(email,name,password_hash,role) SELECT $1,$2,$3,'admin' WHERE NOT EXISTS (SELECT 1 FROM showroom_staff) RETURNING id,email,name,role",[body.email.toLowerCase(),tidy(body.name,120),passHash(body.password)]);
    if(!rows.length)throw fail('Administrator onboarding already completed',409);
    await audit(rows[0],'admin_bootstrapped',rows[0].id);
    return ok({created:true,email:rows[0].email},201);
  }

  if(method==='POST'&&path==='/v2/staff/login'){
    const input=await readJSON(req),em=tidy(input.email,254).toLowerCase(),pw=input.password;
    if(!emailOK(em)||typeof pw!=='string')throw fail('Invalid credentials',401);
    const attempts=await sql("SELECT count(*)::int AS n FROM showroom_staff_login_attempts WHERE email=$1 AND created_at>now()-interval '15 minutes'",[em]);
    if(Number(attempts[0].n)>=8)throw fail('Too many attempts. Try again later.',429);
    await sql('INSERT INTO showroom_staff_login_attempts(email) VALUES ($1)',[em]);
    const user=(await sql('SELECT id,email,name,role,password_hash FROM showroom_staff WHERE email=$1 AND active=true',[em]))[0];
    if(!user||!checkPass(pw,user.password_hash))throw fail('Invalid credentials',401);
    const t=generate();
    await sql("INSERT INTO showroom_staff_sessions(staff_id,token_hash) VALUES ($1::uuid,$2)",[user.id,hash(t)]);
    return ok({staff:{id:user.id,email:user.email,name:user.name,role:user.role},token:t,expires_hours:12});
  }

  if(method==='POST'&&path==='/v2/prospects'){
    const b=await readJSON(req);
    if(b.website)return ok({received:true},202);
    if(b.consent!==true||!APPS.has(b.app_id)||!emailOK(b.email)||!TIMES.has(b.timeline)||
      tidy(b.profile,60).length<1||tidy(b.need,60).length<1||typeof b.notes!=='string'||b.notes.length>1500||
      typeof b.business_name!=='string'||b.business_name.length>120||typeof b.marketing_opt_in!=='boolean')throw fail('Please complete all required fields and consent',400);
    const email=b.email.trim().toLowerCase();
    const rows=await sql("INSERT INTO showroom_prospects(app_id,email,profile,need,timeline,business_name,notes,marketing_opt_in) SELECT $1,$2,$3,$4,$5,$6,$7,$8::boolean WHERE (SELECT count(*) FROM showroom_prospects WHERE lower(email)=$2 AND created_at>now()-interval '1 day')<3 RETURNING id",[b.app_id,email,tidy(b.profile,60),tidy(b.need,60),b.timeline,tidy(b.business_name,120),tidy(b.notes,1500),b.marketing_opt_in]);
    if(!rows.length)throw fail('Too many requests for this email address today',429);
    return ok({received:true,reference:rows[0].id,stage:'new',access_granted:false},201);
  }

  if(method==='POST'&&path==='/v2/evaluation/redeem'){
    const b=await readJSON(req);
    if(typeof b.ticket!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(b.ticket))throw fail('Invalid invitation',400);
    const token=generate();
    const rows=await sql("UPDATE showroom_evaluations SET redeemed_at=now(),access_hash=$1 WHERE ticket_hash=$2 AND status='sent' AND expires_at>now() AND redeemed_at IS NULL RETURNING app_id,expires_at",[hash(token),hash(b.ticket)]);
    if(rows.length)return ok({access_token:token,app_id:rows[0].app_id,expires_at:rows[0].expires_at,content:PREVIEW[rows[0].app_id]});
    throw fail('Invitation expired, revoked, or already activated',410);
  }

  if(path==='/v2/evaluation/me'&&method==='GET'){
    const token=authToken(req);if(!token)throw fail('Evaluation pass required',401);
    const rows=await sql("SELECT app_id,expires_at FROM showroom_evaluations WHERE access_hash=$1 AND status='sent' AND expires_at>now() AND revoked_at IS NULL AND redeemed_at IS NOT NULL LIMIT 1",[hash(token)]);
    if(rows.length)return ok({app_id:rows[0].app_id,expires_at:rows[0].expires_at,content:PREVIEW[rows[0].app_id]});
    throw fail('Evaluation access expired or revoked',401);
  }

  if(!path.startsWith('/v2/staff/'))return ok({error:'Not found'},404);
  const s=await staff(req);if(!s)throw fail('Staff login required',401);

  if(path==='/v2/staff/configuration'&&method==='GET'){
    requireAdmin(s);
    // All fields are read-only, sourced from current runtime settings or production tables.
    // Never return credentials, connection strings, full script deployment URLs, or tokens.
    const records=await sql("SELECT (SELECT count(*)::int FROM showroom_staff WHERE active=true) AS active_staff,(SELECT count(*)::int FROM showroom_staff WHERE active=true AND role='bdm') AS active_bdms,(SELECT count(*)::int FROM showroom_prospects) AS prospects,(SELECT count(*)::int FROM showroom_prospects WHERE stage='scheduled') AS scheduled,(SELECT count(*)::int FROM showroom_prospects WHERE stage='walkthrough_complete') AS walkthroughs_completed,(SELECT count(*)::int FROM showroom_prospects WHERE stage='walkthrough_complete' AND NOT EXISTS(SELECT 1 FROM showroom_evaluations e WHERE e.prospect_id=showroom_prospects.id AND e.status IN ('pending','sent'))) AS eligible_for_approval,(SELECT count(*)::int FROM showroom_evaluations) AS total_production_passes,(SELECT count(*)::int FROM showroom_evaluations WHERE status='sent' AND expires_at>now() AND revoked_at IS NULL) AS active_passes,(SELECT count(*)::int FROM showroom_evaluations WHERE status='pending') AS pending_passes,(SELECT count(*)::int FROM showroom_evaluations WHERE redeemed_at IS NOT NULL) AS activations,(SELECT count(*)::int FROM showroom_evaluations WHERE status='revoked') AS revoked_passes,(SELECT max(created_at) FROM showroom_bdm_audit WHERE action='gmail_test_sent') AS last_diagnostic_sender_ack_at,(SELECT max(sent_at) FROM showroom_evaluations WHERE status='sent') AS last_production_pass_email_at");
    const d=records[0]||{};
    return ok({
      observed_at:new Date().toISOString(),
      deployment:{
        api_runtime:'Neon Functions · Node.js 24',database:'Neon Postgres',database_reachable:true,frontend_hosting:'Cloudflare Workers',
        allowed_browser_origin:Array.from(ORIGINS),public_showroom:SITE,
        api_authentication:'Individual staff login · server-verified sessions',
        client_entry:'Staff-led walkthrough request',self_service_passes:false
      },
      email:{
        configured:mailConfigured(),sender:GMAIL_SENDER,provider:'Google Apps Script / Gmail',
        credential_values_exposed:false,last_diagnostic_sender_ack_at:d.last_diagnostic_sender_ack_at||null,
        last_production_pass_email_at:d.last_production_pass_email_at||null
      },
      production_pass:{
        requires_assigned_manager:true,requires_completed_walkthrough:true,
        allowed_duration_hours:[24,72,168],single_use_invitation:true,
        server_verified_session:true,expiring_access:true,revocable:true,
        access_scope:'curated_product_brief_only',
        separate_application_integrations:false
      },
      counts:{
        active_staff:Number(d.active_staff||0),active_bdms:Number(d.active_bdms||0),
        prospects:Number(d.prospects||0),scheduled:Number(d.scheduled||0),
        walkthroughs_completed:Number(d.walkthroughs_completed||0),
        eligible_for_approval:Number(d.eligible_for_approval||0),
        production_passes:Number(d.total_production_passes||0),
        active_passes:Number(d.active_passes||0),pending_passes:Number(d.pending_passes||0),
        activations:Number(d.activations||0),revoked_passes:Number(d.revoked_passes||0)
      },
      products:Array.from(APPS).map(key=>({
        id:key,title:PREVIEW[key].title,development_status:PREVIEW[key].status,
        available_with_pass:'approved briefing',protected_app_deployment_connected:false
      })),
      resources:{
        github_repo:'https://github.com/kelbrictech/kelbrictech',
        neon_console:'https://console.neon.tech',
        apps_script_project:'https://script.google.com/d/1_obzjGGzXwzSjM4a7yGpei9FNWv1Y-4XlZ-P_ijLE817HeQL2yG5dXVf/edit'
      }
    });
  }
  if(path==='/v2/staff/me'&&method==='GET')return ok({staff:s,mail_configured:mailConfigured()});
  if(path==='/v2/staff/logout'&&method==='POST'){
    await sql('DELETE FROM showroom_staff_sessions WHERE token_hash=$1',[hash(authToken(req))]);return ok({logged_out:true});
  }
  if(path==='/v2/staff/password'&&method==='POST'){
    const b=await readJSON(req);if(!allowedPassword(b.new_password)||typeof b.current_password!=='string')throw fail('Use a new password of at least 14 characters',400);
    const user=(await sql('SELECT password_hash FROM showroom_staff WHERE id=$1::uuid',[s.id]))[0];
    if(!checkPass(b.current_password,user.password_hash))throw fail('Current password incorrect',403);
    await sql('UPDATE showroom_staff SET password_hash=$1 WHERE id=$2::uuid',[passHash(b.new_password),s.id]);
    await sql('DELETE FROM showroom_staff_sessions WHERE staff_id=$1::uuid',[s.id]);
    await audit(s,'password_changed',s.id);
    return ok({password_changed:true,sign_in_again:true});
  }
  if(path==='/v2/staff/team'&&method==='GET'){requireAdmin(s);
    return ok({staff:await sql('SELECT id,name,email,role,active,created_at FROM showroom_staff ORDER BY created_at')});
  }
  if(path==='/v2/staff/team'&&method==='POST'){requireAdmin(s);const b=await readJSON(req);
    if(!emailOK(b.email)||!allowedPassword(b.password)||tidy(b.name,120).length<2||!['bdm','specialist','admin'].includes(b.role))throw fail('Valid name, email, role and 14-character password required',400);
    const rows=await sql("INSERT INTO showroom_staff(name,email,role,password_hash) VALUES ($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING RETURNING id,name,email,role",[tidy(b.name,120),b.email.toLowerCase(),b.role,passHash(b.password)]);
    if(!rows.length)throw fail('Staff email already exists',409);
    await audit(s,'staff_created',rows[0].id,{role:rows[0].role});
    return ok({staff:rows[0]},201);
  }
  const staffMatch=/^\/v2\/staff\/team\/([0-9a-f-]{36})$/.exec(path);
  if(staffMatch&&method==='PATCH'){requireAdmin(s);const id=validateId(staffMatch[1]),b=await readJSON(req);
    if(id===s.id)throw fail('Cannot disable or change your own role from this screen',403);
    if(typeof b.active!=='boolean')throw fail('Specify staff active status',400);
    const rows=await sql('UPDATE showroom_staff SET active=$1::boolean WHERE id=$2::uuid RETURNING id,active',[b.active,id]);
    if(!rows.length)throw fail('Staff not found',404);
    if(!b.active)await sql('DELETE FROM showroom_staff_sessions WHERE staff_id=$1::uuid',[id]);
    await audit(s,'staff_active_changed',id,{active:b.active});return ok({staff:rows[0]});
  }
  if(path==='/v2/staff/dashboard'&&method==='GET'){
    const params=s.role==='bdm'?[s.id]:[];
    const w=s.role==='admin'?'':s.role==='bdm'?" WHERE assigned_staff_id IS NULL OR assigned_staff_id=$1::uuid":" WHERE stage IN ('scheduled','walkthrough_complete')";
    const prospects=await sql("SELECT p.id,p.app_id,p.email,p.business_name,p.profile,p.need,p.timeline,p.notes,p.stage,p.assigned_staff_id,p.meeting_start,p.meeting_url,p.meeting_notes,p.meeting_completed_at,p.contact_email_sent_at,p.meeting_invitation_sent_at,p.next_followup_at,p.followup_notes,p.created_at,p.updated_at,owner.name AS bdm_name FROM showroom_prospects p LEFT JOIN showroom_staff owner ON owner.id=p.assigned_staff_id"+w.replace('assigned_staff_id','p.assigned_staff_id')+" ORDER BY p.created_at DESC LIMIT 100",params);
    const count=await sql('SELECT count(*)::int AS n FROM showroom_prospects');
    return ok({prospects,total:Number(count[0].n),staff:s,mail_configured:mailConfigured()});
  }
  const prospect=/^\/v2\/staff\/prospects\/([0-9a-f-]{36})$/.exec(path);
  if(prospect&&method==='PATCH'){
    const id=validateId(prospect[1]),b=await readJSON(req),action=b.action;
    let p;
    if(action==='claim'){
      requireManager(s);
      const rows=await sql('UPDATE showroom_prospects SET assigned_staff_id=$1::uuid,updated_at=now() WHERE id=$2::uuid AND assigned_staff_id IS NULL RETURNING id',[s.id,id]);
      if(!rows.length)throw fail('Prospect already assigned or not found',409);
      await audit(s,'prospect_claimed',id);return ok({updated:true});
    }
    if(action==='assign'){
      requireAdmin(s);
      const who=(await sql("SELECT id FROM showroom_staff WHERE id=$1::uuid AND active=true AND role='bdm'",[validateId(b.staff_id)]))[0];
      if(!who)throw fail('Assign an active BDM',400);
      await sql('UPDATE showroom_prospects SET assigned_staff_id=$1::uuid,updated_at=now() WHERE id=$2::uuid',[b.staff_id,id]);
      await audit(s,'prospect_assigned',id,{to:b.staff_id});return ok({updated:true});
    }
    p=await prospectForStaff(s,id);
    if(action==='advance'){
      requireManager(s);
      const next=b.stage;
      const allowed={new:['contacted','closed_lost'],contacted:['qualified','closed_lost'],qualified:['closed_lost'],scheduled:['closed_lost'],walkthrough_complete:['closed_lost'],closed_lost:[]};
      if(!allowed[p.stage]?.includes(next))throw fail('Invalid stage transition',409);
      await sql('UPDATE showroom_prospects SET stage=$1,updated_at=now() WHERE id=$2::uuid',[next,id]);
      await audit(s,'stage_changed',id,{from:p.stage,to:next});return ok({updated:true,stage:next});
    }
    if(action==='schedule'){
      requireManager(s);
      if(p.stage!=='qualified')throw fail('Qualify this prospect before scheduling',409);
      const dt=new Date(b.meeting_start);
      if(!Number.isFinite(dt.getTime())||dt.getTime()<=Date.now()||!/^https:\/\/[^\s<>]{6,480}$/.test(b.meeting_url||''))throw fail('Future meeting time and valid HTTPS link required',400);
      await sql("UPDATE showroom_prospects SET stage='scheduled',meeting_start=$1::timestamptz,meeting_url=$2,updated_at=now() WHERE id=$3::uuid",[dt.toISOString(),b.meeting_url,id]);
      await audit(s,'walkthrough_scheduled',id,{time:dt.toISOString()});
      return ok({updated:true,stage:'scheduled'});
    }
    if(action==='reschedule'){
      requireManager(s);
      if(p.stage!=='scheduled'||p.meeting_completed_at)throw fail('Only scheduled, unfinished walkthroughs can be rescheduled',409);
      const dt=new Date(b.meeting_start);
      if(!Number.isFinite(dt.getTime())||dt.getTime()<=Date.now()||!/^https:\/\/[^\s<>]{6,480}$/.test(b.meeting_url||''))throw fail('Future meeting time and HTTPS link required',400);
      await sql("UPDATE showroom_prospects SET meeting_start=$1::timestamptz,meeting_url=$2,meeting_invitation_sent_at=NULL,updated_at=now() WHERE id=$3::uuid",[dt.toISOString(),b.meeting_url,id]);
      await audit(s,'walkthrough_rescheduled',id,{time:dt.toISOString()});
      return ok({updated:true});
    }
    if(action==='followup'){
      requireManager(s);
      if(p.stage==='closed_lost')throw fail('Cannot set follow-up for a closed opportunity',409);
      const when=b.next_followup_at,date=when?new Date(when):null,notes=tidy(b.notes,1200);
      if(date&&(!Number.isFinite(date.getTime())||date.getTime()<Date.now()-60000||date.getTime()>Date.now()+365*86400000))throw fail('Follow-up must be within the next year',400);
      await sql("UPDATE showroom_prospects SET next_followup_at=$1::timestamptz,followup_notes=$2,updated_at=now() WHERE id=$3::uuid",[date?date.toISOString():null,notes,id]);
      await audit(s,'followup_updated',id,{date:date?date.toISOString():null});
      return ok({updated:true});
    }
    if(action==='complete'){
      requireManager(s);
      if(p.stage!=='scheduled')throw fail('Schedule the walkthrough before marking it complete',409);
      if(!p.meeting_start||!Number.isFinite(new Date(p.meeting_start).getTime())||new Date(p.meeting_start).getTime()>Date.now())
        throw fail('A scheduled walkthrough cannot be marked completed before its start time',409);
      const notes=tidy(b.meeting_notes,1500);
      if(notes.length<5)throw fail('Record the walkthrough outcome before completing',400);
      await sql("UPDATE showroom_prospects SET stage='walkthrough_complete',meeting_completed_at=now(),meeting_notes=$1,updated_at=now() WHERE id=$2::uuid",[notes,id]);
      await audit(s,'walkthrough_completed',id);
      return ok({updated:true,stage:'walkthrough_complete'});
    }
    throw fail('Unknown prospect action',400);
  }
  const messages=/^\/v2\/staff\/prospects\/([0-9a-f-]{36})\/messages$/.exec(path);
  if(messages&&method==='POST'){
    requireManager(s);
    const id=validateId(messages[1]),p=await prospectForStaff(s,id),b=await readJSON(req),kind=b.kind;
    if(!['intro','meeting'].includes(kind))throw fail('Message type must be introduction or meeting',400);
    if(kind==='intro'&&!['new','contacted'].includes(p.stage))throw fail('Introduction is for new or contacted prospects',409);
    if(kind==='meeting'&&(p.stage!=='scheduled'||!p.meeting_url||!p.meeting_start))throw fail('Schedule the meeting first',409);
    if(kind==='meeting'&&new Date(p.meeting_start).getTime()<=Date.now())throw fail('Meeting has already started. Update the schedule before sending an invitation',409);
    if(!mailConfigured())throw fail('Automated Gmail sending is unavailable',503);
    const key=kind==='intro'?'first-contact':new Date(p.meeting_start).toISOString();
    const job=await sql("INSERT INTO showroom_outreach(prospect_id,actor_staff_id,kind,dedupe_key) VALUES($1::uuid,$2::uuid,$3,$4) ON CONFLICT(prospect_id,kind,dedupe_key) DO NOTHING RETURNING id",[id,s.id,kind,key]);
    if(!job.length)throw fail('This message was already requested; review the send status before retrying',409);
    try{
      await sendWalkthroughMessage(p,s,kind);
      await sql("UPDATE showroom_outreach SET status='sent',sent_at=now() WHERE id=$1::uuid",[job[0].id]);
      if(kind==='intro')await sql("UPDATE showroom_prospects SET contact_email_sent_at=now(),stage=CASE WHEN stage='new' THEN 'contacted' ELSE stage END,updated_at=now() WHERE id=$1::uuid",[id]);
      else await sql("UPDATE showroom_prospects SET meeting_invitation_sent_at=now(),updated_at=now() WHERE id=$1::uuid AND meeting_start=$2::timestamptz",[id,key]);
      try{await audit(s,'outreach_sent',id,{kind});}catch(error){console.error('outreach audit unavailable');}
      return ok({sent:true,kind,recipient:p.email});
    }catch(error){
      try{await sql("UPDATE showroom_outreach SET status='uncertain' WHERE id=$1::uuid",[job[0].id]);}catch(logError){console.error('outreach state unavailable');}
      try{await audit(s,'outreach_uncertain',id,{kind});}catch(logError){console.error('outreach audit unavailable');}
      throw fail('Email not confirmed. Check the Gmail Sent folder before taking further action. '+String(error.message||'').slice(0,110),503);
    }
  }
  if(messages&&method==='GET'){
    const id=validateId(messages[1]);await prospectForStaff(s,id);
    return ok({messages:await sql("SELECT id,kind,dedupe_key,status,sent_at,created_at FROM showroom_outreach WHERE prospect_id=$1::uuid ORDER BY created_at DESC LIMIT 20",[id])});
  }
  const evaluations=/^\/v2\/staff\/prospects\/([0-9a-f-]{36})\/evaluations$/.exec(path);
  if(evaluations&&method==='GET'){const id=validateId(evaluations[1]);await prospectForStaff(s,id);
    return ok({passes:await sql('SELECT id,app_id,status,expires_at,sent_at,redeemed_at,revoked_at,approved_at FROM showroom_evaluations WHERE prospect_id=$1::uuid ORDER BY approved_at DESC',[id])});
  }
  if(evaluations&&method==='POST'){
    requireManager(s);const id=validateId(evaluations[1]),p=await prospectForStaff(s,id);
    if(p.stage!=='walkthrough_complete'||!p.meeting_completed_at)throw fail('An actual completed walkthrough is required before issuing a pass',409);
    if(!mailConfigured())throw fail('Email delivery must be configured before sending passes',503);
    const b=await readJSON(req),hours=Number(b.hours);
    if(![24,72,168].includes(hours))throw fail('Choose 24, 72 or 168 hours',400);
    const existing=await sql("SELECT id FROM showroom_evaluations WHERE prospect_id=$1::uuid AND status IN ('pending','sent') LIMIT 1",[id]);
    if(existing.length)throw fail('A pending or issued pass already exists; review it and revoke before issuing another.',409);
    const ticket=generate(),expires=new Date(Date.now()+hours*3600000).toISOString();
    const rows=await sql("INSERT INTO showroom_evaluations(prospect_id,app_id,email,approved_by,ticket_hash,expires_at) VALUES ($1::uuid,$2,$3,$4::uuid,$5,$6::timestamptz) RETURNING id",[id,p.app_id,p.email,s.id,hash(ticket),expires]);
    const passId=rows[0].id,link=SITE+'evaluation.html?ticket='+encodeURIComponent(ticket);
    try{
      await sendEmail(p.email,p.app_id,link,hours);
      await sql("UPDATE showroom_evaluations SET status='sent',sent_at=now() WHERE id=$1::uuid AND status='pending'",[passId]);
      try{await audit(s,'evaluation_issued',passId,{prospect_id:id,app:p.app_id,hours});}catch(logError){console.error('pass audit unavailable');}
      return ok({sent:true,pass_id:passId,expires_at:expires});
    }catch(e){
      // Pending passes are unusable: redemption requires status='sent'.
      await audit(s,'evaluation_send_failed',passId,{prospect_id:id});
      throw e;
    }
  }
  const rev=/^\/v2\/staff\/evaluations\/([0-9a-f-]{36})\/revoke$/.exec(path);
  if(rev&&method==='POST'){
    requireManager(s);const id=validateId(rev[1]);
    const rows=await sql('SELECT p.id AS prospect_id,p.assigned_staff_id FROM showroom_evaluations e JOIN showroom_prospects p ON p.id=e.prospect_id WHERE e.id=$1::uuid',[id]);
    if(!rows.length)throw fail('Pass not found',404);
    if(s.role==='bdm'&&rows[0].assigned_staff_id!==s.id)throw fail('Not your prospect',403);
    await sql("UPDATE showroom_evaluations SET status='revoked',revoked_at=now(),access_hash=NULL WHERE id=$1::uuid",[id]);
    await audit(s,'evaluation_revoked',id);return ok({revoked:true});
  }
  return ok({error:'Not found'},404);
}
export default {
  async fetch(request){
    const origin=request.headers.get('origin');
    try{return await handle(request);}
    catch(e){
      if(e.status)return reply({error:e.message},e.status,origin);
      console.error('KELBRIC BDM API:',String(e?.message||'internal error').slice(0,160));
      return reply({error:'Service temporarily unavailable'},503,origin);
    }
  }
};