/* Bovitech Super App — v2.59.0:
   1. 🚗 Leave time on the calendar: at the top of each person's column (Day view) and beside their name on each day (Week view) —
      the first appointment's start minus the drive from homebase (no loading time). Red when it's before 8:30am.
   2. 📲 Office texts as a chat: each person's texts from the office number (0499 489 919) as one message thread, with the initials of whoever
      sent each one (e.g. AW), and a reply box underneath that sends from the office number.
   3. Search bars stay at the top while you scroll — on every list and in every pop-up with a search box.
   4. Price list "Charged per" is a drop-down (each, mL, L, dose, tablet, tube, device, head, hour, minute, km, kg, g, sample, test, visit),
      with "Other…" to type a new one — which is then added to the list for everyone. */
'use strict';

/* ---------- 1. 🚗 leave time ---------- */
const BA_EARLY = 8 * 60 + 30;
function baLeave(sid, date) { try { const d = bkDay(sid, date); const home = Travel.home(); if (!home) return null; const first = d.items.find((it) => it.kind === 'appt' && it.loc && !it.loc.home); if (!first) return null;
  const firstAny = d.items.find((it) => it.kind === 'appt'); if (firstAny && firstAny !== first && firstAny.loc && firstAny.loc.home && firstAny.s < first.s) return null; // starts the day at homebase
  const need = Travel.mins(home, first.loc); if (!(need > 0)) return null; const m = first.s - need; return { m, early: m < BA_EARLY, need, to: first.what }; } catch (e) { return null; } }
const baLeaveHtml = (L, sm) => (L ? `<span class="ba-leave${L.early ? ' early' : ''}${sm ? ' sm' : ''}" title="Leave homebase at ${bkTime(bkHHMM(L.m))} — ${L.need} min drive to ${h(L.to || 'the first appointment')}${L.early ? ' (before 8:30am)' : ''}">🚗 Leave ${bkTime(bkHHMM(L.m))}</span>` : '');
if (typeof bkDayHtml === 'function') bkDayHtml = (function (orig) { return function () { const html = orig.apply(this, arguments); try { const tp = document.createElement('template'); tp.innerHTML = html;
  tp.content.querySelectorAll('.bk-colh[data-colstaff]').forEach((c) => { const L = baLeave(c.dataset.colstaff, BK.date); if (!L) return; const o = c.querySelector('.bk-colord'); const x = document.createElement('div'); x.innerHTML = baLeaveHtml(L); (o || c.firstChild).after(x.firstChild); });
  const out = document.createElement('div'); out.appendChild(tp.content); return out.innerHTML; } catch (e) { console.warn('leave', e); return html; } }; })(bkDayHtml);
if (typeof bkWeekHtml === 'function') bkWeekHtml = (function (orig) { return function () { const html = orig.apply(this, arguments); try {
  const a = bkWeekStart(BK.date), days = [...Array(7)].map((_, i) => bkAdd(a, i)); const hid = Bk.hidden();
  const ppl = Bk.people().filter((s) => !hid.has(s.id) && (BK.showAll || days.some((d) => Bk.hours(s, d) || Bk.bookingsFor(d, s.id).length)));
  const tp = document.createElement('template'); tp.innerHTML = html; const rows = [...tp.content.querySelectorAll('table.bk-week > tbody > tr')];
  rows.forEach((tr, i) => { const s = ppl[i]; if (!s) return; const th = tr.querySelector(':scope > th'); if (!th || !th.textContent.includes(s.preferred_name || s.full_name)) return;
    [...tr.querySelectorAll(':scope > td')].forEach((td, di) => { const L = baLeave(s.id, days[di]); if (!L) return; const x = document.createElement('div'); x.className = 'ba-wleave'; x.innerHTML = `<b class="ba-wname">${h(s.preferred_name || s.full_name)}</b> ${baLeaveHtml(L, true)}`; td.prepend(x); }); });
  const out = document.createElement('div'); out.appendChild(tp.content); return out.innerHTML; } catch (e) { console.warn('leave week', e); return html; } }; })(bkWeekHtml);

