/* Bovitech Super App — v2.57.1: clinical record tidy-ups.
   · Appointment type "No appointment required" — selling OTC products, certificates, consumables etc. No start / end times, breaks,
     after-hours fee or travel. If procedures or medications are billed, an appointment is required (the record says so and can't be
     finalised until the type is changed). Not offered when booking (there's no appointment to book).
   · "Farms visited and travel" only on On-farm and Shared on-farm records, and without the emojis (easier to read).
   · 📎 Attachments: every file on the record in one place (plus anything else to attach). */
'use strict';
const REC_NOAPPT = 'type-noappt';
const recNoAppt = (r) => !!r && (r.type === REC_NOAPPT || (Bk.type(r.type) || {}).where === 'none');
const recFarmType = (r) => { const t = Bk.type(r.type) || {}; return t.where === 'farm' && r.type !== 'type-vmaint' && !/maint/i.test(t.name || ''); };
function recNoApptSeed() { if (typeof Bk === 'undefined' || !Bk.cfg || !Bk.cfg('type').length || Bk.get(REC_NOAPPT)) return; const who = {}; Bk.people().forEach((p) => { who[p.id] = true; });
  const r = { id: REC_NOAPPT, cfg: 'type', name: 'No appointment required', colour: '#8a8a8a', where: 'none', fixedMins: 0, who, travelPct: 100, order: 90 }; touch(r); D.bkcfg.push(r); save(); if (window.Sync) Sync.soon(); }
