/* Bovitech Super App — v2.61.0 (part 1): tidy-ups to the clinical record templates.
   · "Applies to → One animal" no longer asks Tag / Brand / Age… or the Individual assessment — the template's Identification and signalment
     pick lists do that (details already typed on older records still print).
   · Abscess Sx → "Was Sx performed?" gets -SX-ABSCESS back (name it in 🏷 Shortcut names).
   · The doubled-up medication headings are taken out of every template: "Medications administered" (when "Were medications given?" is all it has),
     "Medications administered / dispensed for billing", "Consumables dispensed for billing" and "OTC's dispensed for billing" —
     the Medications, consumables and merchandise section does all of this. */
'use strict';
/* 1. Applies to → One animal: no detail boxes */
if (typeof u8ApHtml === 'function') u8ApHtml = (function (orig) { return function (r, pr) { const html = orig.apply(this, arguments); try { if (!pr || !pr.ap || pr.ap.k !== 'animal') return html;
  const tp = document.createElement('template'); tp.innerHTML = html; tp.content.querySelectorAll('.u8-apgrid, details').forEach((x) => { if (x.querySelector('[data-u8ap]')) x.remove(); });
  const out = document.createElement('div'); out.appendChild(tp.content); return out.innerHTML; } catch (e) { return html; } }; })(u8ApHtml);
