/* Bovitech Super App — v2.58: anyone can finalise a record, after a ✔ Final check.
   The final check goes through the record one section at a time (it opens that section's tab and scrolls to it). Anything missing
   is marked in red. Each section is ticked off as ✓ Confirmed correct or — when nothing is needed (e.g. no certificate was issued) —
   Not required, and the next section opens by itself. Which sections are in the check: ✏️ edit mode on a record (a tick box on each
   section) or the ⚙ button in the check. Changing the record after a section's been ticked un-ticks it. */
'use strict';
const FC_DEFAULT = ['patients', 'travel', 'procs', 'items', 'labs', 'notes', 'certs', 'inv'];
const fcSecs = () => (Array.isArray(D.settings.fcheck) ? D.settings.fcheck : FC_DEFAULT);
const fcSig = (r) => { try { const x = { ...r }; ['fcheck', 'log', '_u', '_rev', '_dirty', '_dev', 'status', 'finBy', 'finAt'].forEach((k) => delete x[k]); return JSON.stringify(x).length + ':' + crHashStr(JSON.stringify(x)); } catch (e) { return ''; } };
function crHashStr(s) { let h0 = 5381; for (let i = 0; i < s.length; i++) h0 = ((h0 << 5) + h0 + s.charCodeAt(i)) | 0; return (h0 >>> 0).toString(36); }
crCanFinalise = function () { return !!crMe(); }; // anyone signed in can finalise (the final check makes sure nothing's missed)
const FC = { on: false, rid: null, i: 0, list: [] };
function fcLabel(sec) { const el = document.querySelector(`#list .cr-edit .cr-sec[data-sec="${sec}"]`); const t0 = el && (el.querySelector('h3') || el.querySelector('summary') || el.querySelector('b')); if (!t0) return sec; const t = t0.cloneNode(true); t.querySelectorAll('button,.hint,.pill,input,label,.u15-n').forEach((x) => x.remove()); return t.textContent.replace(/\s+/g, ' ').replace(/[▾▸✓]/g, '').trim() || sec; }
function fcMissing(r, sec) { // what looks missing in a section — shown in red
  const m = []; const w = (() => { try { return crWarnings(r) || []; } catch (e) { return []; } })(); const W = (re) => w.filter((x) => re.test(x)).forEach((x) => m.push(x));
  const noAppt = typeof recNoAppt === 'function' && recNoAppt(r);
  if (sec === 'visit') { if (!r.bid) m.push('No client chosen'); if (!noAppt && (!r.start || !r.end)) m.push('Start or end of appointment missing'); }
  if (sec === 'patients') { if (!(r.patients || []).length) m.push('No patient on the record'); }
  if (sec === 'travel') { if (!(r.stops || []).length) m.push('No farm added'); W(/route|return km|farm/i); }
  if (sec === 'procs') { if (!(r.procs || []).length) m.push('No procedures'); if (typeof u8Owner === 'function' && !u8Owner(r)) m.push('No case owner'); W(/which vet did|procedure/i); }
  if (sec === 'items') { if (!(r.items || []).length) m.push('No medications, consumables or merchandise'); W(/single dose or full|S4 \/ S8|medication/i); }
  if (sec === 'labs') { if (!(r.labs || []).length) m.push('No lab tests'); }
  if (sec === 'notes') { if (!String(r.notes || '').replace(/<[^>]*>/g, '').trim()) m.push('No notes written'); }
  if (sec === 'certs') { if (!(r.docs || []).length && !(r.certs || []).length) m.push('No certificate or report made'); }
  if (sec === 'att') { if (typeof attList === 'function' && !attList(r.id).length) m.push('Nothing attached'); }
  if (sec === 'inv') { const inv = crInvFor(r); if (!inv || !(inv.lines || []).length) m.push('The invoice has no lines'); W(/purchase order|PO number|price/i); }
  if (sec === 'ah') { if (!noAppt && !r.start) m.push('No appointment times to work out the after-hours fee'); }
  if (sec === 'fus') { const n = (typeof Bk !== 'undefined' ? Bk.list('followups') : []).filter((f) => !f.gone && f.rec === r.id).length; if (!n) m.push('No follow-up booked'); }
  return [...new Set(m)];
}
function fcState(r) { const c = r.fcheck || {}; if (c.sig && c.sig !== fcSig(r)) return {}; return c.secs || {}; }
function fcPresent(r) { const on = new Set(fcSecs()); const tabs = ((typeof U15_DEF !== 'undefined' && U15_DEF.rec && U15_DEF.rec.tabs) || []).map((t) => t[0]); const els = [...document.querySelectorAll('#list .cr-edit .cr-sec[data-sec]')].filter((el, i, a) => on.has(el.dataset.sec) && a.findIndex((x) => x.dataset.sec === el.dataset.sec) === i);
  const ord = (el) => { const k = tabs.indexOf(el.dataset.u15t); return k < 0 ? 99 : k; }; return els.map((el, i) => [el, i]).sort((a, b) => ord(a[0]) - ord(b[0]) || a[1] - b[1]).map(([el]) => el.dataset.sec); }
