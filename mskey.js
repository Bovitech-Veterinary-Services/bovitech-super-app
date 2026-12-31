/* Bovitech Super App — v2.64.2: 🔑 the Microsoft key reminder.
   The app sends email and saves backups with a key from Microsoft that expires (24 months at most). This keeps the expiry date, and says
   what the key is, why it matters and how to replace it:
   • Settings → Admin jobs shows the date and days left, all the time.
   • From 60 days before (all of these can be changed in Settings → General → OneDrive and backups), "Replace the app's Microsoft key" is the first admin job, with step-by-step instructions.
   • From 30 days before, admins get a pop-up once a day; from 7 days before, everyone does.
   • The "jobs" server function also emails the office 60, 30, 14, 7, 3, 2 and 1 days before, and on the day.
   ✓ Done on that job asks for the new key's expiry date, so the reminder sets itself up again for next time. */
'use strict';
const MSK_LIFE = 730; // days ("24 months" is 730 days at Microsoft)
const mskSet = (k, d) => (typeof odCfg === 'function' ? odCfg(k) : d); // Settings → General → OneDrive and backups
const mskFrom = () => mskSet('first', 60), mskPopAt = () => Math.min(mskSet('pop', 30), mskFrom()), mskAllAt = () => mskSet('all', 7);
const mskToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Australia/Perth' });
const mskAdd = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const mskExp = () => { const e = D && D.settings && D.settings.msKey && D.settings.msKey.exp; return /^\d{4}-\d\d-\d\d$/.test(e || '') ? e : ''; };
const mskLeft = () => (mskExp() ? Math.round((Date.parse(mskExp()) - Date.parse(mskToday())) / 864e5) : null);
const mskNice = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-AU', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
const mskAdmin = () => !!(window.SBAuth && SBAuth.isAdmin && SBAuth.isAdmin()) || !!(typeof S !== 'undefined' && S.admin);
const mskWhen = (n) => (n < 0 ? `expired ${-n} day${n === -1 ? '' : 's'} ago` : n === 0 ? 'expires today' : `expires in ${n} day${n === 1 ? '' : 's'}`);
const mskConnected = () => !!(((D || {}).dismissed || {})['setup:m365app']);
const MSK_WHAT = 'The app has its own key (a kind of password) to your Microsoft 365. It uses the key to <b>send every email as office@</b> (invoices, statements, results, security alerts) and to <b>save each night\'s backup in office@\'s OneDrive</b>. Microsoft makes these keys expire, so a new one has to be made about every 2 years.';
const MSK_WHY = '<b>If it isn\'t replaced in time:</b> the app\'s emails and OneDrive backups stop on that day. Nothing is lost: your data and the Supabase backups carry on, and email in Outlook isn\'t affected. Making a new key fixes it, even after it has expired.';
async function mskAsk() { const cur = mskExp(); const l = mskLeft(); const sug = !cur || l <= mskFrom() ? mskAdd(mskToday(), MSK_LIFE) : cur;
  const ok = await askBox('🔑 When does the Microsoft key expire?', `<p>The exact date is in the <b>Expires</b> column at entra.microsoft.com → App registrations → Bovitech Super App → Certificates &amp; secrets.</p>${sug !== cur ? '<p style="color:var(--red)">Filled in for you: 24 months from today. Change it if you made the key on another day or chose a shorter time.</p>' : ''}
    <div class="f"><label for="msk-d">Expires on</label><input id="msk-d" type="date" data-ask="d" value="${sug}"></div><div class="hint">Only the date is kept here. Never type the key itself into the app.</div>`, 'Save this date', false, 'Cancel');
  const v = ok === true ? String(ASK_FORM.d || '') : ''; if (!v) return false;
  if (!/^\d{4}-\d\d-\d\d$/.test(v) || v <= mskToday()) { toast('Choose the date the new key expires — it has to be after today', 'warn'); return false; }
  D.settings.msKey = { exp: v, by: typeof myInitials === 'function' ? myInitials() : '', at: Date.now() }; touch(D.settings); if (typeof JOBS_CACHE !== 'undefined') JOBS_CACHE = null; save(); if (window.Sync) Sync.soon(); renderAll();
  toast(`🔑 Saved — the app will start reminding you on ${mskNice(mskAdd(v, -mskFrom()))}`, 'info'); return true; }
