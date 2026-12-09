/* Bovitech Super App — v2.61.0: From your notes.
   Write once in the crush side notes; the app reads them and offers, on the Clinical Record tab:
   · Medications — "60mL O300 IM #4521" = a 60 mL single dose; "1 x O300 (100mL)" = a full 100 mL bottle; "2 x opticlox" = 2 single tubes,
     "2 x opticlox (box)" = 2 boxes; "40hd 5mL cydectin" = 40 × 5 mL; "pbc" = provided by the client (not billed, not from stock).
     ✓ Use records it in Medications (drug, dose, route, animal) and bills it — one invoice line per animal.
   · Tags and weights — "#4521 450kg" → ✓ Add as animal.
   · Exam values — "T 39.8 HR 84 RR 30 BCS 3" → ✓ Fill in the matching template answers.
   Nothing is billed or filled in until it's ticked. Your shorthands (O300, m40, lig…) are built in; new words are learned ("remember this"). */
'use strict';
const NR_SEED = {
  'o300': ['Generic oxytetracycline LA 300mg (100ml)', 'Generic Oxytetracycline LA 300mg (250ml)', 'Generic Oxytetracycline LA 300mg (500ml)'],
  'o100': ['Generic Oxytetracycline SA 100mg (100ml)', 'Generic Oxytetracycline SA 100mg (250ml)'],
  'm40': ['Generic Meloxicam 40mg (100ml)'], 'em40': ['Generic Meloxicam 40mg (100ml)'],
  'm20': ['Generic meloxicam 20mg (100ml)', 'Generic Meloxicam 20mg (250ml)'], 'em20': ['Generic meloxicam 20mg (100ml)', 'Generic Meloxicam 20mg (250ml)'],
  'x100': ['Generic Xylazine 100mg (50mL)'], 'x20': ['Generic Xylazine 20mg (50mL)'],
  'ket': ['Generic Ketamine (50mL)'], 'k100': ['Generic Ketamine (50mL)'], 'lig': ['Generic Lignocaine 2% (100ml)'], 'lig20': ['Generic Lignocaine 2% (100ml)'],
  'ace': ['Generic acepromazine 10mg (100ml)'], 'acp': ['Generic acepromazine 10mg (100ml)'], 'pam': ['Diazepam (20ml)'], 'dex': ['Dexapent (50ml)'],
  'adr': ['Generic adrenaline 1:1000 (5x1ml)'], 'pg': ['Generic cloprostenol (PG) (100ml)', 'Generic Cloprostenol (PG) (20ml)'], 'syn': ['Syntocin (50ml)'],
  'cue mates': ['Cue-Mate device (10 pack)'], 'cue mate pods': ['Cue-Mate reloads (40 pods)'], 'dry cow': ['DC Noroclox 500 (20 Tubes)'], 'intramamm': ['DC Noroclox 500 (20 Tubes)'] };
const NR_ROUTE = /\b(IM|IV|SC|SQ|ED|PO|IMM|intramammary|epidural|oral|topical)\b/i;
const nrCfg = () => crList('crcfg').find((x) => x.id === 'nralias' && !x.gone) || null;
function nrAliases() { const L = { ...NR_SEED }; const c = nrCfg(); Object.entries((c && c.list) || {}).forEach(([k, v]) => { L[k.toLowerCase()] = v; }); return L; }
const nrBase = (p) => String((p && p.name) || '').split(/\s+-\s+/)[0].trim();
const nrEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function nrCands(alias) { const bases = (nrAliases()[alias.toLowerCase()] || []).map((b) => b.toLowerCase()); if (!bases.length) return [];
  return crList('crprod').filter((p) => !p.gone && p.active !== false && (p.cat === 'med' || p.cat === 'consumable' || p.cat === 'merch') && bases.some((b) => String(p.name || '').toLowerCase().startsWith(b))); }