function fcDone(r) { const st = fcState(r); const L = fcPresent(r); return L.length && L.every((s) => st[s]); }
function fcStart(r, at) { FC.on = true; FC.rid = r.id; FC.list = fcPresent(r); if (!FC.list.length) { toast('No sections are set for the final check — tap ⚙ to choose them'); fcChoose(); FC.on = false; return; } const st = fcState(r); FC.i = at != null ? at : Math.max(0, FC.list.findIndex((s) => !st[s])); fcShow(); }
function fcStop() { FC.on = false; const b = document.getElementById('fcbar'); if (b) b.remove(); document.querySelectorAll('.fc-hl').forEach((x) => x.classList.remove('fc-hl')); }
function fcShow() { const r = crGet('crrec', FC.rid); if (!FC.on || !r || CR.page !== 'edit' || CR.id !== FC.rid) { fcStop(); return; } document.querySelectorAll('.fc-hl').forEach((x) => x.classList.remove('fc-hl'));
  const st = fcState(r); const n = FC.list.length; let bar = document.getElementById('fcbar'); if (!bar) { bar = document.createElement('div'); bar.id = 'fcbar'; bar.setAttribute('role', 'dialog'); bar.setAttribute('aria-label', 'Final check'); document.body.appendChild(bar); }
  if (FC.i >= n) { const all = FC.list.every((s) => st[s]); bar.innerHTML = `<div class="fc-in"><div class="fc-top"><b>✔ Final check</b><span class="fc-steps">${FC.list.map((s, i) => `<button class="fc-dot ${st[s] ? 'ok' : ''}" data-act="fc-go" data-i="${i}" title="${h(fcLabel(s))}">${st[s] === 'na' ? '–' : st[s] ? '✓' : i + 1}</button>`).join('')}</span><span style="flex:1"></span><button class="btn small" data-act="fc-choose">⚙ Sections</button><button class="btn small" data-act="fc-stop">Close</button></div>
    ${all ? `<div class="fc-ok">Everything's been checked.</div><div class="actions"><button class="btn primary" data-act="fc-final">✓ Finalise record</button></div>` : `<div class="fc-miss">Some sections haven't been checked yet — tap a number above.</div>`}</div>`; return; }
  const sec = FC.list[FC.i]; const el = document.querySelector(`#list .cr-edit .cr-sec[data-sec="${sec}"]`);
  if (el) { const t = el.dataset.u15t; if (t && t !== 'top' && el.classList.contains('u15-off') && typeof u15Show === 'function') u15Show('rec', t); el.classList.add('fc-hl'); setTimeout(() => el.scrollIntoView({ block: 'start', behavior: 'smooth' }), 30); }
  const miss = fcMissing(r, sec); const cur = st[sec];
  bar.innerHTML = `<div class="fc-in"><div class="fc-top"><b>✔ Final check — ${FC.i + 1} of ${n}: ${h(fcLabel(sec))}</b><span class="fc-steps">${FC.list.map((s, i) => `<button class="fc-dot ${st[s] ? 'ok' : ''} ${i === FC.i ? 'cur' : ''}" data-act="fc-go" data-i="${i}" title="${h(fcLabel(s))}" aria-label="${h(fcLabel(s))}">${st[s] === 'na' ? '–' : st[s] ? '✓' : i + 1}</button>`).join('')}</span><span style="flex:1"></span><button class="btn small" data-act="fc-choose">⚙ Sections</button><button class="btn small" data-act="fc-stop">Close</button></div>
    ${miss.length ? `<div class="fc-miss"><b>Missing:</b> ${miss.map(h).join(' · ')}</div>` : '<div class="fc-ok">Nothing looks missing.</div>'}${cur ? `<div class="hint">Already ticked: ${cur === 'na' ? 'Not required' : 'Confirmed correct'}.</div>` : ''}
    <div class="actions">${FC.i ? '<button class="btn small" data-act="fc-back">← Back</button>' : ''}<span style="flex:1"></span><button class="btn" data-act="fc-tick" data-v="na">Not required</button><button class="btn primary" data-act="fc-tick" data-v="ok">✓ Confirmed correct</button></div></div>`;
}
function fcTick(v) { const r = crGet('crrec', FC.rid); if (!r) return; const sec = FC.list[FC.i]; const st = { ...fcState(r) }; st[sec] = v; r.fcheck = { secs: st, by: crMe(), at: Date.now() }; r.fcheck.sig = fcSig(r); touch(r); save(); if (window.Sync) Sync.soon();
  const nx = FC.list.findIndex((s, i) => i > FC.i && !st[s]); FC.i = nx >= 0 ? nx : FC.list.findIndex((s) => !st[s]); if (FC.i < 0) FC.i = FC.list.length; fcShow(); }