/* ---------- 2. 📲 office texts as a chat ---------- */
function baIni(name) { if (!name) return ''; const L = [...((window.SBAuth && SBAuth.list) || []), ...(typeof Bk !== 'undefined' ? Bk.people() : [])]; const n = String(name).trim().toLowerCase();
  const s = L.find((x) => (x.preferred_name || '').toLowerCase() === n || (x.full_name || '').toLowerCase() === n || (x.full_name || '').toLowerCase().split(' ')[0] === n);
  if (s && s.initials) return String(s.initials).toUpperCase(); const full = (s && s.full_name) || name; return full.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 3).toUpperCase(); }
if (typeof smsBubble === 'function') smsBubble = (function (orig) { return function (x) { let html = orig.apply(this, arguments); try { if (x && x.kind !== 'reply') { const ini = baIni(x.by) || (x.kind === 'manual' ? '' : 'AUTO'); if (ini) html = html.replace('<div class="smsmeta">', `<div class="smsmeta"><span class="ba-ini" title="${h(x.by || 'Sent automatically')}">${h(ini)}</span> `); } } catch (e) { } return html; }; })(smsBubble);
function baReplyBox(phone, cid, bid) { if (!phone) return ''; const sig = typeof smsSigDefId === 'function' && typeof smsSigText === 'function' ? smsSigText(Bk.get(smsSigDefId())) : '';
  return `<div class="ba-reply"><label class="lbl" for="ba-r-${h(cid || bid || smsDigits(phone))}">Reply from the office (${SMS_OFFICE_NO}) to ${h(smsNice(phone))}</label><textarea class="ba-rbox" id="ba-r-${h(cid || bid || smsDigits(phone))}" rows="2" data-phone="${h(phone)}" data-cid="${h(cid || '')}" data-bid="${h(bid || '')}"></textarea>
    <div class="cr-row" style="gap:8px;flex-wrap:wrap;margin-top:4px">${sig ? `<label class="bk-radio"><input type="checkbox" class="ba-rsig" checked> End with "${h(sig)}"</label>` : ''}<span style="flex:1"></span><button type="button" class="btn small primary" data-act="ba-rsend">📲 Send</button></div></div>`; }
function baPhoneFor(kind, id, rows) { const last = (rows || []).slice().reverse().find((x) => x.phone); if (last) return last.phone; if (kind === 'contact') { const c = D.contacts.find((x) => x.id === id); return c && typeof bkMobile === 'function' ? bkMobile(c) || '' : ''; } return ''; }
if (typeof smsCard === 'function') smsCard = (function (orig) { return function (kind, id) { const html = orig.apply(this, arguments); try { if (kind !== 'contact') return html;
  const rows = smsFor(kind, id).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)); const ph = baPhoneFor(kind, id, rows); if (!rows.length && !ph) return html;
  const un = rows.filter(smsUnread).length;
  return `<div class="card smscard"><h3><span class="sp">${h(bt('smscard', '📲 Communications from office phone'))} <span class="hint">(${SMS_OFFICE_NO})</span>${un ? ` <span class="smscount">${un} unread</span>` : ''}</span>${rows.length ? `<button class="btn small" data-act="tx-goto" data-key="c:${h(id)}">Open full screen</button>` : ''}</h3>
    <div class="ba-chat">${rows.map((x) => smsBubble(x)).join('') || '<div class="hint">No texts yet.</div>'}</div>${baReplyBox(ph, id, '')}</div>`; } catch (e) { return html; } }; })(smsCard);
