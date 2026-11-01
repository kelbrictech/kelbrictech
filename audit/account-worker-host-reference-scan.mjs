/**
 * Account-wide public-repository scan for deprecated Cloudflare workers.dev subdomains.
 * Read-only: GitHub REST public repo trees/blobs and this current repository checkout.
 * Does not access secrets or private repositories beyond the one running this workflow.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const owner='kelbrictech';
const old='arjayb-fb.workers.dev';
const timeout=12000;
const token=process.env.GITHUB_TOKEN;
const root=path.resolve(fileURLToPath(new URL('../',import.meta.url)));
const headers={
 'Accept':'application/vnd.github+json',
 'X-GitHub-Api-Version':'2022-11-28',
 'User-Agent':'Kelbrictech-Cloudflare-Host-Sweep'
};
if(token)headers.Authorization='Bearer '+token;
async function api(uri) {
 const res=await fetch('https://api.github.com'+uri,{headers,signal:AbortSignal.timeout(timeout)});
 if(!res.ok)throw Error(uri+' HTTP '+res.status);
 return res.json();
}
const isText=p=>/\.(?:html?|mjs|cjs|jsx?|tsx?|jsonc?|ya?ml|md|txt|toml|css|scss|py|sh|ps1|sql|xml|gs|vue|svelte|conf|env|ini)$/i.test(p) ||
 /(?:^|\/)(?:Dockerfile|Procfile|_headers|_redirects|wrangler(?:\.\w+)?|\.env(?:\.\w+)?)$/i.test(p);
const excluded=p=>/^(?:node_modules|dist|build|coverage|\.git|vendor|out)\//.test(p)||
 /(?:^|\/)(?:package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/.test(p);
const report=[];
const failures=[];
const matches=[];
async function scanPublic(name,branch) {
 try {
  const result=await api('/repos/'+owner+'/'+encodeURIComponent(name)+'/git/trees/'+encodeURIComponent(branch)+'?recursive=1');
  if(result.truncated)failures.push({repo:name,error:'tree truncated'});
  const eligible=(result.tree||[]).filter(x=>x.type==='blob' && isText(x.path) && !excluded(x.path) && (x.size??0)<=1_000_000);
  let inspected=0,omitted=(result.tree||[]).filter(x=>x.type==='blob' && isText(x.path) && (excluded(x.path)||(x.size??0)>1_000_000)).length;
  for(let i=0;i<eligible.length;i+=8) {
   const chunk=eligible.slice(i,i+8);
   const settled=await Promise.allSettled(chunk.map(async f=>{
    const blob=await api('/repos/'+owner+'/'+encodeURIComponent(name)+'/git/blobs/'+f.sha);
    if(blob.encoding!=='base64')throw Error('unreadable blob encoding');
    const text=Buffer.from(blob.content.replace(/\s/g,''),'base64').toString('utf8');
    return {file:f.path,text};
   }));
   settled.forEach((s,j)=>{
    if(s.status!=='fulfilled') {failures.push({repo:name,file:chunk[j].path,error:String(s.reason).slice(0,160)});return;}
    inspected++;
    const lines=s.value.text.split('\n');
    lines.forEach((line,index)=>{
     if(line.toLowerCase().includes(old)){
      matches.push({repo:name,file:s.value.file,line:index+1,
        context:line.slice(0,240).replace(/(authorization|api[_-]?key|secret|password)\s*[:=]\s*\S+/gi,'$1=[redacted]')});
     }
    });
   });
  }
  report.push({repo:name,inspected,omitted,eligible:eligible.length});
 }catch(error){failures.push({repo:name,error:String(error).slice(0,200)});}
}
const listing=await api('/users/'+owner+'/repos?per_page=100&type=owner');
const publicRepos=listing.filter(r=>!r.private && !r.archived);
for(const r of publicRepos)await scanPublic(r.name,r.default_branch||'main');
// Local working private repo, but only scanned for filenames and old-host occurrences.
async function scanLocal(dir,relative=''){
 for(const entry of await fs.readdir(dir,{withFileTypes:true})){
  if(entry.name==='.git'||entry.name==='node_modules')continue;
  const p=path.join(dir,entry.name),name=path.posix.join(relative,entry.name);
  if(entry.isDirectory()){await scanLocal(p,name);continue;}
  if(name==='audit/account-worker-host-reference-scan.mjs')continue; // Audit rule intentionally contains the deprecated hostname.
  if(!entry.isFile()||!isText(name)||excluded(name))continue;
  try {
   const stat=await fs.stat(p);if(stat.size>1_000_000)continue;
   const lines=(await fs.readFile(p,'utf8')).split('\n');
   lines.forEach((line,index)=>{
    if(line.toLowerCase().includes(old)){
     matches.push({repo:'kelbrictech [private checkout]',file:name,line:index+1,context:line.slice(0,240)});
    }
   });
  }catch(e){failures.push({repo:'kelbrictech',file:name,error:String(e).slice(0,120)});}
 }
}
await scanLocal(root);
const result={scanned_public_repos:report.length,public_repo_files:report.reduce((a,b)=>a+b.inspected,0),
 private_checkout:'kelbrictech',matches,failures,
 omitted_public_text_files:report.reduce((a,b)=>a+b.omitted,0),
 limitation:'Other private repositories and Cloudflare dashboard variables not included'};
await fs.writeFile(path.join(root,'subdomain-grep-results.json'),JSON.stringify(result,null,2));
console.log('AUDIT_COUNTS',JSON.stringify({repos:result.scanned_public_repos,files:result.public_repo_files,matches:matches.length,failures:failures.length,omitted:result.omitted_public_text_files}));
for(const r of matches)console.log('OLD_HOST_REFERENCE',r.repo,r.file,'line',r.line,r.context);
for(const f of failures)console.log('SCAN_WARNING',JSON.stringify(f));
if(process.env.GITHUB_STEP_SUMMARY){
 const lines=[
  '# workers.dev migration sweep',
  'Scanned '+result.scanned_public_repos+' public repositories / '+result.public_repo_files+' eligible files and this private repository checkout.',
  '',
  '| Repository | File | Line |', '|---|---|---|',
  ...matches.map(m=>'| '+m.repo+' | '+m.file+' | '+m.line+' |'),
  '',
  'Skipped '+result.omitted_public_text_files+' oversized/generated files. '+failures.length+' read failures.',
  '',
  'Note: other private repositories, cloud settings and external services require separate review.'
 ];
 await fs.appendFile(process.env.GITHUB_STEP_SUMMARY,lines.join('\n')+'\n');
}