const nrSize = (p) => { const m = String(p.name || '').match(/\((\d+(?:\.\d+)?)\s*ml\)/i); return m ? +m[1] : +p.pack || null; };
const nrIsUnitish = (p) => /tube|device|box|pack|pod|applicator|syringe|vial|sachet|bolus|tablet/i.test(String(p.name || '') + ' ' + (p.packName || '') + ' ' + (p.unit || ''));
const nrIsFull = (p) => /full (bottle|box|can|pack)|- full/i.test(p.name || '');
const nrIsSingle = (p) => /single/i.test(p.name || '');
const nrPlain = (s) => (typeof rtPlain === 'function' ? rtPlain(s || '') : String(s || '').replace(/<[^>]+>/g, '\n'));
/* read the notes → { meds: [], animals: [], exams: [] } */
function nrRead(r) { const txt = [nrPlain(r.notes), ...(r.procs || []).map((p) => nrPlain(p.notes))].join('\n'); const out = { meds: [], animals: [], exams: [] }; if (!txt.trim()) return out;
  const A = nrAliases(); const keys = Object.keys(A).sort((a, b) => b.length - a.length); const ARE = keys.length ? new RegExp(`(?<![\\w])(${keys.map(nrEsc).join('|')})(?![\\w])`, 'ig') : null;
  txt.split(/\n+/).forEach((line0) => { const line = line0.trim(); if (!line) return; const lk = line.toLowerCase();
    const tag = ((line.match(/#\s?([A-Za-z0-9-]+)/) || line.match(/\btag\s*:?\s*([A-Za-z0-9-]+)/i) || [])[1]) || '';
    const rt = ((line.match(NR_ROUTE) || [])[1] || '').toUpperCase().replace(/^SQ$/, 'SC').replace(/^INTRAMAMMARY$/, 'Intramammary').replace(/^EPIDURAL$/, 'ED').replace(/^ORAL$/, 'PO').replace(/^TOPICAL$/, 'Topical');
    const pbc = /\bpbc\b/i.test(line); const used = [];
    if (ARE) { ARE.lastIndex = 0; let m; while ((m = ARE.exec(line))) { const al = m[1].toLowerCase(); const pre = line.slice(Math.max(0, m.index - 24), m.index); const post = line.slice(m.index + m[0].length, m.index + m[0].length + 30);
        let mode = null, ml = null, n = null, size = null, box = false, hd = null;
        const px = pre.match(/(\d+(?:\.\d+)?)\s*x\s*$/i), pml = pre.match(/(\d+(?:\.\d+)?)\s*m[lL]\s*$/), phd = pre.match(/(\d+)\s*hd\s+(?:(\d+(?:\.\d+)?)\s*m[lL]\s+)?$/i);
        const sz = post.match(/^\s*\(([^)]*)\)/); if (sz) { if (/box/i.test(sz[1])) box = true; const s2 = sz[1].match(/(\d+(?:\.\d+)?)\s*m?l?/i); if (s2 && !box) size = +s2[1]; }
        const aml = post.match(/^\s*(?:\([^)]*\)\s*)?(\d+(?:\.\d+)?)\s*m[lL]\b/);
        if (px) { mode = 'x'; n = +px[1]; } else if (phd) { hd = +phd[1]; ml = phd[2] ? +phd[2] : aml ? +aml[1] : null; mode = ml != null ? 'dose' : null; } else if (pml) { mode = 'dose'; ml = +pml[1]; } else if (aml) { mode = 'dose'; ml = +aml[1]; }
        if (!mode) continue; used.push([m.index, m.index + m[0].length]);
        out.meds.push({ key: `${lk}|${al}|${m.index}`, line, alias: m[1], al, mode, ml, n, size, box, hd, tag, rt, pbc }); } }
    /* "12mL melox" — a word the app doesn't know yet */
    const URE = /(\d+(?:\.\d+)?)\s*m[lL]\s+([A-Za-z][\w-]{1,24})/g; let u; while ((u = URE.exec(line))) { const w = u[2].toLowerCase(); const at = u.index + u[0].length - u[2].length; if (A[w] || NR_ROUTE.test(u[2]) || /^(of|in|per|and|to|at|im|iv|sc|from|bottle|dose)$/i.test(w) || used.some(([a, b]) => at >= a && at < b)) continue;
      out.meds.push({ key: `${lk}|?${w}|${u.index}`, line, alias: u[2], al: w, unknown: true, mode: 'dose', ml: +u[1], tag, rt, pbc }); }
    const UX = /(\d+)\s*x\s*([A-Za-z][\w-]{1,24})(?:\s*\(([^)]*)\))?/gi; let ux; while ((ux = UX.exec(line))) { const w = ux[2].toLowerCase(); const at = ux.index + ux[0].indexOf(ux[2]); if (A[w] || used.some(([a, b]) => at >= a && at < b)) continue;
      out.meds.push({ key: `${lk}|?x${w}|${ux.index}`, line, alias: ux[2], al: w, unknown: true, mode: 'x', n: +ux[1], box: /box/i.test(ux[3] || ''), tag, rt, pbc }); }
    const wt = (line.match(/\b(?:wt|weight)\s*:?\s*(\d+(?:\.\d+)?)/i) || line.match(/(\d+(?:\.\d+)?)\s*kg\b/i) || [])[1];
    if (tag) out.animals.push({ key: `${lk}|#${tag.toLowerCase()}`, line, tag, wt: wt ? +wt : null });
    const ex = {}; const T = line.match(/(?:^|[\s,;])(?:T|temp|temperature)\s*:?\s*(\d{2}(?:\.\d+)?)\b/i); if (T && +T[1] >= 30 && +T[1] <= 44) ex.temp = T[1];
    const HR = line.match(/\bHR\s*:?\s*(\d{2,3})\b/i); if (HR) ex.hr = HR[1]; const RR = line.match(/\bRR\s*:?\s*(\d{1,3})\b/i); if (RR) ex.rr = RR[1]; const BCS = line.match(/\bBCS\s*:?\s*(\d(?:\.\d)?)\b/i); if (BCS) ex.bcs = BCS[1];
    if (wt && !tag) ex.wt = wt; if (Object.keys(ex).length) out.exams.push({ key: `${lk}|exam`, line, ex, tag }); });
  const done = new Set(r.nrDone || []); ['meds', 'animals', 'exams'].forEach((k) => { out[k] = out[k].filter((x) => !done.has(x.key)); });
  { const seen = {}; out.animals = out.animals.filter((a) => { const k = a.tag.toLowerCase(); if (seen[k]) { if (!seen[k].wt && a.wt) seen[k].wt = a.wt; return false; } seen[k] = a; return true; }); }
  out.animals = out.animals.filter((a) => !(r.patients || []).some((p) => p.level === 'animal' && String(p.vtag || '').toLowerCase() === a.tag.toLowerCase()));
  return out; }