/* ---------- the job ---------- */
if (typeof SETUP !== 'undefined' && !SETUP.some((x) => x.id === 'mskey')) {
  const cpy = (v) => `<button class="btn small greenbtn" data-act="setup-copytext" data-v="${h(v)}">📋 Copy</button>`;
  SETUP.unshift({ id: 'mskey', notGl: true, auto: () => { const l = mskLeft(); return l == null ? !mskConnected() : l > mskFrom(); },
    get t() { const l = mskLeft(); return l == null ? 'Save the date the app\'s Microsoft key expires' : l > mskFrom() ? 'The app\'s Microsoft key is up to date' : `🔑 Replace the app's Microsoft key — it ${mskWhen(l)}`; },
    get steps() { if (mskLeft() == null) return [MSK_WHAT, 'Tap <button class="btn small primary" data-act="msk-date">🔑 Save the expiry date</button>. The app then reminds you before it expires, with instructions.'];
      return [`<b>What this is:</b> ${MSK_WHAT}`, MSK_WHY,
        'On a computer, open <a href="https://entra.microsoft.com" target="_blank" rel="noopener">entra.microsoft.com</a> (Microsoft\'s page for logins and apps) and sign in as <b>office@</b>.',
        'On the left click <b>Entra ID</b> → <b>App registrations</b>. If the list is empty, click the <b>All applications</b> tab. Click <b>Bovitech Super App</b>.',
        '<b>Make the new key.</b> Click <b>Certificates &amp; secrets</b> → <b>+ New client secret</b>.<br>Description: <b>Super App</b> and this year.<br>Expires: the longest choice (24 months).<br>Click <b>Add</b>.',
        'Copy the new key\'s <b>Value</b> straight away (not the "Secret ID") — Microsoft only shows it once. Don\'t delete the old key yet.',
        `<b>Give it to the app.</b> Open <a href="${SETUP_SUPA}/functions/secrets" target="_blank" rel="noopener">Supabase → Edge Functions → Secrets</a> (Supabase is the app's database). Add a secret with the same name as before, <b>MS_CLIENT_SECRET</b> ${cpy('MS_CLIENT_SECRET')}, and paste the new key as its value → <b>Save</b>. It replaces the old one. Don't paste the key anywhere else, including to Claude.`,
        `<b>Test it.</b> Open <a href="${SETUP_SUPA}/sql/new" target="_blank" rel="noopener">Supabase → SQL Editor → New query</a>, paste this and click <b>Run</b>:<br><code style="display:inline-block;max-width:100%;overflow-wrap:anywhere">${h('select public.call_jobs(\'{"task":"test"}\'::jsonb);')}</code> ${cpy('select public.call_jobs(\'{"task":"test"}\'::jsonb);')}<br>An email should arrive at office@ within a minute or two, saying email and OneDrive are working.`,
        '<b>Only once the test email has arrived:</b> back in Certificates &amp; secrets, click the bin beside the <b>old</b> key (the one with the earlier Expires date).',
        'Tap <b>✓ Done</b> below and check the new expiry date. The app will remind you again next time.',
        'If it doesn\'t work, ask Claude: "the Super App\'s Microsoft key (MS_CLIENT_SECRET) needs replacing", with any error message. Never send the key.']; } });
  SETUP.push({ id: 'chk2642-key', notGl: true, t: 'Check: 🔑 Microsoft key reminder', steps: ['Settings → Admin jobs: the line at the top shows when the app\'s Microsoft key expires. Tap <b>What is this?</b> to read what it\'s for, or <b>✏️ Date</b> to change it.', '<button type="button" class="btn small" data-act="u8-go" data-go="adminjobs">➡️ Take me there</button>', 'If it does what you want, tick <b>✓ Done</b>. If not, tell Claude what\'s wrong.'] });
}
if (typeof U8_GO !== 'undefined') U8_GO.adminjobs = ['settings', 'adminjobs'];
/* ---------- the line at the top of Settings → Admin jobs ---------- */
if (typeof setupCard === 'function') { setupCard = (function (orig) { return function () { const html = orig.apply(this, arguments); if (!html) return html; const l = mskLeft(); const warn = l != null && l <= mskFrom();
  const line = `<div class="${warn ? 'cr-warn' : 'hint'}" id="mskline" style="margin:6px 0 10px">🔑 <b>The app's Microsoft key</b><br>${l == null ? 'No expiry date saved yet.' : `${mskNice(mskExp())} — ${mskWhen(l)}${warn ? '. Do the job below.' : ''}`}<div class="actions" style="margin-top:4px"><button class="btn small" data-act="msk-what">What is this?</button><button class="btn small" data-act="msk-date">✏️ Date</button></div></div>`;
  return html.replace('<h3>Admin jobs</h3>', '<h3>Admin jobs</h3>' + line); }; })(setupCard); window.setupCard = setupCard; }
