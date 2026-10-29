import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const PRODUCTS=new Set(['stayvia','healthnote','fitinerary','praktista','creatoready']);
const EVENTS=new Set(['view','brief','inquiry']);
const TIMES=new Set(['urgent','soon','research']);
const ORIGINS=new Set(['https://kelbrictech.github.io']);
const TOKEN_BYTES=32;
const MAX_BODY=8192;
const DATE_DAYS=30;
const json=(value,status=200,extra={})=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...extra}});
const sha=value=>createHash('sha256').update(value).digest('hex');
const safeEqual=(value,secret)=>typeof value==='string'&&typeof secret==='string'&&value.length===secret.length&&value.length>0&&timingSafeEqual(Buffer.from(value),Buffer.from(secret));
const validText=(text,max=60)=>typeof text==='string'&&text.trim().length>0&&text.length<=max&&/^[\p{L}\p{N} _.,\-()&/'’]+$/u.test(text);
const validEmail=value=>typeof value==='string'&&value.length>=5&&value.length<=254&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value);
const dbUrl=()=>{if(!process.env.DATABASE_URL)throw new Error('DATABASE_URL unavailable');return process.env.DATABASE_URL;};
async function sql(query,params=[]){
  const cs=dbUrl(),host=new URL(cs).hostname;
  const resp=await fetch('https://'+host+'/sql',{method:'POST',headers:{
    'Neon-Connection-String':cs,'Neon-Raw-Text-Output':'true','Neon-Array-Mode':'false',
    'Content-Type':'application/json'
  },body:JSON.stringify({query,params:params.map(x=>x===null?null:String(x))}),signal:AbortSignal.timeout(12000)});
  if(!resp.ok)throw new Error('Database query rejected ('+resp.status+')');
  const result=await resp.json();
  if(!result||!Array.isArray(result.rows))throw new Error('Unexpected database response');
  return result.rows;
}
function cors(origin){
  if(!origin||!ORIGINS.has(origin))return {};
  return {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, PATCH, DELETE, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Max-Age':'300','Vary':'Origin'};
}
async function readBody(request){
  if(Number(request.headers.get('content-length')||0)>MAX_BODY)throw Object.assign(new Error('Request too large'),{status:413});
  const s=await request.text();
  if(s.length>MAX_BODY)throw Object.assign(new Error('Request too large'),{status:413});
  try {let x=JSON.parse(s);if(x===null||typeof x!=='object'||Array.isArray(x))throw Error();return x;}
  catch {throw Object.assign(new Error('Expected a JSON object'),{status:400});}
}
async function verifiedPass(request){
  const match=/^Bearer ([A-Za-z0-9_-]{40,128})$/.exec(request.headers.get('authorization')||'');
  if(!match)return null;
  const rows=await sql('SELECT id, expires_at FROM showroom_passes WHERE token_hash=$1 AND expires_at>now() LIMIT 1',[sha(match[1])]);
  return rows[0]||null;
}
function isAdmin(request){
  const v=(request.headers.get('authorization')||'').replace(/^Bearer /,'');
  const key=process.env.ADMIN_ACCESS_KEY;
  return key&&safeEqual(v,key);
}
function apiHandler(request,path,origin){
  const method=request.method.toUpperCase();
  const header=cors(origin);
  const response=(data,status=200)=>json(data,status,header);
  return (async()=>{
    if(method==='OPTIONS'){return new Response(null,{status:204,headers:header});}
    if(origin&&!ORIGINS.has(origin))return response({error:'Origin not permitted'},403);
    if(method==='GET'&&path==='/health'){
      await sql('SELECT 1 AS ready');
      return response({ok:true,service:'kelbric-showroom-api',database:'connected',mode:'server-issued-anonymous-passes'});
    }
    if(method==='POST'&&path==='/v1/passes'){
      const payload=await readBody(request);
      if(Object.keys(payload).length>4||payload.website)return response({error:'Invalid request'},400);
      const token=randomBytes(TOKEN_BYTES).toString('base64url');
      const rows=await sql('INSERT INTO showroom_passes(token_hash) VALUES ($1) RETURNING id,expires_at',[sha(token)]);
      return response({pass_token:token,pass_id:rows[0].id,expires_at:rows[0].expires_at,identity_verified:false},201);
    }
    if(path==='/v1/passes/me'&&method==='GET'){
      const pass=await verifiedPass(request);
      return pass?response({active:true,expires_at:pass.expires_at,identity_verified:false}):response({error:'Pass missing or expired'},401);
    }
    if(path==='/v1/passes/me'&&method==='DELETE'){
      const pass=await verifiedPass(request);
      if(!pass)return response({error:'Pass missing or expired'},401);
      await sql('DELETE FROM showroom_passes WHERE id=$1::uuid',[pass.id]);
      return response({deleted:true});
    }
    if(method==='POST'&&path==='/v1/events'){
      const pass=await verifiedPass(request);
      if(!pass)return response({error:'Valid Discovery Pass required'},401);
      const input=await readBody(request);
      if(!PRODUCTS.has(input.app_id)||!EVENTS.has(input.event_type))return response({error:'Invalid product or event'},400);
      const result=await sql("INSERT INTO showroom_events(pass_id,app_id,event_type) SELECT $1::uuid,$2,$3 WHERE (SELECT count(*) FROM showroom_events WHERE pass_id=$1::uuid AND created_at>now()-interval '1 day')<100 RETURNING id",[pass.id,input.app_id,input.event_type]);
      return result.length?response({recorded:true},201):response({error:'Daily event limit reached'},429);
    }
    if(method==='POST'&&path==='/v1/inquiries'){
      const pass=await verifiedPass(request);
      if(!pass)return response({error:'Valid Discovery Pass required'},401);
      const input=await readBody(request);
      if(input.website)return response({error:'Invalid request'},400);
      if(input.consent!==true||!PRODUCTS.has(input.app_id)||!validText(input.profile)||!validText(input.need)||!TIMES.has(input.timeline)||!validEmail(input.email)||typeof (input.message??'')!=='string'||(input.message??'').length>2000||typeof input.marketing_opt_in!=='boolean'){
        return response({error:'Please provide the required fields and consent'},400);
      }
      const result=await sql("INSERT INTO showroom_inquiries(pass_id,app_id,profile,need,timeline,email,message,consent_at,marketing_opt_in) SELECT $1::uuid,$2,$3,$4,$5,$6,$7,now(),$8::boolean WHERE (SELECT count(*) FROM showroom_inquiries WHERE pass_id=$1::uuid AND created_at>now()-interval '1 day')<3 RETURNING id,created_at",[pass.id,input.app_id,input.profile.trim(),input.need.trim(),input.timeline,input.email.trim().toLowerCase(),(input.message??'').trim(),input.marketing_opt_in]);
      if(!result.length)return response({error:'Inquiry limit reached for this pass'},429);
      return response({submitted:true,id:result[0].id,created_at:result[0].created_at,contact_verified:false},201);
    }
    if(path.startsWith('/v1/admin/')){
      if(!isAdmin(request))return response({error:'Administrator authorization required'},401);
      if(method==='GET'&&path==='/v1/admin/summary'){
        const [passes,inquiries,events,products]=await Promise.all([
          sql("SELECT count(*)::int AS total FROM showroom_passes WHERE expires_at>now()"),
          sql("SELECT count(*)::int AS total, count(*) FILTER (WHERE status='new')::int AS new_count FROM showroom_inquiries"),
          sql("SELECT count(*)::int AS total FROM showroom_events"),
          sql("SELECT app_id,count(*)::int AS count FROM showroom_inquiries GROUP BY app_id ORDER BY count DESC")
        ]);
        return response({passes:Number(passes[0].total),inquiries:Number(inquiries[0].total),new_inquiries:Number(inquiries[0].new_count),events:Number(events[0].total),product_inquiries:products});
      }
      if(method==='GET'&&path==='/v1/admin/inquiries'){
        const rows=await sql("SELECT id,app_id,profile,need,timeline,email,message,marketing_opt_in,created_at,status FROM showroom_inquiries ORDER BY created_at DESC LIMIT 100");
        return response({inquiries:rows});
      }
      const match=/^\/v1\/admin\/inquiries\/([0-9a-f-]{36})$/.exec(path);
      if(method==='PATCH'&&match){
        const input=await readBody(request);
        if(!['new','contacted','closed'].includes(input.status))return response({error:'Invalid status'},400);
        const rows=await sql("UPDATE showroom_inquiries SET status=$1 WHERE id=$2::uuid RETURNING id,status",[input.status,match[1]]);
        return rows.length?response({inquiry:rows[0]}):response({error:'Inquiry not found'},404);
      }
      return response({error:'Unknown admin endpoint'},404);
    }
    return response({error:'Not found'},404);
  })();
}
export default {
  async fetch(request){
    const u=new URL(request.url),origin=request.headers.get('origin');
    try {
      return await apiHandler(request,u.pathname.replace(/\/+$/,'')||'/',origin);
    }catch(e) {
      if(e?.status===400||e?.status===413)return json({error:e.message},e.status,cors(origin));
      console.error('Showroom API error:',e?.message||'unknown');
      return json({error:'Service temporarily unavailable'},503,cors(origin));
    }
  }
};