/* how a medication line is read → { cands, pick, as, qty, need, text } */
function nrResolve(r, m, pickId, choice) { const all = m.unknown ? [] : nrCands(m.al); let mode = m.mode;
  if (choice === 'full' && mode === 'dose') { mode = 'x'; } if (choice === 'single' && mode === 'x') mode = 'dose';
  const unitish = all.length && all.every(nrIsUnitish); let full = mode === 'x' && (!unitish || m.box || choice === 'full'); if (mode === 'x' && unitish && !m.box && choice !== 'full') full = false;
  let C = all.filter((p) => (full ? crAskPack(p) || nrIsFull(p) : crAskPack(p) || nrIsSingle(p)));
  if (!C.length) C = all; if (full && m.size) { const S = C.filter((p) => nrSize(p) === m.size); if (S.length) C = S; }
  let need = ''; const sizes = [...new Set(C.map(nrSize).filter(Boolean))];
  if (mode === 'dose' && !choice && m.ml && all.some((p) => nrSize(p) === m.ml)) need = 'singlefull';
  if (full && !m.size && sizes.length > 1 && !pickId) need = need || 'size';
  const last = ((nrCfg() || {}).last || {})[m.al]; let p = (pickId && crProd(pickId)) || (last && C.find((x) => x.id === last)) || C.slice().sort((a, b) => (nrSize(a) || 0) - (nrSize(b) || 0))[0] || null; if (need === 'size') p = pickId ? crProd(pickId) : null;
  const qty = mode === 'x' ? (+m.n || 1) : m.hd ? crR4((+m.ml || 0) * m.hd) : +m.ml || 0; const as = p && crAskPack(p) ? (full ? 'pack' : 'dose') : 'dose';
  const what = mode === 'x' ? (full ? `${qty} full ${unitish ? (m.box ? 'box' : 'pack') : 'bottle'}${qty === 1 ? '' : 's'}${m.size ? ` (${m.size} mL)` : ''}` : `${qty} single ${unitish ? 'unit' : 'tube'}${qty === 1 ? '' : 's'}`) : m.hd ? `${m.hd} head × ${m.ml} mL = ${qty} mL` : `${qty} mL single dose`;
  return { cands: C.length ? C : all, p, as, qty, need, full, unitish, what: mode === 'x' && unitish && !full ? `${qty} single unit${qty === 1 ? '' : 's'}` : what }; }
