// Bovitech Super App — "files" function (v2.65): saves files to, and reads them from, the office's business OneDrive.
//  • Only inside the app's own folder (Bovitech Super App). Nothing else in OneDrive can be reached, and never the Backups folder.
//  • Used for copies of attachments, lab results and certificates, and to show the old ezyVet files to everyone signed in to the app
//    (staff don't need OneDrive themselves).
//  • It can't delete anything.
// Anyone signed in on a trusted device can use it (the database checks their sign-in and device). "Verify JWT" stays ON.
// Secrets (already there from "Connect the app to Microsoft 365"): MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET, MS_MAILBOX. Optional: ONEDRIVE_FOLDER.
const env = (k: string) => (Deno.env.get(k) ?? "").trim();
const SB_URL = env("SUPABASE_URL");
const TENANT = env("MS_TENANT_ID"), CLIENT = env("MS_CLIENT_ID"), SECRET = env("MS_CLIENT_SECRET"), MAILBOX = env("MS_MAILBOX");
const ROOT = env("ONEDRIVE_FOLDER") || "Bovitech Super App";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });

let tok: { t: string; exp: number } | null = null;
async function token() {
  if (tok && tok.exp > Date.now() + 60000) return tok.t;
  const r = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(TENANT)}/oauth2/v2.0/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENT, client_secret: SECRET, scope: "https://graph.microsoft.com/.default", grant_type: "client_credentials" }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("Microsoft 365 sign-in failed: " + String(j.error_description ?? r.status).split(/\r?\n/)[0].slice(0, 250));
  tok = { t: j.access_token, exp: Date.now() + Number(j.expires_in ?? 3000) * 1000 }; return tok.t;
}
async function drive(path: string, tail: string, init: RequestInit = {}, type?: string) {
  const full = ROOT + "/" + path; const url = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(MAILBOX)}/drive/root:/${full.split("/").map(encodeURIComponent).join("/")}${tail}`;
  for (let n = 0; ; n++) {
    const r = await fetch(url, { ...init, headers: { Authorization: "Bearer " + await token(), ...(type ? { "Content-Type": type } : {}) } });
    if (r.status !== 429 || n >= 2) return r;
    await r.body?.cancel(); await new Promise((f) => setTimeout(f, Math.min(15, Number(r.headers.get("retry-after")) || 4) * 1000));
  }
}
// a safe path inside the app's folder: no "..", no odd characters, never the backups
function okPath(p: unknown): string | null {
  if (typeof p !== "string" || !p || p.length > 380) return null;
  const parts = p.split("/"); if (parts.length > 12) return null;
  for (const s of parts) if (!s || s === "." || s === ".." || s !== s.trim() || s.endsWith(".") || /[\\:*?"<>|\u0000-\u001f]/.test(s)) return null;
  return parts[0].toLowerCase() === "backups" ? null : p;
}
const fail = async (r: Response, what: string) => { const j = await r.json().catch(() => ({})); return json({ error: r.status === 404 ? "That file isn't in OneDrive" : `${what}: ${r.status} ${j?.error?.code ?? ""} ${String(j?.error?.message ?? "").slice(0, 200)}`.trim() }, r.status === 404 ? 404 : 502); };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    const b = await req.json();
    const chk = await fetch(SB_URL + "/rest/v1/rpc/pull_records", { method: "POST", headers: { apikey: req.headers.get("apikey") ?? "", Authorization: req.headers.get("authorization") ?? "", "Content-Type": "application/json" }, body: JSON.stringify({ k: b.k, since: "2100-01-01T00:00:00Z", after_seq: 0, lim: 1 }) });
    if (!chk.ok) return json({ error: "Not signed in on a trusted device" }, 403);
    if (!(TENANT && CLIENT && SECRET && MAILBOX)) return json({ error: "OneDrive isn't connected yet (Admin jobs → Connect the app to Microsoft 365)" }, 503);
    if (b.task === "have") { // which of these are already there
      const L: unknown[] = Array.isArray(b.paths) ? b.paths.slice(0, 40) : []; const have: boolean[] = [];
      for (let i = 0; i < L.length; i += 8) have.push(...await Promise.all(L.slice(i, i + 8).map(async (x) => { const p = okPath(x); if (!p) return false; const r = await drive(p, "?$select=id"); await r.body?.cancel(); if (!r.ok && r.status !== 404) throw new Error("OneDrive answered " + r.status); return r.ok; })));
      return json({ ok: true, have });
    }
    const p = okPath(b.path); if (!p) return json({ error: "That file name can't be used" }, 400);
    if (b.task === "put") {
      if (typeof b.b64 !== "string" || !b.b64 || b.b64.length > 28_000_000) return json({ error: "The file is empty or too big (20 MB at most)" }, 400);
      if (p.toLowerCase().startsWith("ezyvet files/")) return json({ error: "The old ezyVet files can't be changed from the app" }, 400);
      const bytes = Uint8Array.from(atob(b.b64), (c) => c.charCodeAt(0));
      const r = await drive(p, ":/content", { method: "PUT", body: bytes }, "application/octet-stream"); if (!r.ok) return await fail(r, "OneDrive couldn't save it"); // makes the folders if they aren't there
      await r.body?.cancel(); return json({ ok: true });
    }
    if (b.task === "get" || b.task === "thumb") {
      const r = await drive(p, b.task === "get" ? ":/content" : ":/thumbnails/0/medium/content"); if (!r.ok) return await fail(r, "OneDrive couldn't open it");
      return new Response(r.body, { headers: { ...CORS, "Content-Type": "application/octet-stream", "Cache-Control": "private, max-age=3600" } });
    }
    return json({ error: "Unknown task" }, 400);
  } catch (e) { return json({ error: String((e as Error).message ?? e) }, 502); }
});