/* 2. template tidy-ups, once per template (they only make templates smaller) */
const NX_DROP = /^(medications administered for billing|medications dispensed for billing|consumables dispensed for billing|otc[’']?s dispensed for billing)$/i;
const NX_WMG = /^were medications given\??$/i;
function nxTplMig() { if (typeof crTpls !== 'function') return; let n = 0;
  crTpls().forEach((t) => { if (t.mig3) return; const before = JSON.stringify(t.sections || []);
    t.sections = (t.sections || []).filter((s) => !NX_DROP.test((s.title || '').trim())).map((s) => { const ins = (s.inputs || []).filter((i) => !NX_WMG.test((i.l || '').trim())); if (/^medications administered$/i.test((s.title || '').trim()) && !ins.length) return null; return ins.length === (s.inputs || []).length ? s : { ...s, inputs: ins }; }).filter(Boolean);
    if (/^abscess sx/i.test(t.name || '')) (t.sections || []).forEach((s) => { if (!/procedure performed/i.test(s.title || '')) return; (s.inputs || []).forEach((i) => { if (!/^was sx performed\??$/i.test((i.l || '').trim()) || !Array.isArray(i.opts)) return; const has = i.opts.some((o) => /^-?SX-ABSCESS$/i.test(String(o).trim())) || (i.brc || []).includes('-SX-ABSCESS'); if (has) return; i.opts.unshift('-SX-ABSCESS'); if (Array.isArray(i.brc)) i.brc.unshift(null); }); });
    t.mig3 = true; if (JSON.stringify(t.sections) !== before) { if (t.from === 'ezyvet') t.edited = true; touch(t); n++; } });
  if (n) { save(); if (window.Sync) Sync.soon(); if (typeof tsAuto === 'function') setTimeout(tsAuto, 500); } }
setTimeout(() => { try { nxTplMig(); } catch (e) { console.warn(e); } }, 3500); setInterval(() => { try { nxTplMig(); } catch (e) { } }, 120000);

/* 3. Post thaw → Results: a straw table (one row per straw) instead of the pick list */
const NX_STRAW = { k: 'straws', l: 'Straw', table: { cols: [
  { k: 'no', l: 'Straw', opts: ['1', '2', '3', '4', '5', '6'], other: true }, { k: 'bull', l: 'Bull ID' }, { k: 'batch', l: 'Batch ID' },
  { k: 'tank', l: 'Tank', opts: ['Bovitech semen tank'], other: true, copy: true }, { k: 'can', l: 'Canister', opts: ['1', '2', '3', '4', '5', '6', '7', '8'], other: true, copy: true },
  { k: 'gob', l: 'Goblet', opts: ['blue', 'green', 'orange', 'pink', 'purple', 'red', 'white', 'yellow'], other: true, copy: true }, { k: 'shape', l: 'Shape', opts: ['round', 'hex'], other: true, copy: true },
  { k: 'pm', l: 'Progressive motility (%)', num: true }] } };
function nxStrawMig() { if (typeof crTpls !== 'function') return; crTpls().forEach((t) => { if (t.mig4 || !/^post thaw/i.test(t.name || '')) return; let ch = false;
  (t.sections || []).forEach((s) => { if (!/^results$/i.test((s.title || '').trim())) return; if ((s.inputs || []).some((i) => i.table)) return; s.inputs = [JSON.parse(JSON.stringify(NX_STRAW))]; ch = true; });
  t.mig4 = true; if (ch) { if (t.from === 'ezyvet') t.edited = true; touch(t); save(); if (window.Sync) Sync.soon(); } }); }
setTimeout(() => { try { nxStrawMig(); } catch (e) { console.warn(e); } }, 3800); setInterval(() => { try { nxStrawMig(); } catch (e) { } }, 120000);
function nxCell(pr, inp, ri, c, v) { const d = `data-nxt="${h(pr.id)}" data-k="${h(inp.k)}" data-r="${ri}" data-c="${h(c.k)}"`;
  if (c.opts) { const isO = v && v !== '__blank' && !c.opts.includes(v); return `<select ${d} aria-label="${h(c.l)}"><option value=""></option>${c.other ? `<option value="__blank" ${v === '__blank' ? 'selected' : ''}>(blank)</option>` : ''}${c.opts.map((o) => `<option ${o === v ? 'selected' : ''}>${h(o)}</option>`).join('')}${c.other ? `<option value="__other" ${isO ? 'selected' : ''}>Other — type it</option>` : ''}</select>${isO ? `<input ${d} value="${h(v)}" aria-label="${h(c.l)} — other">` : ''}`; }
  return `<input ${d} value="${h(v == null ? '' : v)}" ${c.num ? 'type="number" min="0" max="100" step="any" inputmode="decimal"' : ''} aria-label="${h(c.l)}">`; }
function nxTableHtml(r, pr, inp) { const rows = Array.isArray((pr.answers || {})[inp.k]) && pr.answers[inp.k].length ? pr.answers[inp.k] : [{}]; const cols = inp.table.cols || [];
  return `<div class="nx-tblw"><table class="nx-tbl"><thead><tr>${cols.map((c) => `<th>${h(c.l)}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map((rw, ri) => `<tr>${cols.map((c) => `<td>${nxCell(pr, inp, ri, c, rw[c.k])}</td>`).join('')}<td>${rows.length > 1 ? `<button type="button" class="btn small" data-act="nx-rdel" data-pr="${h(pr.id)}" data-k="${h(inp.k)}" data-r="${ri}" aria-label="Remove this row">🗑️</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
    <button type="button" class="btn small" data-act="nx-radd" data-pr="${h(pr.id)}" data-k="${h(inp.k)}">➕ Add ${h((inp.l || 'row').toLowerCase())}</button>`; }
function nxTableDoc(inp, rows) { const cols = (inp.table.cols || []).filter((c) => rows.some((rw) => rw[c.k] != null && rw[c.k] !== '' && rw[c.k] !== '__blank'));
  return `<table style="margin:4px 0"><tr>${cols.map((c) => `<th>${h(c.l)}</th>`).join('')}</tr>${rows.map((rw) => `<tr>${cols.map((c) => `<td>${h(rw[c.k] == null || rw[c.k] === '__blank' ? '' : rw[c.k])}</td>`).join('')}</tr>`).join('')}</table>`; }
const nxRec = () => (typeof CR !== 'undefined' && CR.page === 'edit' && CR.id ? crGet('crrec', CR.id) : null);
const nxPr = (r, id) => r && (r.procs || []).find((x) => x.id === id);
const nxDone = (r) => { crSave(r); if (typeof crInvSync === 'function') crInvSync(r); if (window.Sync) Sync.soon(); renderAll(); };
document.addEventListener('change', (e) => { const t = e.target; if (!t.dataset || t.dataset.nxt == null) return; e.stopImmediatePropagation(); const r = nxRec(); if (!r || r.status === 'final') return; const pr = nxPr(r, t.dataset.nxt); if (!pr) return;
  pr.answers = pr.answers || {}; const L = Array.isArray(pr.answers[t.dataset.k]) ? pr.answers[t.dataset.k] : [{}]; const ri = +t.dataset.r; L[ri] = L[ri] || {}; L[ri][t.dataset.c] = t.value === '__other' ? ' ' : t.value; pr.answers[t.dataset.k] = L; nxDone(r); }, true);
document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-act=nx-radd],[data-act=nx-rdel]'); if (!el) return; e.preventDefault(); e.stopPropagation(); const r = nxRec(); if (!r || r.status === 'final') return; const pr = nxPr(r, el.dataset.pr); if (!pr) return;
  pr.answers = pr.answers || {}; const L = Array.isArray(pr.answers[el.dataset.k]) && pr.answers[el.dataset.k].length ? pr.answers[el.dataset.k] : [{}];
  if (el.dataset.act === 'nx-rdel') L.splice(+el.dataset.r, 1); else { const t = crTpl(pr.tpl); const inp = t && t.sections.flatMap((s) => s.inputs).find((x) => x.k === el.dataset.k); const prev = L[L.length - 1] || {}; const n = {}; ((inp && inp.table.cols) || []).forEach((c) => { if (c.copy && prev[c.k]) n[c.k] = prev[c.k]; }); if (prev.no && /^\d+$/.test(prev.no)) n.no = String(+prev.no + 1); L.push(n); }
  pr.answers[el.dataset.k] = L; nxDone(r); }, true);
(function () { const st = document.createElement('style'); st.textContent = '.nx-tblw{overflow-x:auto;margin:4px 0}.nx-tbl{border-collapse:collapse;font-size:13px}.nx-tbl th{text-align:left;font-weight:600;padding:3px 4px;border-bottom:1px solid var(--line,#ddd);white-space:nowrap}.nx-tbl td{padding:2px 3px}.nx-tbl select,.nx-tbl input{width:auto;min-width:64px;max-width:150px;padding:3px 4px;font-size:13px}'; document.head.appendChild(st); })();