const NR = { pick: {}, choice: {}, pbc: {}, rem: {} }; // choices on the cards before ✓ (kept when the page redraws)
function nrMedCard(r, m) { const R = nrResolve(r, m, NR.pick[m.key], NR.choice[m.key]); const pbc = NR.pbc[m.key] != null ? NR.pbc[m.key] : m.pbc;
  const prodSel = m.unknown ? `<select class="nr-pick" data-key="${h(m.key)}" aria-label="Which product"><option value="">Which product is "${h(m.alias)}"?</option>${crList('crprod').filter((p) => !p.gone && p.active !== false && (p.cat === 'med' || p.cat === 'consumable')).sort((a, b) => a.name.localeCompare(b.name)).map((p) => `<option value="${p.id}" ${NR.pick[m.key] === p.id ? 'selected' : ''}>${h(p.name)}</option>`).join('')}</select><label class="bk-radio"><input type="checkbox" class="nr-rem" data-key="${h(m.key)}" ${NR.rem[m.key] !== false ? 'checked' : ''}> Remember "${h(m.alias)}" for everyone</label>`
    : R.cands.length > 1 || R.need === 'size' ? `<select class="nr-pick" data-key="${h(m.key)}" aria-label="Which product">${R.need === 'size' && !R.p ? '<option value="">Choose the bottle size…</option>' : ''}${R.cands.map((p) => `<option value="${p.id}" ${R.p && R.p.id === p.id ? 'selected' : ''}>${h(p.name)}</option>`).join('')}</select>` : R.p ? `<b>${h(R.p.name)}</b>` : '<span style="color:var(--red)">not in the price list</span>';
  const ask = R.need === 'singlefull' ? `<div class="cr-chks nr-ask"><span class="hint">${h(String(m.ml))} mL is a whole bottle — </span><label class="bk-radio"><input type="radio" name="nrc-${h(m.key)}" class="nr-ch" data-key="${h(m.key)}" value="single"> single dose</label><label class="bk-radio"><input type="radio" name="nrc-${h(m.key)}" class="nr-ch" data-key="${h(m.key)}" value="full"> full bottle</label></div>` : '';
  const sw = m.mode === 'x' && R.unitish && !R.need ? `<button type="button" class="btn small" data-act="nr-sw" data-key="${h(m.key)}">${R.full ? '↔ Single units instead' : '↔ Full boxes instead'}</button>` : '';
  const ready = !R.need && (R.p || (m.unknown && NR.pick[m.key]));
  return `<div class="nr-card"><div class="hint">"${h(m.line)}"</div><div class="cr-row" style="gap:6px;flex-wrap:wrap">${prodSel}</div><div><b>${h(R.what)}</b>${m.rt ? ` · ${h(m.rt)}` : ''}${m.tag ? ` · tag ${h(m.tag)}` : ''}</div>${ask}
    <div class="cr-row" style="gap:6px;flex-wrap:wrap"><label class="bk-radio"><input type="checkbox" class="nr-pbc" data-key="${h(m.key)}" ${pbc ? 'checked' : ''}> Provided by the client (pbc) — not billed</label>${sw}<span style="flex:1"></span><button type="button" class="btn small greenbtn" data-act="nr-use" data-key="${h(m.key)}" ${ready ? '' : 'disabled'}>✓ Use</button><button type="button" class="btn small" data-act="nr-no" data-key="${h(m.key)}">✗</button></div></div>`; }
const NR_EXL = { temp: 'Temperature', hr: 'Heart rate', rr: 'Respiratory rate', bcs: 'Body condition score', wt: 'Weight (kg)' };
function nrHtml(r) { if (!r || r.status === 'final') return ''; const N = nrRead(r); const n = N.meds.length + N.animals.length + N.exams.length; if (!n) return '';
  return `<div class="card cr-sec nr-sec" data-sec="fromnotes"><h3><span class="sp">From your notes</span><button type="button" class="btn small greenbtn" data-act="nr-all">✓ Accept all that are ready</button></h3><div class="hint" style="margin-bottom:6px">Read from the crush side notes. Nothing is billed or filled in until you tick it.</div>
    ${N.meds.length ? `<div class="lbl">Medications</div>${N.meds.map((m) => nrMedCard(r, m)).join('')}` : ''}
    ${N.animals.length ? `<div class="lbl">Animals</div>${N.animals.map((a) => `<div class="nr-card cr-row" style="gap:6px;flex-wrap:wrap"><span>Tag <b>${h(a.tag)}</b>${a.wt ? ` · ${h(String(a.wt))} kg` : ''}</span><span class="hint">"${h(a.line)}"</span><span style="flex:1"></span><button type="button" class="btn small greenbtn" data-act="nr-ani" data-key="${h(a.key)}">✓ Add as animal</button><button type="button" class="btn small" data-act="nr-no" data-key="${h(a.key)}">✗</button></div>`).join('')}` : ''}
    ${N.exams.length ? `<div class="lbl">Exam values</div>${N.exams.map((x) => `<div class="nr-card cr-row" style="gap:6px;flex-wrap:wrap"><span>${Object.entries(x.ex).map(([k, v]) => `${NR_EXL[k]} <b>${h(v)}</b>`).join(' · ')}</span><span class="hint">"${h(x.line)}"</span><span style="flex:1"></span><button type="button" class="btn small greenbtn" data-act="nr-exam" data-key="${h(x.key)}">✓ Fill in</button><button type="button" class="btn small" data-act="nr-no" data-key="${h(x.key)}">✗</button></div>`).join('')}` : ''}</div>`; }