if (typeof smsTabHtml === 'function') smsTabHtml = (function (orig) { return function () { let html = orig.apply(this, arguments); try { if (!TX.open) return html; const [k, id] = [TX.open.slice(0, 1), TX.open.slice(2)]; const t = smsThreads().find((x) => x.key === TX.open);
  const ph = (t ? (t.rows.slice().reverse().find((x) => x.phone) || {}).phone : '') || (k === 'p' ? id : k === 'c' ? baPhoneFor('contact', id, []) : '');
  const tp = document.createElement('template'); tp.innerHTML = html; const cards = tp.content.querySelectorAll('.card'); const card = cards[cards.length - 1]; if (!card) return html;
  const box = document.createElement('div'); box.className = 'ba-chat'; [...card.children].filter((x) => x.tagName !== 'H3').forEach((x) => box.appendChild(x)); card.appendChild(box); card.insertAdjacentHTML('beforeend', baReplyBox(ph, k === 'c' ? id : '', k === 'b' ? id : ''));
  const out = document.createElement('div'); out.appendChild(tp.content); return out.innerHTML; } catch (e) { return html; } }; })(smsTabHtml);
document.addEventListener('click', async (e) => { const el = e.target.closest && e.target.closest('[data-act=ba-rsend]'); if (!el) return; e.preventDefault(); e.stopPropagation(); const wrap = el.closest('.ba-reply'); const ta = wrap && wrap.querySelector('.ba-rbox'); if (!ta) return;
  const msg = ta.value.trim(); if (!msg) { toast('Write the message'); ta.focus(); return; } const sg = wrap.querySelector('.ba-rsig'); const sig = sg && sg.checked ? smsSigText(Bk.get(smsSigDefId())) : ''; const body = msg + (sig ? '\n' + sig : '');
  if (!/^04\d{8}$/.test(smsDigits(ta.dataset.phone))) { toast('No Australian mobile number for this person'); return; }
  el.disabled = true; try { await rpc('sms_queue', { k: Dev.k(), phone: smsDigits(ta.dataset.phone), body, contact_id: ta.dataset.cid || null, business_id: ta.dataset.bid || null, booking_id: null }); ta.value = ''; toast(`📲 Sent — it goes from ${SMS_OFFICE_NO} in a moment`); if (window.SupaSync) { SupaSync.smsAt = 0; SupaSync.soon(); } }
  catch (x) { toast(x.offline ? 'No internet — the text wasn\'t sent. Try again when you have signal.' : x.message); } finally { el.disabled = false; } }, true);
function baChatScroll() { document.querySelectorAll('.ba-chat').forEach((c) => { if (!c.dataset.sc) { c.dataset.sc = 1; c.scrollTop = c.scrollHeight; } }); }

/* ---------- 3. search bars stay at the top ---------- */
function baSticky() { document.querySelectorAll('input[type=search]').forEach((q) => { if (q.closest('.toolbar') || q.closest('.cr-sec') || q.closest('.ezy-find')) return; let w = q.closest('.search') || q.parentElement; if (!w || w.classList.contains('ba-stick')) return;
  if (w.classList.contains('cr-row') && w.parentElement && w.parentElement.classList.contains('f')) w = w.parentElement; w.classList.add('ba-stick');
  const sh = w.closest('.sheet'); if (sh) { const hd = sh.querySelector(':scope > .sheet-h'); w.style.top = (hd ? hd.offsetHeight : 0) + 'px'; } }); }

/* ---------- 4. price list "Charged per" drop-down ---------- */
const BA_UNITS = ['each', 'mL', 'L', 'dose', 'tablet', 'tube', 'device', 'head', 'hour', 'minute', 'km', 'kg', 'g', 'sample', 'test', 'visit'];
const baUnits = () => { const extra = ((D.settings || {}).prodUnits || []).filter((u) => !BA_UNITS.some((x) => x.toLowerCase() === String(u).toLowerCase())); return [...BA_UNITS, ...extra]; };
const baUnitNorm = (u) => { const s = String(u || '').trim(); const m = baUnits().find((x) => x.toLowerCase() === s.toLowerCase()); return m || s; };
function baUnitSel() { const inp = document.getElementById('cp-unit'); if (!inp || inp.dataset.ba) return; inp.dataset.ba = 1; const cur = baUnitNorm(inp.value || 'each'); inp.value = cur; inp.type = 'hidden'; const L = baUnits(); const known = L.includes(cur);
  inp.insertAdjacentHTML('afterend', `<select id="cp-unit-sel" aria-label="Charged per">${L.map((u) => `<option value="${h(u)}" ${u === cur ? 'selected' : ''}>${h(u)}</option>`).join('')}${!known && cur ? `<option value="${h(cur)}" selected>${h(cur)}</option>` : ''}<option value="__other">Other…</option></select><input id="cp-unit-other" hidden aria-label="Type the unit" style="margin-top:6px">`);
  const lb = document.querySelector('label[for=cp-unit]'); if (lb) { lb.textContent = 'Charged per'; lb.setAttribute('for', 'cp-unit-sel'); } }
