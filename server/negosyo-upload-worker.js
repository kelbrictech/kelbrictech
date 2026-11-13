// Cloudflare Worker: receives signed documents and stores them in R2.
// wrangler.jsonc: { "name":"kelbric-uploads","main":"upload-worker.js","compatibility_date":"2026-11-01",
//   "r2_buckets":[{"binding":"BUCKET","bucket_name":"kelbric-signed-docs"}],
//   "vars":{"ALLOWED_ORIGIN":"https://www.kelbrictech.com"} }
// Add Cloudflare rate limiting or Turnstile in front of this route for abuse protection.
const MAX = 10 * 1024 * 1024, MAXFILES = 5;
const MAGIC = { pdf: [0x25, 0x50, 0x44, 0x46], png: [0x89, 0x50, 0x4e, 0x47], jpg: [0xff, 0xd8, 0xff] };
const kind = b => Object.entries(MAGIC).find(([, m]) => m.every((x, i) => b[i] === x))?.[0];
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
export default {
  async fetch(req, env) {
    const cors = { "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" };
    const out = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method !== "POST" || new URL(req.url).pathname !== "/upload") return out({ error: "Not found" }, 404);
    if (req.headers.get("Origin") !== env.ALLOWED_ORIGIN) return out({ error: "Forbidden" }, 403);
    let fd; try { fd = await req.formData(); } catch { return out({ error: "Bad request" }, 400); }
    if (fd.get("hp")) return out({ id: "ok" });
    const business = String(fd.get("business") || "").slice(0, 120), email = String(fd.get("email") || "").slice(0, 160), ref = String(fd.get("reference") || "").trim();
    if (!business || !/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(email) || !/^NTPH-\\d{8}-[A-Z0-9]{4}$/.test(ref)) return out({ error: "Check business name, email and reference ID." }, 400);
    const files = fd.getAll("files").filter(f => typeof f !== "string");
    if (!files.length || files.length > MAXFILES) return out({ error: "Upload 1 to 5 files." }, 400);
    let hashes = []; try { hashes = JSON.parse(String(fd.get("hashes") || "[]")); } catch {}
    const id = crypto.randomUUID(), at = new Date().toISOString();
    for (let i = 0; i < files.length; i++) {
      const f = files[i]; if (f.size > MAX || f.size === 0) return out({ error: "File size must be under 10 MB." }, 400);
      const buf = await f.arrayBuffer(), k = kind(new Uint8Array(buf.slice(0, 8)));
      if (!k) return out({ error: "Only genuine PDF, JPG or PNG files are accepted." }, 400);
      const sha = hex(await crypto.subtle.digest("SHA-256", buf));
      await env.BUCKET.put(`signed/${ref}/${id}/${i + 1}.${k}`, buf, {
        httpMetadata: { contentType: k === "pdf" ? "application/pdf" : k === "png" ? "image/png" : "image/jpeg" },
        customMetadata: { business, email, ref, uploadedAt: at, sha256: sha, clientSha256: String(hashes[i] || ""), original: f.name.slice(0, 120) }
      });
    }
    return out({ id });
  }
};