setTimeout(() => { try { recNoApptSeed(); } catch (e) { console.warn(e); } }, 3000); setInterval(() => { try { recNoApptSeed(); } catch (e) { } }, 120000);
/* what needs an appointment: procedures, or medications */
function recNeedsAppt(r) { const meds = (r.items || []).filter((it) => { const p = crProd(it.prod); return p && p.cat === 'med'; }); return { procs: (r.procs || []).length, meds: meds.length }; }
if (typeof crWarnings === 'function') crWarnings = (function (orig) { return function (r) { let w = orig.apply(this, arguments) || []; try { if (recNoAppt(r)) { w = w.filter((x) => !/start and (end|finish) times|route actually taken|return km saved/i.test(x)); const n = recNeedsAppt(r);
  if (n.procs || n.meds) w.unshift(`"No appointment required" can't be used — ${[n.procs ? `${n.procs} procedure${n.procs === 1 ? '' : 's'}` : '', n.meds ? `${n.meds} medication${n.meds === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ')} ${n.procs + n.meds === 1 ? 'is' : 'are'} billed, so an appointment is required. Choose the appointment type.`); } } catch (e) { console.warn(e); } return w; }; })(crWarnings);
document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-act=cr-final]'); if (!el) return; const r = typeof CR !== 'undefined' && CR.id ? crGet('crrec', CR.id) : null; if (!r || !recNoAppt(r)) return; const n = recNeedsAppt(r);
  if (n.procs || n.meds) { e.preventDefault(); e.stopImmediatePropagation(); toast('Procedures or medications are billed — choose an appointment type (not "No appointment required") first', 'warn'); const s = document.querySelector('select[data-crf=type]'); if (s) { s.scrollIntoView({ block: 'center' }); s.focus(); } } }, true);
/* switching to "No appointment required": times, breaks and travel go (and a calendar entry made from this record) */
document.addEventListener('change', (e) => { const t = e.target; if (!t.dataset || t.dataset.crf !== 'type') return; setTimeout(() => { const r = typeof CR !== 'undefined' && CR.id ? crGet('crrec', CR.id) : null; if (!r || !recNoAppt(r)) return;
  r.start = ''; r.end = ''; r.breaks = []; r.routeOk = false; const b = r.bkId && Bk.list('bookings').find((x) => x.id === r.bkId); if (b && b.fromRec === r.id && !b.gone) { b.gone = true; touch(b); r.bkId = null; }
  touch(r); save(); if (window.Sync) Sync.soon(); renderAll(); const n = recNeedsAppt(r); if (n.procs || n.meds) toast('This record has procedures or medications — they need an appointment type', 'warn'); }, 0); });
if (typeof u6RecBk === 'function') u6RecBk = (function (orig) { return function (r) { if (r && recNoAppt(r)) return; return orig.apply(this, arguments); }; })(u6RecBk);
/* the page: sections that don't apply are taken off; travel without the emojis */
const REC_EMOJI = /(?:[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]\uFE0F?\u200D?)+[ \t]?|\uFE0F/gu;
function recStripEmoji(root) { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const L = []; while (w.nextNode()) L.push(w.currentNode); L.forEach((n) => { const v = n.nodeValue.replace(REC_EMOJI, ''); if (v !== n.nodeValue) n.nodeValue = v; });
  root.querySelectorAll('button, a.btn, option').forEach((b) => { if (!b.textContent.trim()) { const a = (b.getAttribute('aria-label') || '').trim(); b.textContent = a || (/del|remove|unlink/i.test(b.dataset.act || '') ? 'Remove' : '…'); } }); }
if (typeof crEditHtml === 'function') crEditHtml = (function (orig) { return function (r) { const html = orig.apply(this, arguments); try { if (!r) return html; const tp = document.createElement('template'); tp.innerHTML = html; const root = tp.content;
  const travel = root.querySelector('.cr-sec[data-sec=travel]'); if (travel) { if (!recFarmType(r) || recNoAppt(r)) travel.remove(); else recStripEmoji(travel); }
  if (recNoAppt(r)) { const st = root.querySelector('input[data-crf=start]'); const g = st && st.closest('.grid2'); if (g) g.remove(); const br = root.querySelector('[data-act=cr-bradd]'); const bf = br && br.closest('.f'); if (bf) bf.remove();
    root.querySelectorAll('.cr-sec[data-sec=visit] .hint').forEach((x) => { if (/^Time worked/.test(x.textContent.trim())) x.remove(); }); const ah = root.querySelector('.cr-sec[data-sec=ah]'); if (ah) ah.remove();
    const vis = root.querySelector('.cr-sec[data-sec=visit] h3'); if (vis) vis.insertAdjacentHTML('afterend', '<div class="hint" style="margin-bottom:6px">No appointment required — for selling products, certificates and consumables. Procedures and medications need an appointment.</div>'); }
  const out = document.createElement('div'); out.appendChild(root); return out.innerHTML; } catch (e) { console.warn('record page', e); return html; } }; })(crEditHtml);
/* 📎 Attachments: everything attached anywhere on the record, and a place to add more */
const REC_ATT_SEC = { cert: 'Certificates', labres: 'Lab results', disc: 'Results discussion', gen: 'Attachments' };
function recAttHtml(r) { if (typeof attList !== 'function' || typeof attZone !== 'function') return ''; const other = attList(r.id).filter((a) => a.sec !== 'gen');
  return `<div class="card cr-sec" data-sec="att"><h3>Attachments</h3>${other.length ? `<div class="lbl">Attached elsewhere on this record</div>${other.map((a) => `<div class="att-row"><span class="att-n">📎 <a href="#" data-act="att-open" data-id="${a.id}">${h(a.name)}</a> <span class="hint">${h(REC_ATT_SEC[a.sec] || a.sec || '')} · ${attKb(a.size)} · ${new Date(a.at).toLocaleDateString('en-AU')}</span></span></div>`).join('')}<div class="lbl" style="margin-top:8px">Other files</div>` : ''}${attZone(r, 'gen', null)}</div>`; }
/* 🔧 Vehicle maintenance: a calendar appointment only — no clinical record or invoice */
const recIsVm = (typeId) => { const t = Bk.type(typeId) || {}; return typeId === 'type-vmaint' || !!t.vmaint; };
document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-act=cr-frombk]'); if (!el) return; const b = Bk.list('bookings').find((x) => x.id === el.dataset.id); if (b && recIsVm(b.type)) { e.preventDefault(); e.stopImmediatePropagation(); toast('Vehicle maintenance is a calendar appointment only — no clinical record or invoice'); } }, true);
function recVmTidy() { try { document.querySelectorAll('[data-act=cr-frombk]').forEach((el) => { const b = Bk.list('bookings').find((x) => x.id === el.dataset.id); if (!b || !recIsVm(b.type)) return; const row = el.closest('.kv.bk-tap[data-act=cr-frombk]'); (row || el).remove(); });
  document.querySelectorAll('select[data-crf=type] option').forEach((o) => { if (recIsVm(o.value) && !o.selected) o.remove(); }); } catch (e) { } }
if (typeof renderAll === 'function') renderAll = (function (orig) { return function () { const r = orig.apply(this, arguments); recVmTidy(); return r; }; })(renderAll);
if (typeof bkOpen === 'function') bkOpen = (function (orig) { return function () { const r = orig.apply(this, arguments); setTimeout(recVmTidy, 0); return r; }; })(bkOpen);
