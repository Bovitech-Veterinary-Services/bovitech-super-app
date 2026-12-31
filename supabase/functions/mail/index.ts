// Bovitech Super App — "mail" function: sends an email from the practice (purchase orders, statements, share-farm invoices, results, general and bulk emails), with attachments.
// Anyone signed in on a trusted device can use it (the database checks their sign-in and device).
// v2.64: sends through Microsoft 365 as the office mailbox (each email is also in its Sent Items).
// Secrets (Edge Functions → Secrets) — see the admin job "Connect the app to Microsoft 365":
//   MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET  (from the Microsoft app registration)
//   MS_MAILBOX = the office email address (the mailbox emails are sent from)
//   Optional: MAIL_REPLY_TO (default: the same mailbox)
// Until all four MS_ secrets are there it keeps using Resend (RESEND_API_KEY, MAIL_FROM). Once they are, Resend is never used.
// "Verify JWT" stays ON for this function.
const SB_URL = Deno.env.get("SUPABASE_URL") ?? "";
const env = (k: string) => (Deno.env.get(k) ?? "").trim();
const TENANT = env("MS_TENANT_ID"), CLIENT = env("MS_CLIENT_ID"), SECRET = env("MS_CLIENT_SECRET"), MAILBOX = env("MS_MAILBOX");
const USE_MS = !!(TENANT && CLIENT && SECRET && MAILBOX);
const RESEND = env("RESEND_API_KEY"), FROM = env("MAIL_FROM");
const REPLY = env("MAIL_REPLY_TO") || MAILBOX;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const okAddr = (a: unknown) => typeof a === "string" && /^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(a.trim());
type Att = { filename: string; content: string };
type Mail = { to: string[]; cc: string[]; subject: string; html: string; text: string; att: Att[]; unsub: boolean };

/* ---------- Microsoft 365 (Microsoft Graph) ---------- */
let tok: { t: string; exp: number } | null = null;
async function msToken() {
  if (tok && tok.exp > Date.now() + 60000) return tok.t;
  const r = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(TENANT)}/oauth2/v2.0/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENT, client_secret: SECRET, scope: "https://graph.microsoft.com/.default", grant_type: "client_credentials" }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("Microsoft 365 sign-in failed: " + String(j.error_description ?? r.status).split(/\r?\n/)[0].slice(0, 250));
  tok = { t: j.access_token, exp: Date.now() + Number(j.expires_in ?? 3000) * 1000 }; return tok.t;
}
async function graph(path: string, init: RequestInit = {}) { // waits and tries again when Microsoft says "slow down"
  for (let n = 0; ; n++) {
    const r = await fetch("https://graph.microsoft.com/v1.0" + path, { ...init, headers: { Authorization: "Bearer " + await msToken(), "Content-Type": "application/json" } });
    if (r.status !== 429 || n >= 3) return r;
    await r.body?.cancel(); await new Promise((f) => setTimeout(f, Math.min(20, Number(r.headers.get("retry-after")) || 5) * 1000));
  }
}
async function msFail(r: Response, what: string): Promise<never> {
  const j = await r.json().catch(() => ({})); const code = j?.error?.code ?? "", msg = String(j?.error?.message ?? "").slice(0, 200);
  throw new Error(`${what}: ${r.status} ${code} ${msg}`.trim());
}
const size = (a: Att) => Math.floor(a.content.length * 0.75);
const person = (address: string) => ({ emailAddress: { address: address.trim() } });
const fileAtt = (a: Att) => ({ "@odata.type": "#microsoft.graph.fileAttachment", name: a.filename, contentBytes: a.content });
async function sendMs(m: Mail) {
  const me = "/users/" + encodeURIComponent(MAILBOX);
  const message: Record<string, unknown> = { subject: m.subject, body: m.html ? { contentType: "HTML", content: m.html } : { contentType: "Text", content: m.text }, toRecipients: m.to.map(person), ccRecipients: m.cc.map(person), replyTo: [person(REPLY)] };
  // small emails go in one request (Microsoft allows 4 MB, and attachments grow by a third in transit)
  const body = JSON.stringify({ message: { ...message, attachments: m.att.map(fileAtt) }, saveToSentItems: true });
  if (new TextEncoder().encode(body).length < 3.8e6) { const r = await graph(me + "/sendMail", { method: "POST", body }); if (!r.ok) await msFail(r, "Microsoft 365 couldn't send it"); return; }
  // bigger ones: make a draft, add the files one at a time, then send it (needs the Mail.ReadWrite permission)
  const d = await graph(me + "/messages", { method: "POST", body: JSON.stringify(message) });
  if (d.status === 403) throw new Error("Attachments over about 2.5 MB in total need one more Microsoft permission — see Admin jobs → \"Lock the app to the office mailbox\". Send smaller files for now");
  if (!d.ok) await msFail(d, "Microsoft 365 couldn't start the email");
  const id = encodeURIComponent((await d.json()).id), msg = `${me}/messages/${id}`;
  try {
    for (const a of m.att) {
      if (size(a) < 2.8e6) { const r = await graph(msg + "/attachments", { method: "POST", body: JSON.stringify(fileAtt(a)) }); if (!r.ok) await msFail(r, "Couldn't attach " + a.filename); await r.body?.cancel(); continue; }
      const bin = Uint8Array.from(atob(a.content), (c) => c.charCodeAt(0));
      const s = await graph(msg + "/attachments/createUploadSession", { method: "POST", body: JSON.stringify({ AttachmentItem: { attachmentType: "file", name: a.filename, size: bin.length } }) });
      if (!s.ok) await msFail(s, "Couldn't attach " + a.filename);
      const url = (await s.json()).uploadUrl, step = 10 * 327680;
      for (let i = 0; i < bin.length; i += step) { const part = bin.subarray(i, i + step); // the upload address is already signed: no Authorization header
        const r = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/octet-stream", "Content-Range": `bytes ${i}-${i + part.length - 1}/${bin.length}` }, body: part });
        if (!r.ok) await msFail(r, "Couldn't upload " + a.filename); await r.body?.cancel(); }
    }
    const r = await graph(msg + "/send", { method: "POST" }); if (!r.ok) await msFail(r, "Microsoft 365 couldn't send it");
  } catch (e) { await graph(msg, { method: "DELETE" }).catch(() => {}); throw e; } // don't leave a half-made draft behind
}