/* ✓ actions */
const nrRec = () => (typeof CR !== 'undefined' && CR.page === 'edit' && CR.id ? crGet('crrec', CR.id) : null);
const nrSave = (r) => { crSave(r); if (typeof crInvSync === 'function') crInvSync(r); if (window.Sync) Sync.soon(); renderAll(); };
function nrLearn(alias, p, last) { let c = nrCfg(); if (!c) { c = { id: 'nralias', cfg: 'nralias', name: 'Words used in notes', list: {}, last: {} }; touch(c); D.crcfg.push(c); } c.list = c.list || {}; c.last = c.last || {}; if (alias) c.list[alias.toLowerCase()] = [nrBase(p)]; if (last) c.last[last] = p.id; touch(c); }
function nrUse(r, m) { const R = nrResolve(r, m, NR.pick[m.key], NR.choice[m.key]); let p = R.p; if (m.unknown) { p = crProd(NR.pick[m.key]); if (!p) return false; if (NR.rem[m.key] !== false) nrLearn(m.alias, p); }
  if (!p || R.need) return false; const pbc = NR.pbc[m.key] != null ? NR.pbc[m.key] : m.pbc; if (!m.unknown && NR.pick[m.key]) nrLearn(null, p, m.al);
  const full = R.full || (m.unknown && m.mode === 'x' && m.box); const qty = m.unknown ? (m.mode === 'x' ? +m.n || 1 : +m.ml || 0) : R.qty; const as = crAskPack(p) ? (full ? 'pack' : 'dose') : (m.mode === 'x' ? undefined : 'dose');
  r.items = r.items || []; r.items.push({ id: uid('it'), prod: p.id, qty, as, mode: 'admin', route: m.rt ? (m.rt === 'IMM' ? 'Intramammary' : m.rt) : '', dose: m.mode === 'x' ? (m.unknown ? `${qty} × ${m.alias}${m.box ? ' (box)' : ''}` : R.what) : `${qty} mL${m.rt ? ' ' + m.rt : ''}`, tag: m.tag || '', bill: !pbc, pbc: !!pbc, fromNotes: true });
  r.nrDone = [...(r.nrDone || []), m.key]; return true; }
function nrAddAnimal(r, a) { const herd = (r.patients || []).find((p) => p.level === 'herd') || (r.patients || [])[0] || {}; r.patients = r.patients || [];
  r.patients.push({ id: uid('pt'), level: 'animal', vtag: a.tag, wt: a.wt || '', pid: herd.pid || null, plabel: herd.plabel || '', species: herd.species || 'cattle' }); r.nrDone = [...(r.nrDone || []), a.key]; }
const NR_EXRE = { temp: /temp/i, hr: /heart rate|^hr\b/i, rr: /resp/i, bcs: /body condition|\bbcs\b/i, wt: /^weight/i };
function nrFill(r, x) { let n = 0; (r.procs || []).forEach((pr) => { const t = crTpl(pr.tpl); if (!t) return; pr.answers = pr.answers || {};
  Object.entries(x.ex).forEach(([k, v]) => { const re = NR_EXRE[k]; const M = (t.sections || []).flatMap((s) => (s.inputs || []).filter((i) => !i.fixed && re.test((i.l || '').trim()))); let hit = M.find((i) => crShown(pr, i));
    if (!hit) return;
    if (Array.isArray(hit.opts)) { const o = hit.opts.find((o2) => String(o2).trim().startsWith(String(v))); pr.answers[hit.k] = o || String(v); } else pr.answers[hit.k] = String(v); n++;
}); });
  r.nrDone = [...(r.nrDone || []), x.key]; return n; }