document.addEventListener('change', (e) => { if (e.target.id !== 'cp-unit-sel') return; const inp = document.getElementById('cp-unit'), o = document.getElementById('cp-unit-other'); if (!inp) return;
  if (e.target.value === '__other') { o.hidden = false; o.focus(); inp.value = o.value.trim(); } else { o.hidden = true; inp.value = e.target.value; } inp.dispatchEvent(new Event('input', { bubbles: true })); });
document.addEventListener('input', (e) => { if (e.target.id !== 'cp-unit-other') return; const inp = document.getElementById('cp-unit'); if (inp) { inp.value = e.target.value.trim(); inp.dispatchEvent(new Event('input', { bubbles: true })); } });
document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-act=sheet-save]'); if (!el) return; const inp = document.getElementById('cp-unit'); if (!inp || !inp.dataset.ba) return; const u = inp.value.trim(); if (!u) return;
  if (!baUnits().some((x) => x.toLowerCase() === u.toLowerCase())) { D.settings.prodUnits = [...((D.settings || {}).prodUnits || []), u]; touch(D.settings); save(); if (window.Sync) Sync.soon(); toast(`"${u}" added to the Charged per list`); } }, true);

/* run after anything is drawn */
let BA_T = null; const baRun = () => { clearTimeout(BA_T); BA_T = setTimeout(() => { try { baSticky(); baUnitSel(); baChatScroll(); } catch (e) { } }, 60); };
new MutationObserver(baRun).observe(document.documentElement, { childList: true, subtree: true });
(function () { const st = document.createElement('style'); st.textContent = '.ba-leave{display:inline-block;font-size:12px;font-weight:700;color:#1d5a37;background:#e7f5ea;border:1px solid #9cd3ae;border-radius:8px;padding:1px 6px;margin:2px 0}.ba-leave.early{color:#fff;background:var(--red,#c0392b);border-color:var(--red,#c0392b)}.ba-leave.sm{font-size:11px;padding:0 4px}.ba-wleave{margin-bottom:3px;font-size:11px}.ba-wname{font-weight:600}'
  + '.ba-stick{position:sticky;top:0;z-index:4;background:var(--bg);padding-top:6px;padding-bottom:6px}.card .ba-stick{background:var(--card,#fff)}'
  + '.ba-chat{max-height:420px;overflow-y:auto;padding:2px 4px}.ba-ini{display:inline-block;min-width:22px;text-align:center;font-weight:700;font-size:11px;background:#1d3d5c;color:#fff;border-radius:10px;padding:0 5px;margin-right:2px}.ba-reply{border-top:1px solid var(--line);margin-top:8px;padding-top:8px}.ba-reply textarea{width:100%}'
  + 'html[data-theme=dark] .ba-leave{background:#16301f;color:#cfeedd;border-color:#2c6a43}html[data-theme=dark] .ba-leave.early{color:#fff;background:#a8322a}'; document.head.appendChild(st); })();