/* ---------- Resend: only until Microsoft 365 is connected ---------- */
async function sendResend(m: Mail) {
  const headers = m.unsub && REPLY ? { "List-Unsubscribe": "<mailto:" + REPLY + "?subject=UNSUBSCRIBE>" } : undefined;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + RESEND, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: m.to, cc: m.cc.length ? m.cc : undefined, reply_to: REPLY || undefined, subject: m.subject, html: m.html || undefined, text: m.text || undefined, attachments: m.att.length ? m.att : undefined, headers }) });
  if (!r.ok) throw new Error("Email failed: " + r.status + " " + (await r.text()).slice(0, 300));
  return String((await r.json().catch(() => ({})))?.id ?? "");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    const { k, to, cc, subject, html, text, attachments, unsub } = await req.json();
    // who is asking: a signed-in staff member on a trusted device (the database refuses anyone else)
    const chk = await fetch(SB_URL + "/rest/v1/rpc/pull_records", { method: "POST", headers: { apikey: req.headers.get("apikey") ?? "", Authorization: req.headers.get("authorization") ?? "", "Content-Type": "application/json" }, body: JSON.stringify({ k, since: "2100-01-01T00:00:00Z", after_seq: 0, lim: 1 }) });
    if (!chk.ok) return json({ error: "Not signed in on a trusted device" }, 403);
    if (!USE_MS && !(RESEND && FROM)) return json({ error: "Email is not set up yet (Admin jobs → Connect the app to Microsoft 365)" }, 500);
    const toL = (Array.isArray(to) ? to : [to]).filter(okAddr).slice(0, 10); const ccL = (Array.isArray(cc) ? cc : cc ? [cc] : []).filter(okAddr).slice(0, 5);
    if (!toL.length) return json({ error: "No valid email address to send to" }, 400);
    const att: Att[] = (Array.isArray(attachments) ? attachments : []).filter((a) => a && typeof a.content === "string" && a.filename).slice(0, 10).map((a) => ({ filename: String(a.filename).slice(0, 150), content: a.content }));
    if (att.reduce((s, a) => s + size(a), 0) > 20 * 1048576) return json({ error: "Attachments are too big (20 MB at most)" }, 400);
    const m: Mail = { to: toL, cc: ccL, subject: String(subject ?? "").slice(0, 200), html: html ? String(html).slice(0, 200000) : "", text: text ? String(text).slice(0, 100000) : "", att, unsub: !!unsub };
    try { if (USE_MS) { await sendMs(m); return json({ ok: true, id: "", via: "microsoft" }); } return json({ ok: true, id: await sendResend(m), via: "resend" }); }
    catch (e) { return json({ error: String((e as Error).message ?? e) }, 502); }
  } catch (e) { return json({ error: String((e as Error).message ?? e) }, 500); }
});