/* ---------- buttons (✓ Done on the job asks for the new date instead of just hiding it) ---------- */
document.addEventListener('click', async (e) => { const el = e.target.closest && e.target.closest('[data-act=msk-date],[data-act=msk-what],[data-act=job-dismiss][data-key="setup:mskey"]'); if (!el) return; e.preventDefault(); e.stopImmediatePropagation();
  if (el.dataset.act === 'msk-what') { await askBox('🔑 The app\'s Microsoft key', `<p>${MSK_WHAT}</p><p>${MSK_WHY}</p><p><b>What you need to do:</b> nothing until the app reminds you, ${mskExp() ? `from ${mskNice(mskAdd(mskExp(), -mskFrom()))}` : 'before it expires'}. The steps show in Admin jobs then.</p>`, 'OK', false, 'Close'); return; }
  await mskAsk(); }, true);
/* ---------- the pop-up: once a day on each device ---------- */
async function mskPop() { try { if (!window.APP_READY || !window.SBAuth || !SBAuth.staff || (window.Lock && Lock.locked) || SHEET || CONFIRM || document.getElementById('askbox')) return;
  const l = mskLeft(); if (l == null || l > mskPopAt() || (l > mskAllAt() && !mskAdmin())) return; if (localStorage.getItem('bvp-mskpop') === mskToday()) return; localStorage.setItem('bvp-mskpop', mskToday());
  const adm = mskAdmin(); const go = await askBox(`🔑 The app's Microsoft key ${mskWhen(l)}`, `<p>${MSK_WHAT}</p><p>${MSK_WHY}</p>${adm ? '' : '<p><b>Please tell whoever looks after the office login.</b> The steps are in Settings → Admin jobs (admin logins only).</p>'}`, adm ? 'Show me how to replace it' : 'OK', false, adm ? 'Remind me tomorrow' : 'Close');
  if (go === true && adm) { S.setupOpen = 'mskey'; S.setOpen = S.setOpen || new Set(); S.setOpen.add('Admin jobs'); /* the section is folded otherwise */ S.tab = 'settings'; S.setSub = 'adminjobs'; S.setQ = ''; S.sel = null; renderAll(); window.scrollTo(0, 0); } } catch (e) { console.warn('key reminder', e); } }
setTimeout(mskPop, 15000); setInterval(mskPop, 5 * 60000);
window.mskAsk = mskAsk; window.mskPop = mskPop; window.mskLeft = mskLeft;