/* Settings → Box colours and text */
if (typeof BOXES !== 'undefined') [
  { k: 'baleave', l: 'Calendar — 🚗 Leave time', sel: '.ba-leave:not(.early)', txt: '.ba-leave:not(.early)', sample: '<span class="ba-leave">🚗 Leave 8:45am</span>', d: { bg: '#e7f5ea', fg: '#1d5a37', bd: '#9cd3ae', bold: true } },
  { k: 'baleavee', l: 'Calendar — 🚗 Leave time before 8:30am', sel: '.ba-leave.early', txt: '.ba-leave.early', sample: '<span class="ba-leave early">🚗 Leave 7:45am</span>', d: { bg: '#c0392b', fg: '#ffffff', bd: '#c0392b', bold: true } },
  { k: 'baini', l: 'Texts — initials of who sent it', sel: '.ba-ini', txt: '.ba-ini', sample: '<span class="ba-ini">AW</span>', d: { bg: '#1d3d5c', fg: '#ffffff', bd: '#1d3d5c', bold: true } },
  { k: 'dssugg', l: 'Records — "Found in the notes" (medications to bill)', sel: '.ds-sugg', txt: '.ds-sugg', sample: '<div class="ds-sugg"><b>Found in the notes</b> — "Alamycin" 60 mL IM</div>', d: { bg: '#fff8e6', fg: '#141414', bd: '#f0d9a0', bold: false } },
  { k: 'dspick', l: 'Records — dose calculator drug', sel: '.ds-pick', txt: '.ds-pick', sample: '<div class="cr-item ds-pick"><b>Oxytetracycline — long acting</b> 60 mL IM</div>', d: { bg: '#ffffff', fg: '#141414', bd: '#2f7a55', bold: false } }
].forEach((b) => { if (!BOXES.some((x) => x.k === b.k)) BOXES.push(b); });
/* admin "Check:" jobs for 2.59 */
if (typeof SETUP !== 'undefined' && typeof U8_TRY !== 'undefined') [
  ['chk259-tpl', 'Check: change a template in the app', 'Open a record → Clinical Record tab → ✏️ Edit layout: each numbered heading has ✏️ Edit this heading and ➕ Add a pick list. Add a pick list with two options → Save. It shows straight away (and on every device). Settings → Clinical records → Clinical record templates also opens the editor.', 'u13:rec'],
  ['chk259-heads', 'Check: numbered headings, Travel and labour gone', 'A record\'s Clinical Record tab: headings are numbered and bold (1. History…). No template has a Travel heading or an Additional labour charge question. 🖨 Record PDF shows the numbered headings, ID and signalment in bold.', 'u13:rec'],
  ['chk259-dose', 'Check: dose calculator', 'On a record (Clinical Record tab) → Dose calculator: type 600 kg, add Oxytetracycline 300mg/mL — long acting → 60 mL IM. ✓ Yes, I used this → it\'s written in the crush side notes. Clinical records → 💉 Dose rates: link any "not linked to the price list" drugs.', 'u13:rec'],
  ['chk259-meds', 'Check: Medications as the record and the bill', 'Write "Metacam 40 15 mL SC" in Crush side notes → Medications shows Found in the notes → ✓ Bill it. Untick Bill the client on one — it drops off the invoice.', 'u13:rec'],
  ['chk259-leave', 'Check: 🚗 Leave time on the calendar', 'Scheduling → Day: under each person\'s name is 🚗 Leave (red before 8:30am). Week: each day shows the name and leave time.', 'u13:'],
  ['chk259-chat', 'Check: office texts as a chat', 'Open a person who has had office texts: one thread with initials (e.g. AW) and a reply box that sends from 0499 489 919.', 'u13:'],
  ['chk259-units', 'Check: search bars and Charged per', 'Scroll a long list — the search bar stays at the top. Price list → an item → Charged per is a drop-down; Other… adds a new unit to the list.', 'u13:'],
].forEach(([id, t, tryIt, go]) => { U8_TRY[id] = tryIt; U8_TO[id] = go; if (SETUP.some((x) => x.id === id)) return; SETUP.push({ id, t, steps: [tryIt, `<button type="button" class="btn small" data-act="u8-go" data-go="${go}">➡️ Take me there</button>`, 'If it does what you want, tick <b>✓ Done</b>. If not, tell Claude what\'s wrong.'] }); });
