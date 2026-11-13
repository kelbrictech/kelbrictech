// Negosyo Tech PH application and document API.
// Required binding: DB (D1). Optional binding: BUCKET (private R2). Secret: GMAIL_APP_PASSWORD.
// Configure a Worker route for https://kelbric-negosyo-api.kelbrictech.workers.dev/api/*.
const MAX_FILE = 10 * 1024 * 1024;
const MAX_FILES = 5;
const ALLOWED = new Set(["application/pdf", "image/jpeg", "image/png"]);
const json = (data, status=200) => new Response(JSON.stringify(data), {
  status, headers: {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET,POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type"}
});
const clean = (v,n=2000) => String(v ?? "").trim().slice(0,n);
const emailOk = v => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
const id = () => crypto.randomUUID();
const ref = () => "NTPH-" + new Date().toISOString().slice(0,10).replace(/-/g,"") + "-" + crypto.randomUUID().replace(/-/g,"").slice(0,8).toUpperCase();
import { connect } from "cloudflare:sockets";

function b64(bytes) {
  let bin = "";
  for (let i=0;i<bytes.length;i+=0x8000) bin += String.fromCharCode(...bytes.subarray(i,i+0x8000));
  return btoa(bin);
}
function foldBase64(bytes) {
  const s=b64(bytes), lines=[];
  for(let i=0;i<s.length;i+=76) lines.push(s.slice(i,i+76));
  return lines.join("\r\n");
}
function safeHeader(s) { return String(s).replace(/[\r\n]/g," ").slice(0,180); }
async function gmailSend(env, subject, html, attachments=[], recipient="kelbrictech@gmail.com") {
  if (!emailOk(recipient)) throw new Error("Invalid email recipient");
  if (!env.GMAIL_APP_PASSWORD) throw new Error("Gmail app password is not configured");
  const socket=connect({hostname:"smtp.gmail.com",port:465},{secureTransport:"on"});
  const reader=socket.readable.getReader(), writer=socket.writable.getWriter();
  const decoder=new TextDecoder(), encoder=new TextEncoder();
  let pending="";
  async function response() {
    while(true) {
      const lineEnd=pending.indexOf("\r\n");
      if(lineEnd>=0) {
        const line=pending.slice(0,lineEnd); pending=pending.slice(lineEnd+2);
        const code=Number(line.slice(0,3));
        if(line.length>=4 && line[3]===" ") {
          if(code<200||code>=400) throw new Error("Gmail SMTP "+line);
          return {code,line};
        }
        continue;
      }
      const {value,done}=await reader.read();
      if(done) throw new Error("Gmail SMTP connection closed unexpectedly");
      pending+=decoder.decode(value,{stream:true});
    }
  }
  async function command(line, expected) {
    await writer.write(encoder.encode(line+"\r\n"));
    const r=await response();
    if(expected && r.code!==expected) throw new Error("Gmail SMTP expected "+expected+", received "+r.line);
    return r;
  }
  try {
    let r=await response();
    if(r.code!==220) throw new Error("Gmail SMTP greeting failed");
    await command("EHLO negosyo-api.kelbrictech.workers.dev",250);
    await command("AUTH LOGIN",334);
    await command(btoa("kelbrictech@gmail.com"),334);
    await command(btoa(env.GMAIL_APP_PASSWORD.replace(/\s/g,"")),235);
    await command("MAIL FROM:<kelbrictech@gmail.com>",250);
    await command("RCPT TO:<"+recipient+">",250);
    await command("DATA",354);
    const boundary="ntph_"+crypto.randomUUID().replace(/-/g,"");
    const headers=[
      "From: Kelbric Tech <kelbrictech@gmail.com>",
      "To: "+safeHeader(recipient),
      "Subject: "+safeHeader(subject),
      "MIME-Version: 1.0",
      "Content-Type: multipart/mixed; boundary=\""+boundary+"\""
    ].join("\r\n");
    let body=headers+"\r\n\r\n--"+boundary+"\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n"+html+"\r\n";
    for(const a of attachments) {
      const bytes=a.bytes instanceof Uint8Array?a.bytes:new Uint8Array(a.bytes);
      body+="--"+boundary+"\r\nContent-Type: "+a.type+"; name=\""+safeHeader(a.filename)+"\"\r\nContent-Disposition: attachment; filename=\""+safeHeader(a.filename)+"\"\r\nContent-Transfer-Encoding: base64\r\n\r\n"+foldBase64(bytes)+"\r\n";
    }
    body+="--"+boundary+"--\r\n";
    body=body.replace(/(^|\r\n)\./g,"$1..");
    await writer.write(encoder.encode(body+"\r\n.\r\n"));
    r=await response();
    if(r.code!==250) throw new Error("Gmail rejected message: "+r.line);
    await command("QUIT",221);
  } finally {
    try { await writer.close(); } catch {}
    try { reader.releaseLock(); writer.releaseLock(); socket.close(); } catch {}
  }
}
async function notify(env, subject, html, attachments=[], recipient="kelbrictech@gmail.com") {
  await gmailSend(env,subject,html,attachments,recipient);
}
async function allowRequest(env, request, action, limit) {
  const ip=request.headers.get("CF-Connecting-IP") || "unknown";
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ip));
  const ipHash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
  const windowStart=Math.floor(Math.floor(Date.now()/1000)/3600)*3600;
  const row=await env.DB.prepare("INSERT INTO negosyo_rate_limits (ip_hash, action, window_start, request_count) VALUES (?, ?, ?, 1) ON CONFLICT(ip_hash, action) DO UPDATE SET request_count=CASE WHEN negosyo_rate_limits.window_start < excluded.window_start THEN 1 ELSE negosyo_rate_limits.request_count+1 END, window_start=excluded.window_start RETURNING request_count")
    .bind(ipHash,action,windowStart).first();
  return !!row && row.request_count<=limit;
}
const escapeHtml = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export default {
 async fetch(request, env) {
  const url = new URL(request.url), path = url.pathname;
  if (request.method==="OPTIONS") return new Response(null,{status:204,headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET,POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type","Vary":"Origin"}});
  try {
   if (path==="/api/health" && request.method==="GET") {
    const db=await env.DB.prepare("SELECT 1 AS ok").first();
    return json({ok:db?.ok===1,service:"negosyo-api",database:db?.ok===1?"connected":"unavailable",emailConfigured:!!env.GMAIL_APP_PASSWORD,r2Configured:!!env.BUCKET});
   }
   if (path==="/api/applications" && request.method==="POST") {
    if (Number(request.headers.get("Content-Length")||0)>65536) return json({error:"Application payload is too large."},413);
    if (!await allowRequest(env,request,"application",10)) return json({error:"Too many application attempts. Please try again later."},429);
    const d=await request.json();
    const required=["businessName","ownerName","email","phone","businessAddress","businessType","products","yearsOperating","salesChannels","operations","painPoints","goals","registrationStatus","authorizedRepresentative","signatoryName"];
    for (const k of required) if (!clean(d[k],4000)) return json({error:"Please complete all required application details."},400);
    if (!emailOk(clean(d.email,160))) return json({error:"Enter a valid contact email."},400);
    if (d.consent!==true) return json({error:"Privacy consent is required."},400);
    if (clean(d.signatoryName,160).toLowerCase()!==clean(d.ownerName,160).toLowerCase() && !clean(d.signingAuthority,1200)) return json({error:"Provide the signatory authority details when the signatory is not the owner."},400);
    const appId=id(), reference=ref(), now=new Date().toISOString();
    const record={...d};
    await env.DB.prepare("INSERT INTO negosyo_applications (id, reference, business_name, owner_name, email, phone, payload_json, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'received', ?)")
      .bind(appId,reference,clean(d.businessName,160),clean(d.ownerName,160),clean(d.email,160),clean(d.phone,60),JSON.stringify(record),now).run();
    const rows=Object.entries(record).filter(([k])=>k!=="consent").map(([k,v])=>"<tr><th style='text-align:left;padding:6px;border-bottom:1px solid #ddd'>"+escapeHtml(k)+"</th><td style='padding:6px;border-bottom:1px solid #ddd'>"+escapeHtml(Array.isArray(v)?v.join(", "):v)+"</td></tr>").join("");
    let internalEmailStatus="sent", applicantEmailStatus="sent";
    try { await notify(env,"New Negosyo Tech PH expression of interest — "+reference,"<h2>New expression of interest</h2><p><b>Reference:</b> "+reference+"</p><p><b>Application ID:</b> "+appId+"</p><p><b>Status:</b> Received — pending review</p><p>Review in D1, then open: "+(env.SITE_URL||"https://kelbric-negosyo-api.kelbrictech.workers.dev")+"/negosyo-contract.html?application="+appId+"</p><table>"+rows+"</table>"); } catch(e) { internalEmailStatus="failed"; console.error("Internal application notification failed",e); }
    try { await notify(env,"We received your Negosyo Tech PH application — "+reference,"<div style='font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#222;line-height:1.6'><h2>Expression of interest received</h2><p>Hello "+escapeHtml(clean(d.signatoryName,160))+",</p><p>Thank you for expressing interest in the Negosyo Tech PH sponsorship program. We have successfully received your submission.</p><p>Your application reference is:</p><p style='font-size:22px;font-weight:bold;letter-spacing:1px'>"+escapeHtml(reference)+"</p><p><b>Business:</b> "+escapeHtml(clean(d.businessName,160))+"</p><p><b>Status:</b> Received — pending review</p><p>Kelbric will review your expression of interest and contact you at this email address. If selected, we will discuss onboarding, business requirements, project scope and the separate sponsorship agreement.</p><p>Keep this email for your records. If you lose the reference, you can request it again from the application page using this same email address.</p><p>Regards,<br>Kelbric Technologies<br>kelbrictech@gmail.com</p></div>",[],clean(d.email,160)); } catch(e) { applicantEmailStatus="failed"; console.error("Applicant acknowledgment failed",e); }
    return json({ok:true,id:appId,reference,emailStatus:applicantEmailStatus,internalEmailStatus,applicantEmailStatus},201);
   }
   if (path==="/api/recover-reference" && request.method==="POST") {
    if (!await allowRequest(env,request,"recovery",5)) return json({error:"Too many requests. Please try again in an hour."},429);
    const d=await request.json(), email=clean(d.email,160).toLowerCase();
    if (!emailOk(email)) return json({error:"Enter a valid email address."},400);
    const rows=await env.DB.prepare("SELECT reference,business_name,status,created_at FROM negosyo_applications WHERE lower(email)=? ORDER BY created_at DESC LIMIT 5").bind(email).all();
    if (rows.results?.length) {
      const items=rows.results.map(r=>"<li><b>"+escapeHtml(r.reference)+"</b> — "+escapeHtml(r.business_name)+" ("+escapeHtml(r.status)+") · "+escapeHtml(r.created_at.slice(0,10))+"</li>").join("");
      await notify(env,"Your Negosyo Tech PH application reference(s)","<div style='font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#222;line-height:1.6'><h2>Application reference reminder</h2><p>Here are the latest application references associated with this email address:</p><ul>"+items+"</ul><p>Keep this email for your records. If you did not request this reminder, you can ignore it.</p><p>Kelbric Technologies</p></div>",[],email);
    }
    return json({ok:true,message:"If an application matches that email address, its reference details have been sent to that address."});
   }
   const appMatch=path.match(/^\/api\/applications\/([0-9a-f-]{36})$/i);
   if (appMatch && request.method==="GET") {
    const row=await env.DB.prepare("SELECT id, reference, payload_json, status, created_at FROM negosyo_applications WHERE id=?").bind(appMatch[1]).first();
    if (!row) return json({error:"Application not found."},404);
    return json({id:row.id,reference:row.reference,status:row.status,approved:row.status==="approved",application:JSON.parse(row.payload_json)});
   }
   if (path==="/api/upload" && request.method==="POST") {
    if (!await allowRequest(env,request,"upload",8)) return json({error:"Too many upload attempts. Please try again later."},429);
    const fd=await request.formData(), appId=clean(fd.get("applicationId"),50);
    const row=await env.DB.prepare("SELECT id,reference,business_name,email,status FROM negosyo_applications WHERE id=?").bind(appId).first();
    if (!row) return json({error:"Application reference not found."},404);
    if (row.status!=="approved") return json({error:"Signed documents can be submitted only after the application has been approved."},403);
    const files=fd.getAll("files").filter(x=>typeof x!=="string");
    if (!files.length || files.length>MAX_FILES) return json({error:"Upload 1 to 5 files."},400);
    const totalBytes=files.reduce((sum,file)=>sum+file.size,0); if(totalBytes>16*1024*1024) return json({error:"The combined email attachment size must not exceed 16 MB. Please submit fewer or smaller files."},400);
    const batch=id(), stored=[], attachments=[];
    for (let i=0;i<files.length;i++) {
      const f=files[i];
      if (!ALLOWED.has(f.type) || !f.size || f.size>MAX_FILE) return json({error:"Only PDF, JPG or PNG files up to 10 MB each are accepted."},400);
      const bytes=await f.arrayBuffer(), sig=new Uint8Array(bytes.slice(0,8));
      const valid=(f.type==="application/pdf"&&sig[0]===37&&sig[1]===80&&sig[2]===68&&sig[3]===70)||(f.type==="image/png"&&sig[0]===137&&sig[1]===80&&sig[2]===78&&sig[3]===71)||(f.type==="image/jpeg"&&sig[0]===255&&sig[1]===216&&sig[2]===255);
      if (!valid) return json({error:"File content does not match its declared type."},400);
      const ext=f.type==="application/pdf"?"pdf":f.type==="image/png"?"png":"jpg";
      const key=env.BUCKET ? "negosyo/"+row.reference+"/"+batch+"/"+(i+1)+"."+ext : null;
      if (key) await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:f.type},customMetadata:{applicationId:appId,reference:row.reference,originalName:clean(f.name,120)}});
      attachments.push({filename:clean(f.name,120),type:f.type,bytes:new Uint8Array(bytes)});
      stored.push({key,name:clean(f.name,120),size:f.size,type:f.type});
    }
    await env.DB.prepare("INSERT INTO negosyo_uploads (id, application_id, object_keys_json, created_at) VALUES (?, ?, ?, ?)")
      .bind(batch,appId,JSON.stringify(stored),new Date().toISOString()).run();
    let emailStatus="sent";
    try {
      await notify(env,"Signed documents received — "+row.reference,
       "<h2>Signed documents received</h2><p><b>Business:</b> "+escapeHtml(row.business_name)+"</p><p><b>Applicant email:</b> "+escapeHtml(row.email)+"</p><p><b>Reference:</b> "+escapeHtml(row.reference)+"</p><p><b>Upload batch:</b> "+batch+"</p><p>"+(env.BUCKET?"Files are stored in the private R2 bucket.":"R2 storage is not configured; files are attached directly to this email.")+"</p><ul>"+stored.map(x=>"<li>"+escapeHtml(x.name)+(x.key?" — "+escapeHtml(x.key):"")+"</li>").join("")+"</ul>",attachments);
    } catch(e) { emailStatus="failed"; console.error(e); }
    if (emailStatus!=="sent" && !env.BUCKET) return json({error:"Email delivery failed and R2 storage is not configured, so the documents were not retained. Please retry later or email kelbrictech@gmail.com."},503);
    return json({ok:true,submissionId:batch,files:stored.length,emailStatus,storageStatus:env.BUCKET?"stored_in_r2":"email_only"},201);
   }
   // Serve the public program pages from the repository without exposing arbitrary files.
   if (path === "/" || path === "/index.html") return Response.redirect(new URL("/negosyo-tech-ph.html", url).toString(), 302);
   const publicFiles = new Set([
    "/negosyo-tech-ph.html","/negosyo-apply.html","/negosyo-agreement.html",
    "/negosyo-contract.html","/negosyo-submit.html","/negosyo-baseline.html",
    "/negosyo.css","/styles.css","/live-polish.css","/header.js"
   ]);
   if (request.method === "GET" && publicFiles.has(path)) {
    const upstream = await fetch("https://raw.githubusercontent.com/kelbrictech/kelbrictech/main" + path);
    if (!upstream.ok) return new Response("Page asset not found", {status:404});
    const types = {
     ".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",
     ".js":"text/javascript; charset=utf-8"
    };
    const ext = path.slice(path.lastIndexOf("."));
    const headers = new Headers(upstream.headers);
    headers.set("Content-Type", types[ext] || "application/octet-stream");
    headers.set("Cache-Control","public, max-age=300, s-maxage=300");
    headers.set("X-Content-Type-Options","nosniff");
    return new Response(upstream.body,{status:200,headers});
   }
   return json({error:"Not found"},404);
  } catch(e) { console.error(e); return json({error:"The request could not be completed. Please contact Kelbric Technologies."},500); }
 }
};