function fcChoose() { const all = [...document.querySelectorAll('#list .cr-edit .cr-sec[data-sec]')].map((el) => el.dataset.sec).filter((s, i, a) => a.indexOf(s) === i); const on = new Set(fcSecs());
  openSheet('Sections in the final check', `<div class="hint" style="margin-bottom:6px">Ticked sections must be checked off (✓ Confirmed correct or Not required) before a record is finalised. For every record, on every device.</div>${all.map((s) => `<label class="bk-radio" style="display:flex"><input type="checkbox" data-fcsec="${h(s)}" ${on.has(s) ? 'checked' : ''}> ${h(fcLabel(s))}</label>`).join('')}`, () => {
    D.settings.fcheck = [...document.querySelectorAll('[data-fcsec]')].filter((x) => x.checked).map((x) => x.dataset.fcsec); touch(D.settings); save(); if (window.Sync) Sync.soon(); setTimeout(() => { renderAll(); if (FC.on) { const r = crGet('crrec', FC.rid); if (r) fcStart(r); } }, 0); return true; }); }
document.addEventListener('click', async (e) => { const el = e.target.closest && e.target.closest('[data-act]'); if (!el) return; const a = el.dataset.act; const r = typeof CR !== 'undefined' && CR.id ? crGet('crrec', CR.id) : null;
  if (!/^fc-/.test(a)) return; e.preventDefault(); e.stopPropagation();
  if (a === 'fc-start' && r) fcStart(r); if (a === 'fc-stop') fcStop(); if (a === 'fc-choose') fcChoose(); if (a === 'fc-back') { FC.i = Math.max(0, FC.i - 1); fcShow(); } if (a === 'fc-go') { FC.i = +el.dataset.i; fcShow(); } if (a === 'fc-tick') fcTick(el.dataset.v);
  if (a === 'fc-final' && r) { fcStop(); const b = document.querySelector('[data-act=cr-final]'); if (b) { b.dataset.fcok = '1'; b.click(); } } }, true);
window.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-act=cr-final]'); if (!el || el.dataset.fcok) return; const r = typeof CR !== 'undefined' && CR.id ? crGet('crrec', CR.id) : null; if (!r || fcDone(r)) return;
  e.preventDefault(); e.stopImmediatePropagation(); fcStart(r); toast('Do the final check first — one section at a time'); }, true); // before anything else that checks Finalise
document.addEventListener('change', (e) => { const t = e.target; if (!t.dataset || !t.dataset.fcon) return; const s = new Set(fcSecs()); if (t.checked) s.add(t.dataset.fcon); else s.delete(t.dataset.fcon); D.settings.fcheck = [...s]; touch(D.settings); save(); if (window.Sync) Sync.soon(); toast(t.checked ? 'In the final check' : 'Not in the final check'); });
/* the page: a ✔ Final check button by Finalise; in ✏️ edit mode, a tick box on each section; the check stays open across redraws */
if (typeof renderAll === 'function') renderAll = (function (orig) { return function () { const res = orig.apply(this, arguments); try { if (S.tab === 'rec' && CR.page === 'edit') { const r = crGet('crrec', CR.id); const fin = document.querySelector('#list [data-act=cr-final]');
  if (r && fin && !document.querySelector('#list [data-act=fc-start]')) { const st = fcState(r); const L = fcPresent(r); const n = L.filter((s) => st[s]).length; fin.insertAdjacentHTML('beforebegin', `<button class="btn ${n === L.length && L.length ? '' : 'primary'}" data-act="fc-start">✔ Final check${L.length ? ` (${n} of ${L.length})` : ''}</button>`); }
  if (S.editPage) { const on = new Set(fcSecs()); document.querySelectorAll('#list .cr-edit .cr-sec[data-sec]').forEach((el) => { if (el.querySelector(':scope > .fc-edchk')) return; const s = el.dataset.sec; el.insertAdjacentHTML('afterbegin', `<label class="fc-edchk"><input type="checkbox" data-fcon="${h(s)}" ${on.has(s) ? 'checked' : ''}> In the final check</label>`); }); }
  if (FC.on) setTimeout(fcShow, 0); } else if (FC.on) fcStop(); } catch (e) { console.warn('final check', e); } return res; }; })(renderAll);