document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-act^="nr-"]'); if (!el) return; e.preventDefault(); e.stopPropagation(); const r = nrRec(); if (!r || r.status === 'final') return; const a = el.dataset.act; const N = nrRead(r); const key = el.dataset.key;
  if (a === 'nr-no') { r.nrDone = [...(r.nrDone || []), key]; return nrSave(r); }
  if (a === 'nr-sw') { NR.choice[key] = NR.choice[key] === 'full' ? 'single' : 'full'; return renderAll(); }
  if (a === 'nr-use') { const m = N.meds.find((x) => x.key === key); if (m && nrUse(r, m)) { toast('✓ Added to Medications'); nrSave(r); } else toast('Choose the product (and single dose / full bottle) first'); return; }
  if (a === 'nr-ani') { const x = N.animals.find((y) => y.key === key); if (x) { nrAddAnimal(r, x); toast(`✓ Tag ${x.tag} added`); nrSave(r); } return; }
  if (a === 'nr-exam') { const x = N.exams.find((y) => y.key === key); if (x) { const n = nrFill(r, x); toast(n ? `✓ ${n} answer${n === 1 ? '' : 's'} filled in` : 'No matching question in this record\'s templates'); nrSave(r); } return; }
  if (a === 'nr-all') { let n = 0, skip = 0; N.meds.forEach((m) => { if (nrUse(r, m)) n++; else skip++; }); N.animals.forEach((x) => { nrAddAnimal(r, x); n++; }); N.exams.forEach((x) => { nrFill(r, x); n++; }); toast(`✓ ${n} added${skip ? ` — ${skip} still need a choice` : ''}`); nrSave(r); } }, true);
document.addEventListener('change', (e) => { const t = e.target; if (!t.classList) return; const k = t.dataset.key; if (!k) return;
  if (t.classList.contains('nr-pick')) { NR.pick[k] = t.value; e.stopImmediatePropagation(); renderAll(); } else if (t.classList.contains('nr-ch')) { NR.choice[k] = t.value; e.stopImmediatePropagation(); renderAll(); }
  else if (t.classList.contains('nr-pbc')) { NR.pbc[k] = t.checked; e.stopImmediatePropagation(); } else if (t.classList.contains('nr-rem')) { NR.rem[k] = t.checked; e.stopImmediatePropagation(); } }, true);
/* the panel sits at the top of the Clinical Record tab; the old "Found in the notes" box is replaced by it */
if (typeof dsSuggHtml === 'function') dsSuggHtml = function () { return ''; };
if (typeof U15_DEF !== 'undefined' && U15_DEF.rec) U15_DEF.rec.sec.fromnotes = 'proc';
if (typeof crEditHtml === 'function') crEditHtml = (function (orig) { return function (r) { const html = orig.apply(this, arguments); try { const add = nrHtml(r); if (!add) return html; const tp = document.createElement('template'); tp.innerHTML = html;
  const at = tp.content.querySelector('.cr-sec[data-sec=procs]') || tp.content.querySelector('.cr-sec[data-sec=dosecalc]'); const box = document.createElement('div'); box.innerHTML = add; if (at) at.before(box.firstElementChild); else return html;
  const out = document.createElement('div'); out.appendChild(tp.content); return out.innerHTML; } catch (e) { console.warn('from notes', e); return html; } }; })(crEditHtml);
(function () { const st = document.createElement('style'); st.textContent = '.nr-sec{border-color:#f0d9a0}.nr-card{border:1px solid var(--line,#ddd);border-radius:8px;padding:6px 8px;margin:5px 0}.nr-card select{max-width:100%}.nr-ask{margin:3px 0}'; document.head.appendChild(st); })();
if (typeof BOXES !== 'undefined') [{ k: 'nrsec', l: 'Records — From your notes', sel: '.nr-sec', txt: '.nr-sec', sample: '<div class="card nr-sec"><b>From your notes</b> — 60 mL O300 IM</div>', d: { bg: '#ffffff', fg: '#141414', bd: '#f0d9a0', bold: false } }].forEach((b) => { if (!BOXES.some((x) => x.k === b.k)) BOXES.push(b); });
window.nrRead = nrRead; window.nrResolve = nrResolve;
