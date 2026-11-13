// Negosyo Tech PH application and document API.
// Required binding: DB (D1). Optional binding: BUCKET (private R2). Secret: RESEND_API_KEY.
// Configure a Worker route for https://www.kelbrictech.com/api/*.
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
async function notify(env, subject, html, attachments=[]) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) throw new Error("Email service is not configured: set RESEND_API_KEY and verified MAIL_FROM");
  const r = await fetch("https://api.resend.com/emails", {
    method:"POST", headers:{"Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json"},
    body:JSON.stringify({from:env.MAIL_FROM,to:["kelbrictech@gmail.com"],subject,html,attachments})
  });
  if (!r.ok) throw new Error("Email delivery failed: "+(await r.text()).slice(0,300));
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
    return json({ok:db?.ok===1,service:"negosyo-api",database:db?.ok===1?"connected":"unavailable",emailConfigured:!!(env.RESEND_API_KEY&&env.MAIL_FROM),r2Configured:!!env.BUCKET});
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
    let emailStatus="sent";
    try { await notify(env,"New Negosyo Tech PH sponsorship application — "+reference,"<h2>New sponsorship application</h2><p><b>Reference:</b> "+reference+"</p><p><b>Application ID:</b> "+appId+"</p><p><b>Status:</b> Received — pending review</p><p>After approving the application in D1, open: "+(env.SITE_URL||"https://www.kelbrictech.com")+"/negosyo-contract.html?application="+appId+"</p><table>"+rows+"</table>"); }
    catch(e) { emailStatus="failed"; console.error(e); }
    return json({ok:true,id:appId,reference,emailStatus},201);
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
    const totalBytes=files.reduce((sum,file)=>sum+file.size,0); if(totalBytes>18*1024*1024) return json({error:"The combined email attachment size must not exceed 18 MB. Please submit fewer or smaller files."},400);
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
      let binary=""; const view=new Uint8Array(bytes); for(let offset=0;offset<view.length;offset+=32768) binary+=String.fromCharCode(...view.subarray(offset,offset+32768));
      attachments.push({filename:clean(f.name,120),content:btoa(binary),content_type:f.type});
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
   return json({error:"Not found"},404);
  } catch(e) { console.error(e); return json({error:"The request could not be completed. Please contact Kelbric Technologies."},500); }
 }
};