(function () { const st = document.createElement('style'); st.textContent = `#fcbar{position:fixed;left:0;right:0;bottom:0;z-index:80;background:var(--card,#fff);border-top:3px solid #16a34a;box-shadow:0 -6px 20px rgba(0,0,0,.18);padding:10px 14px}#fcbar .fc-in{max-width:1000px;margin:0 auto}#fcbar .fc-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:6px}
.fc-steps{display:flex;gap:4px;flex-wrap:wrap}.fc-dot{min-width:26px;height:26px;border-radius:13px;border:1px solid #cbd5e1;background:#fff;font-size:12px;cursor:pointer}.fc-dot.ok{background:#dcfce7;border-color:#16a34a;color:#14532d}.fc-dot.cur{outline:2px solid #2563eb}
.fc-miss{color:#b91c1c;background:#fee2e2;border-radius:6px;padding:6px 8px;margin:4px 0}.fc-ok{color:#14532d;background:#dcfce7;border-radius:6px;padding:6px 8px;margin:4px 0}.cr-sec.fc-hl{outline:3px solid #16a34a;outline-offset:3px;scroll-margin-top:70px}body:has(#fcbar) #list{padding-bottom:190px}
.fc-edchk{display:inline-flex;gap:6px;align-items:center;font-size:12px;background:#ecfdf5;border:1px dashed #16a34a;border-radius:6px;padding:2px 8px;margin-bottom:4px}`; document.head.appendChild(st); })();
/* admin check jobs — one per new feature (Jobs → setup) */
if (typeof SETUP !== 'undefined' && typeof U8_TRY !== 'undefined') [
  ['chk257-pdcert', 'Check: PD certificate from the RFID file', 'Open a clinical record with the cattle herd as patient → Certificates tab → 📥 RFID file (the HR5 CSV) → type the description of cattle → PD certificate → Save. The number is date + patient ID + .1, the table has one row per result with every EID.', 'u13:rec'],
  ['chk257-files', 'Check: Word / PDF / share / save to folder', 'On a record\'s certificate tap 📤 Word / PDF: ⬇ PDF and ⬇ Word download; 💾 Save both to a folder (Chrome / Edge on a computer) — choose the OneDrive certificates folder once, then it saves straight there.', 'u13:rec'],
  ['chk2571-tabs', 'Check: record tabs and Show all', 'On a record: Certificates, Attachments, Communications and Invoice each have their own tab; Show all shows the whole record.', 'u13:rec'],
  ['chk2571-noappt', 'Check: No appointment required', 'Record → Appointment type → No appointment required: no appointment times, breaks, after-hours or travel. Add a procedure or an S4 / S8 item — it warns and won\'t finalise.', 'u13:rec'],
  ['chk2571-travel', 'Check: travel only on on-farm records, no emojis', 'An On-farm record has Farms visited and travel with no emojis; an In-house record doesn\'t have it.', 'u13:rec'],
  ['chk2572-vmaint', 'Check: vehicle maintenance has no record', 'Open a 🔧 Vehicle maintenance appointment — there\'s no "Write / Start the clinical record" button.', 'u13:'],
  ['chk2573-sched', 'Check: medication schedules', 'Jobs → Medications to give a schedule: suggestions are ticked; choose some, tick them, ✓ Mark resolved — accept the schedules chosen.', 'u13:jobs'],
  ['chk2574-remind', 'Check: reminder on every appointment', 'A business → 📅 Scheduling settings ✏️ → 📌 Reminder on every appointment (e.g. Please msg when on your way). It shows on the calendar, the appointment and the day sheet.', 'u13:biz'],
  ['chk2577-dose', 'Check: single dose or full bottle', 'Jobs → Products to combine: combine a pair. Add it to a record — choose Single dose or Full bottle; the green line says what you chose, and the invoice has one line (dispensing fee included for a single dose).', 'u13:jobs'],
  ['chk258-final', 'Check: final check before finalising', 'On a record tap ✓ Finalise record: the final check goes section by section (missing in red, ✓ Confirmed correct / Not required, next opens by itself). In ✏️ edit mode each section has an "In the final check" tick box.', 'u13:rec'],
].forEach(([id, t, tryIt, go]) => { U8_TRY[id] = tryIt; U8_TO[id] = go; if (SETUP.some((x) => x.id === id)) return; SETUP.push({ id, t, steps: [tryIt, `<button type="button" class="btn small" data-act="u8-go" data-go="${go}">➡️ Take me there</button>`, 'If it does what you want, tick <b>✓ Done</b>. If not, tell Claude what\'s wrong.'] }); });
