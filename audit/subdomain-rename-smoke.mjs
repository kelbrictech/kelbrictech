/**
 * Public, read-only Cloudflare account-subdomain migration sweep.
 * No cookies, secrets, access tokens, database operations, or mutation.
 */
const names = ['creatoready', 'kelbrictech', 'taytaygarments', 'caja'];
const subdomains = ['arjayb-fb', 'kelbrictech'];
const results = [];
for (const name of names) {
 for (const subdomain of subdomains) {
  const url = 'https://' + name + '.' + subdomain + '.workers.dev/';
  try {
   const response = await fetch(url, {
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
    headers: {'User-Agent': 'Kelbrictech-Subdomain-Migration-Audit/1.0'}
   });
   results.push({name,subdomain,url,status:response.status,
    redirect:response.headers.get('location'),
    server:response.headers.get('server'),
    protected:response.status===401||response.status===403
   });
  } catch (error) {
   results.push({name,subdomain,url,error:error?.message || String(error)});
  }
 }
}
console.log('PUBLIC_HOST_SWEEP=' + JSON.stringify(results, null, 2));
const missing=results.filter(r=>r.subdomain==='kelbrictech' && r.error);
if(missing.length) {
 console.error('New hostname(s) unreachable:',missing.map(r=>r.url));
 process.exitCode=1;
}
