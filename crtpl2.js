/* Bovitech Super App — v2.59.0: clinical record templates you can change in the app.
   · "Procedures" is now "Clinical Record" (the section, its tab and Settings → Clinical record templates).
   · Each template's headings are numbered and bold (1. Identification and signalment, 2. History…) — on the record and in the printed / PDF record,
     with the identification and signalment answer in bold.
   · ✏️ Template editor: headings (add, rename, move, delete), and under each heading pick lists (with their options), text boxes and set wording.
     Open it from Settings → Clinical records → Clinical record templates, or on a record in ✏️ Edit layout (each heading has ✏️ Edit this heading
     and ➕ Add a pick list). Changes are saved to every device straight away — no app update needed.
   · The "Travel" heading and the "Additional labour charge" question are taken out of every template (both are charged in the Visit section). */
'use strict';
/* v2.60.9: 🧪 Test features — new features ship switched off; switch one on for this device to try it, or for everyone when it's ready */
const TF_LIST = { pl2: { n: 'Pick lists — X boxes and 🩺 Choose exams', d: 'An X in an answer becomes a box to type in; Physical examination gets 🩺 Choose exams… (tick which exams to fill in); short typed answers sit on the line; *headings* in shortcuts are bold; pick lists written over two lines convert properly.' } };
function tfOn(k) { try { const all = (((D && D.settings) || {}).testFeat || {})[k]; if (all) return true; return localStorage.getItem('bvp-tf-' + k) === '1'; } catch (e) { return false; } }
window.tfOn = tfOn;

const TX_ED = () => true; // 2.59.1: everyone can change the templates
const txNewK = () => 'x' + Math.random().toString(36).slice(2, 8);
const TX_ID_RE = /identification|signalment|^id and/i;

/* ---------- 1. take "Travel" and "Additional labour charge" out of every template (once per template) ---------- */
function txMig1() { if (typeof crTpls !== 'function' || !Array.isArray(D.crcfg)) return; let n = 0;
  crTpls().forEach((t) => { if (t.mig1) return; const before = JSON.stringify(t.sections || []);
    t.sections = (t.sections || []).filter((s) => !/^travel$/i.test((s.title || '').trim())).map((s) => { const ins = (s.inputs || []).filter((i) => !/^(additional labour charge|was additional labour used)/i.test((i.l || '').trim())); return ins.length || !(s.inputs || []).length ? { ...s, inputs: ins } : null; }).filter(Boolean);
    t.mig1 = true; if (JSON.stringify(t.sections) !== before && t.from === 'ezyvet') t.edited = true; touch(t); n++; });
  if (n) { save(); if (window.Sync) Sync.soon(); } }
setTimeout(() => { try { txMig1(); } catch (e) { console.warn(e); } }, 4000); setInterval(() => { try { txMig1(); } catch (e) { } }, 120000);

/* ---------- 2. "Procedures" → "Clinical Record" ---------- */
if (typeof U15_DEF !== 'undefined' && U15_DEF.rec) { U15_DEF.rec.tabs = U15_DEF.rec.tabs.map(([id, n]) => [id, id === 'proc' ? 'Clinical Record' : n]); U15_DEF.rec.sec.dosecalc = 'proc'; }
function txTabRename() { try { const c = ((D.settings || {}).u15tabs || {}).rec; if (!c || !Array.isArray(c.tabs) || D.settings.txTabRen) return; c.tabs.forEach((x) => { if (x.n === 'Procedures') x.n = 'Clinical Record'; }); D.settings.txTabRen = true; touch(D.settings); save(); if (window.Sync) Sync.soon(); } catch (e) { } }
setTimeout(txTabRename, 4500);
if (typeof crSettingsHtml === 'function') crSettingsHtml = (function (orig) { return function () { let html = orig.apply(this, arguments); try {
  html = html.replace('<div class="card"><h3>Procedure templates</h3><div class="hint" style="margin-bottom:6px">What each procedure asks, and how it\'s charged.</div>',
    `<div class="card"><h3><span class="sp">Clinical record templates</span>${TX_ED() ? '<button class="btn small" data-act="tpx-new" type="button">➕ New template</button>' : ''}</h3><div class="hint" style="margin-bottom:6px">What each clinical record asks (headings, pick lists and their options), and how it's charged. Tap one to change it — changes go to every device straight away.</div>`); } catch (e) { } return html; }; })(crSettingsHtml);

/* ---------- 3. the record: numbered bold headings, with edit buttons in ✏️ Edit layout ---------- */
function txInpHtml(r, pr, inp) { const a = pr.answers || {};
  if (inp.fixed) return `<div class="hint cr-fixed">${h(inp.fixed)}</div>`; const v = a[inp.k] || '';
  if (inp.text || !Array.isArray(inp.opts)) return `<div class="f"><label>${h(inp.l || '')}</label><textarea data-crpr="${pr.id}" data-k="answers.${inp.k}" rows="2">${h(v)}</textarea></div>`;
  const isOther = v && !inp.opts.includes(v);
  return `<div class="f"><label>${h(inp.l || '')}</label><select data-crpr="${pr.id}" data-k="answers.${inp.k}"><option value="">Choose…</option>${inp.opts.map((o) => `<option value="${h(o)}" ${o === v ? 'selected' : ''}>${h(o)}</option>`).join('')}${inp.other ? `<option value="__other" ${isOther ? 'selected' : ''}>Other — type it</option>` : ''}</select>${v && !isOther && v.length > 38 ? `<div class="cr-optfull">${h(v)}</div>` : ''}${isOther || a['_o_' + inp.k] ? `<input data-crpr="${pr.id}" data-k="answers.${inp.k}" value="${h(isOther ? v : '')}" style="margin-top:4px" aria-label="${h(inp.l || '')} — other">` : ''}</div>`; }
/* v2.60.5: X in an answer is a box to type in ("freeze brand [__] on nearside rump"); the record prints what's typed */
const TX_XRE = /(^|[^A-Za-z])X(?=mL|[^A-Za-z]|$)/g;
function txXparts(v) { if (!tfOn('pl2')) return null; const s = String(v || ''); TX_XRE.lastIndex = 0; if (!TX_XRE.test(s)) return null; TX_XRE.lastIndex = 0; const out = []; let last = 0; let m; while ((m = TX_XRE.exec(s))) { const at = m.index + m[1].length; out.push(s.slice(last, at), 'X'); last = at + 1; } out.push(s.slice(last)); return out; }
function txXfill(pr, inp, v) { const P = txXparts(v); if (!P) return v; const a = pr.answers || {}; return P.map((p, i) => (i % 2 ? (a['_x_' + inp.k + '_' + (i - 1) / 2] || '____') : p)).join(''); }
window.txXfill = txXfill;
/* v2.60.4: compact layout — one line per row like ezyVet ("Tag: [green ▾] [no number ▾]"); lists only as wide as their answer */
function txLinesHtml(r, pr, ins) { const a = pr.answers || {}; const lines = []; let cur = null; let lastEx = null;
  const push = (html, join) => { if (join && cur) cur.push(html); else { cur = [html]; lines.push(cur); } };
  ins.forEach((inp) => {
    const ex = typeof peExamOf === 'function' ? peExamOf(pr, null, inp, ins) : null; if (ex && ex !== lastEx) { lastEx = ex; lines.push([`<div class="cx-exh">${h(tsName(ex))}</div>`]); lines[lines.length - 1].block = true; cur = null; }
    if (inp.fixed) { if (tfOn('pl2') && /^\*.+\*$/.test(inp.fixed.trim())) { lines.push([`<div class="cx-sub">${h(inp.fixed.trim().replace(/^\*|\*$/g, ''))}</div>`]); lines[lines.length - 1].block = true; cur = null; return; } push(`<span class="cx-fixed">${h(inp.fixed)}</span>`, !!inp.join); if (!inp.join) cur = null; return; }
    if (tfOn('pl2') && (inp.text || !Array.isArray(inp.opts)) && /_\d+$/.test(inp.k || '')) { /* a short typed answer from a shortcut (Weight (kg): …) sits on the line */ const lbl = inp.l || ''; push(`${!inp.join && lbl ? `<span class="cx-l">${h(lbl)}${inp.sent ? '' : ':'}</span>` : ''}<input class="cx-other cx-txt" data-crpr="${pr.id}" data-k="answers.${inp.k}" value="${h(a[inp.k] || '')}" aria-label="${h(lbl || 'Answer')}">`, !!inp.join); return; }
    if (inp.text || !Array.isArray(inp.opts)) { cur = null; lines.push([txInpHtml(r, pr, inp)]); lines[lines.length - 1].block = true; cur = null; return; }
    const v = a[inp.k] || ''; const isOther = v && !inp.opts.includes(v); const lbl = inp.l || ''; const ph = inp.join && lbl && !/\(continued\)$/.test(lbl) ? lbl : 'Select…';
    const opts = typeof peOpts === 'function' ? peOpts(pr, inp) : inp.opts; const xs = v && !isOther ? txXparts(v) : null;
    const sel = `<select class="cx-sel${v ? '' : inp.join ? ' cx-ph' : ' cx-empty'}${xs ? ' cx-mini' : ''}" data-crpr="${pr.id}" data-k="answers.${inp.k}" aria-label="${h(lbl || 'Choose')}"><option value="">${h(ph)}</option>${opts.map((o) => `<option value="${h(o)}" ${o === v ? 'selected' : ''}>${h(o)}</option>`).join('')}${inp.other ? `<option value="__other" ${isOther ? 'selected' : ''}>Other — type it</option>` : ''}</select>`;
    const oth = isOther || a['_o_' + inp.k] ? `<input class="cx-other" data-crpr="${pr.id}" data-k="answers.${inp.k}" value="${h(isOther ? v : '')}" aria-label="${h(lbl)} — other">` : '';
    const full = v && !isOther && !xs && v.length > 60 ? `<div class="cr-optfull cx-full">${h(v)}</div>` : '';
    const xb = xs ? `<span class="cx-xw">${xs.map((p, i) => (i % 2 ? `<input class="cx-x" data-crpr="${pr.id}" data-k="answers._x_${inp.k}_${(i - 1) / 2}" value="${h(a['_x_' + inp.k + '_' + (i - 1) / 2] || '')}" size="6" aria-label="Fill in">` : `<span>${h(p)}</span>`)).join('')}</span>` : '';
    const html = `${!inp.join && lbl ? `<span class="cx-l">${h(lbl)}${inp.sent ? '' : ':'}</span>` : ''}${xb}${sel}${oth}`;
    push(html, !!inp.join); if (full) { lines.push([full]); lines[lines.length - 1].block = true; cur = null; } });
  return lines.map((L) => (L.block ? L.join('') : `<div class="cx-line">${L.join(' ')}</div>`)).join(''); }
function txSecsHtml(r, pr) { const t = crTpl(pr.tpl); if (!t) return ''; let n = 0; const ed = TX_ED();
  return (t.sections || []).map((s, si) => { let ins = (s.inputs || []).filter((inp) => crShown(pr, inp)); if (typeof peSort === 'function') ins = peSort(pr, t, si, ins); const peB = typeof peBtn === 'function' ? peBtn(pr, t, si) : ''; if (!ins.length && !ed && !peB) return ''; n++;
    return `<div class="cr-tsec" data-si="${si}"><div class="cr-tsech"><b>${n}. ${h(s.title || 'Heading')}</b>${peB}${ed ? `<span class="tpx-hbtns"><button type="button" class="btn small" data-act="tpx-edit" data-id="${h(t.id)}" data-si="${si}">✏️ Edit this heading</button><button type="button" class="btn small" data-act="tpx-addpl" data-id="${h(t.id)}" data-si="${si}">➕ Add a pick list</button></span>` : ''}</div>${txLinesHtml(r, pr, ins)}</div>`; }).join('')
    + (ed ? `<div class="tpx-hbtns tpx-tplbtns"><button type="button" class="btn small" data-act="tpx-edit" data-id="${h(t.id)}">✏️ Edit this template</button><button type="button" class="btn small" data-act="tpx-addsec" data-id="${h(t.id)}">➕ Add a heading</button></div>` : ''); }
/* swap the plain list of questions for the numbered headings (the questions sit between "Done by"/patient choices and the procedure notes) */
if (typeof crProcHtml === 'function') crProcHtml = (function (orig) { return function (r, pr) { const html = orig.apply(this, arguments); if (!html || !r || !pr) return html; try {
  const t = crTpl(pr.tpl); if (!t) return html; const tp = document.createElement('template'); tp.innerHTML = html; const card = tp.content.querySelector('.cr-proc'); if (!card) return html;
  const keys = new Set((t.sections || []).flatMap((s) => s.inputs || []).map((i) => 'answers.' + i.k));
  const qs = [...card.querySelectorAll(':scope > .f, :scope > .cr-fixed')].filter((el) => el.classList.contains('cr-fixed') || [...el.querySelectorAll('[data-k]')].some((x) => keys.has(x.dataset.k)));
  const box = document.createElement('div'); box.className = 'cr-tsecs'; box.innerHTML = txSecsHtml(r, pr);
  if (qs.length) { qs[0].before(box); qs.forEach((x) => x.remove()); } else { const nt = [...card.querySelectorAll(':scope > .f')].find((el) => el.querySelector('[data-k=notes]')); if (nt) nt.before(box); else card.appendChild(box); }
  const out = document.createElement('div'); out.appendChild(tp.content); return out.innerHTML; } catch (e) { console.warn('headings', e); return html; } }; })(crProcHtml);

/* "Procedures" → "Clinical Record" on the record page */
if (typeof crEditHtml === 'function') crEditHtml = (function (orig) { return function (r) { const html = orig.apply(this, arguments); try { if (!r) return html; const tp = document.createElement('template'); tp.innerHTML = html;
  const ps = tp.content.querySelector('.cr-sec[data-sec=procs] > h3'); if (ps) { const sp = ps.querySelector('.sp'); const tn = sp || ps; [...tn.childNodes].forEach((n) => { if (n.nodeType === 3 && /Procedures/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace('Procedures', 'Clinical Record'); }); }
  const add = tp.content.querySelector('#cr-addproc option[value=""]'); if (add) add.textContent = '➕ Add a clinical record template…';
  tp.content.querySelectorAll('.cr-sec[data-sec=procs] > .hint').forEach((x) => { if (/^No procedures yet/.test(x.textContent)) x.textContent = 'Nothing added yet — choose a template below.'; });
  const out = document.createElement('div'); out.appendChild(tp.content); return out.innerHTML; } catch (e) { return html; } }; })(crEditHtml);

/* ---------- 4. the printed / PDF record: numbered bold headings, the identification and signalment answer in bold ---------- */
function txProcDoc(r, pr) { const t = crTpl(pr.tpl); if (!t) return ''; const a = pr.answers || {}; const S2 = []; // [{title, lines:[{l, v, fixed}], bold}]
  const ap = typeof u8ApText === 'function' ? u8ApText(pr) : ''; if (ap) { const L = ap.split('\n').slice(1).filter(Boolean); if (L.length) S2.push({ title: 'Identification and signalment', id: true, lines: L.map((x) => ({ v: x })) }); }
  (t.sections || []).forEach((sec) => { const ls = []; let any = false; let lastPe = null; (typeof peSort === 'function' ? peSort(pr, t, (t.sections || []).indexOf(sec), sec.inputs || []) : (sec.inputs || [])).forEach((inp) => { if (inp.show && !crShown(pr, inp)) return; if (inp.fixed) { if (tfOn('pl2') && /^\*.+\*$/.test(inp.fixed.trim())) { ls.push({ v: inp.fixed.trim().replace(/^\*|\*$/g, ''), sub: true, fixed: true }); return; } if (inp.join && ls.length && any) ls[ls.length - 1].v += ' ' + inp.fixed; else ls.push({ v: inp.fixed, fixed: true }); return; } let v = a[inp.k]; if (v == null || v === '' || (inp.br && inp.br.includes(v))) return; any = true; v = txXfill(pr, inp, v); const ex = typeof peExamOf === 'function' ? peExamOf(pr, sec, inp) : null; if (ex && ex !== lastPe) { lastPe = ex; ls.push({ v: tsName(ex), sub: true }); } if (inp.join && ls.length && !ls[ls.length - 1].fixed) ls[ls.length - 1].v += ' ' + v; else ls.push({ l: inp.l, v, sent: inp.sent }); });
    if (!any) return; const isId = TX_ID_RE.test(sec.title || ''); const ex = isId && S2.find((x) => x.id); if (ex) ex.lines.push(...ls); else S2.push({ title: sec.title, id: isId, lines: ls }); });
  if (t.quick === 'pd') { const c = crPdSummary(pr); if (c.n) S2.push({ title: 'Results', lines: [{ v: `${c.n} examined — ${c.P + c.H} pregnant${c.H ? ` (${c.H} heavy)` : ''}${c.early || c.late ? ` (early ${c.early}, late ${c.late})` : ''}, ${c.NDP} not detectably pregnant${c.R ? `, ${c.R} recheck` : ''}.` }] }); }
  if (pr.notes) S2.push({ title: 'Notes', lines: [{ v: pr.notes, rich: true }] });
  return S2.map((s, i) => `<p class="rh" style="margin:10px 0 2px"><b>${i + 1}. ${h(s.title)}</b></p>${s.lines.map((x) => { const val = x.rich && typeof rtDoc === 'function' ? rtDoc(x.v) : h(x.v); if (x.sub) return `<div style="margin-top:4px"><b><i>${h(x.v)}</i></b></div>`; return `<div>${x.l ? h(x.l) + (x.sent ? ' ' : ': ') : ''}${s.id && !x.fixed ? `<b>${val}</b>` : val}</div>`; }).join('')}`).join(''); }
if (typeof crRecordDoc === 'function') crRecordDoc = (function (orig) { return function (r) { let html = orig.apply(this, arguments); try {
  (r.procs || []).forEach((pr) => { const txt = crProcText(r, pr); const old = typeof rtDoc === 'function' ? rtDoc(txt) : h(txt); const nw = txProcDoc(r, pr); const k = `<div class="rtdoc">${old}</div>`; const i = html.indexOf(k); if (i >= 0 && nw) html = html.slice(0, i) + `<div class="rtdoc">${nw}</div>` + html.slice(i + k.length); }); } catch (e) { console.warn(e); } return html; }; })(crRecordDoc);

/* ---------- 5. the template editor ---------- */
let TXE = null; // { t: working copy, focus }
const txTypeOf = (inp) => (inp.fixed != null && !inp.opts ? 'fixed' : Array.isArray(inp.opts) && !inp.text ? 'opts' : 'text');
function txQHtml(si, qi, inp) { const ty = txTypeOf(inp);
  return `<div class="tpx-q" data-si="${si}" data-qi="${qi}"><div class="cr-row" style="gap:6px;flex-wrap:wrap"><select class="tpx-type" data-si="${si}" data-qi="${qi}" aria-label="What kind of question">${[['opts', 'Pick list'], ['text', 'Text box'], ['fixed', 'Set wording']].map(([v, l]) => `<option value="${v}" ${v === ty ? 'selected' : ''}>${l}</option>`).join('')}</select>
    ${ty === 'fixed' ? '<span class="hint" style="flex:1">Wording that is always written in the record</span>' : `<input class="tpx-l" data-si="${si}" data-qi="${qi}" value="${h(inp.l || '')}" aria-label="Question" style="flex:1;min-width:160px">`}
    <button type="button" class="btn small" data-act="tpx-qmv" data-si="${si}" data-qi="${qi}" data-d="-1" aria-label="Move up">↑</button><button type="button" class="btn small" data-act="tpx-qmv" data-si="${si}" data-qi="${qi}" data-d="1" aria-label="Move down">↓</button><button type="button" class="btn small" data-act="tpx-qdel" data-si="${si}" data-qi="${qi}" aria-label="Delete this question">🗑️</button></div>
    ${ty === 'opts' ? `<div class="tpx-opts">${(inp.opts || []).map((o, oi) => `<div class="cr-row" style="gap:6px;margin:3px 0"><span class="hint" style="min-width:22px">${oi + 1}.</span><input class="tpx-o" data-si="${si}" data-qi="${qi}" data-oi="${oi}" value="${h(o)}" aria-label="Option ${oi + 1}" style="flex:1"><button type="button" class="btn small" data-act="tpx-omv" data-si="${si}" data-qi="${qi}" data-oi="${oi}" data-d="-1" aria-label="Move up">↑</button><button type="button" class="btn small" data-act="tpx-omv" data-si="${si}" data-qi="${qi}" data-oi="${oi}" data-d="1" aria-label="Move down">↓</button><button type="button" class="btn small" data-act="tpx-odel" data-si="${si}" data-qi="${qi}" data-oi="${oi}" aria-label="Delete this option">🗑️</button></div>`).join('')}
      <div class="cr-row" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn small" data-act="tpx-oadd" data-si="${si}" data-qi="${qi}">➕ Add option</button><label class="bk-radio"><input type="checkbox" class="tpx-other" data-si="${si}" data-qi="${qi}" ${inp.other ? 'checked' : ''}> Allow "Other — type it"</label></div></div>`
      : ty === 'fixed' ? `<textarea class="tpx-f" data-si="${si}" data-qi="${qi}" rows="2" aria-label="Set wording">${h(inp.fixed || '')}</textarea>` : '<div class="hint">A box to type the answer in.</div>'}</div>`; }
function txBodyHtml() { const t = TXE.t; const sp = t.species || [];
  return `<div class="grid2"><div class="f"><label for="tpx-name">Template name</label><input id="tpx-name" value="${h(t.name || '')}"></div><div class="f"><label for="tpx-who">Who finalises</label><select id="tpx-who"><option value="vet" ${t.who !== 'tech' ? 'selected' : ''}>Vets only</option><option value="tech" ${t.who === 'tech' ? 'selected' : ''}>Vets or techs</option></select></div></div>
  <div class="f"><label>Species</label><div class="cr-chks"><label class="bk-radio"><input type="checkbox" class="tpx-sp" value="cattle" ${!sp.length || sp.includes('cattle') ? 'checked' : ''}> Cattle</label><label class="bk-radio"><input type="checkbox" class="tpx-sp" value="sheep" ${!sp.length || sp.includes('sheep') ? 'checked' : ''}> Sheep</label></div></div>
  ${(t.sections || []).map((s, si) => `<div class="card tpx-sec${TXE.focus === si ? ' tpx-focus' : ''}" data-si="${si}"><div class="cr-row" style="gap:6px;flex-wrap:wrap"><b style="font-size:16px">${si + 1}.</b><input class="tpx-title" data-si="${si}" value="${h(s.title || '')}" aria-label="Heading ${si + 1}" style="flex:1;min-width:160px;font-weight:700">
      <button type="button" class="btn small" data-act="tpx-smv" data-si="${si}" data-d="-99" aria-label="To the top">⤒</button><button type="button" class="btn small" data-act="tpx-smv" data-si="${si}" data-d="-1" aria-label="Move up">↑</button><button type="button" class="btn small" data-act="tpx-smv" data-si="${si}" data-d="1" aria-label="Move down">↓</button><button type="button" class="btn small" data-act="tpx-smv" data-si="${si}" data-d="99" aria-label="To the bottom">⤓</button><button type="button" class="btn small" data-act="tpx-sdel" data-si="${si}" aria-label="Delete this heading">🗑️</button></div>
    ${(s.inputs || []).map((inp, qi) => txQHtml(si, qi, inp)).join('') || '<div class="hint">Nothing under this heading yet.</div>'}
    <div class="actions"><button type="button" class="btn small" data-act="tpx-qadd" data-si="${si}" data-ty="opts">➕ Add a pick list</button><button type="button" class="btn small" data-act="tpx-qadd" data-si="${si}" data-ty="text">➕ Add a text box</button><button type="button" class="btn small" data-act="tpx-qadd" data-si="${si}" data-ty="fixed">➕ Add set wording</button></div></div>`).join('')}
  <div class="actions"><button type="button" class="btn" data-act="tpx-sadd">➕ Add a heading</button></div>
  <div class="hint" style="margin:6px 0">Charging and the crush quick entry come with the template.${t.from === 'ezyvet' ? ' Brought over from ezyVet.' : ''} Answers already given on records are kept, even if a question is deleted here.</div>
  ${typeof discHtml === 'function' ? `<div id="tpx-disc">${discHtml(t.disc, 'this procedure (its charges on the invoice)')}</div>` : ''}
  ${t.id && crCfg(t.id) ? `<div class="actions" style="margin-top:10px"><button type="button" class="btn small" data-act="tpx-copy">📄 Make a copy of this template</button><button type="button" class="btn small" data-act="tpx-gone" style="color:var(--red)">🗑️ Delete this template</button></div>` : ''}`; }
function txRead() { const b = document.getElementById('tpx-body'); if (!b || !TXE) return; const t = TXE.t;
  const nm = b.querySelector('#tpx-name'); if (nm) t.name = nm.value.trim() || t.name; const who = b.querySelector('#tpx-who'); if (who) t.who = who.value;
  if (b.querySelector('.tpx-sp')) t.species = [...b.querySelectorAll('.tpx-sp:checked')].map((x) => x.value);
  b.querySelectorAll('.tpx-title').forEach((x) => { const s = t.sections[+x.dataset.si]; if (s) s.title = x.value; });
  b.querySelectorAll('.tpx-l').forEach((x) => { const q = (t.sections[+x.dataset.si] || {}).inputs; if (q && q[+x.dataset.qi]) q[+x.dataset.qi].l = x.value; });
  b.querySelectorAll('.tpx-f').forEach((x) => { const q = (t.sections[+x.dataset.si] || {}).inputs; if (q && q[+x.dataset.qi]) q[+x.dataset.qi].fixed = x.value; });
  b.querySelectorAll('.tpx-o').forEach((x) => { const q = (t.sections[+x.dataset.si] || {}).inputs; const inp = q && q[+x.dataset.qi]; if (inp && inp.opts) inp.opts[+x.dataset.oi] = x.value; });
  b.querySelectorAll('.tpx-other').forEach((x) => { const q = (t.sections[+x.dataset.si] || {}).inputs; const inp = q && q[+x.dataset.qi]; if (inp) { if (x.checked) inp.other = true; else delete inp.other; } });
  const dz = document.getElementById('tpx-disc'); if (dz && typeof discRead === 'function') { try { t.disc = discRead(dz); } catch (e) { } } }
function txDraw(focusSel) { const b = document.getElementById('tpx-body'); if (!b) return; const y = b.closest('.sheet') ? b.closest('.sheet').scrollTop : 0; b.innerHTML = txBodyHtml(); const sh = b.closest('.sheet'); if (sh) sh.scrollTop = y;
  if (focusSel) { const el = b.querySelector(focusSel); if (el) { el.scrollIntoView({ block: 'center' }); try { el.focus(); } catch (e) { } } } }
function txSetType(inp, ty) { if (ty === 'opts') { delete inp.text; delete inp.fixed; delete inp.ezy; if (!Array.isArray(inp.opts) || !inp.opts.length) inp.opts = ['']; inp.other = inp.other !== false; }
  else if (ty === 'text') { delete inp.opts; delete inp.fixed; delete inp.other; inp.text = true; } else { delete inp.opts; delete inp.text; delete inp.other; inp.fixed = inp.fixed || inp.l || ''; inp.l = ''; } }
function txOpen(t0, o) { if (!t0) return; if (t0.id && typeof crTplRaw === 'function' && crTplRaw(t0.id)) t0 = crTplRaw(t0.id); if (!TX_ED()) { return; } o = o || {};
  const t = bkClone(t0); t.sections = (t.sections || []).map((s) => ({ ...s, inputs: (s.inputs || []).map((i) => ({ ...i, opts: Array.isArray(i.opts) ? [...i.opts] : i.opts })) }));
  /* conditional questions remember which option shows them, so reordering options doesn't break them */
  const all = t.sections.flatMap((s) => s.inputs); all.forEach((i) => { if (i.show) { const src = all.find((x) => x.k === i.show.k); i._showOpt = src && src.opts ? src.opts[i.show.i] : null; } });
  TXE = { t, focus: o.si != null ? +o.si : null, isNew: !!o.isNew };
  if (o.addSec) { t.sections.push({ title: '', inputs: [] }); TXE.focus = t.sections.length - 1; }
  if (o.addPick && o.si != null && t.sections[+o.si]) t.sections[+o.si].inputs.push({ k: txNewK(), l: '', opts: [''], other: true });
  openSheet(o.isNew ? 'New clinical record template' : '✏️ ' + (t.name || 'Template'), '<div id="tpx-body"></div>', async () => {
    txRead(); const x = TXE.t; if (!(x.name || '').trim()) { toast('Give the template a name'); return false; }
    x.sections = x.sections.map((s) => ({ ...s, title: (s.title || '').trim() || 'Heading', inputs: s.inputs.map((i) => { const n = { ...i }; if (Array.isArray(n.opts)) n.opts = n.opts.map((v) => String(v).trim()).filter(Boolean); if (n.l != null) n.l = String(n.l).trim(); return n; }).filter((i) => !(Array.isArray(i.opts) && !i.opts.length && !i.other) && !(i.fixed != null && !i.opts && !String(i.fixed).trim())) }));
    const all2 = x.sections.flatMap((s) => s.inputs); all2.forEach((i) => { if (i._showOpt !== undefined) { const src = all2.find((y) => y.k === (i.show || {}).k); const ix = src && src.opts ? src.opts.indexOf(i._showOpt) : -1; if (ix >= 0) i.show = { k: i.show.k, i: ix }; else delete i.show; delete i._showOpt; } });
    if (x.from === 'ezyvet') x.edited = true; x.mig1 = true; delete x.draft;
    const ex = x.id && crCfg(x.id); if (ex) { Object.keys(ex).forEach((k) => { if (!k.startsWith('_') && !(k in x)) delete ex[k]; }); Object.assign(ex, x); touch(ex); } else { x.id = 'tpl:u' + Math.random().toString(36).slice(2, 9); x.cfg = 'tpl'; x.order = x.order || 55; touch(x); D.crcfg.push(x); }
    NEXT_LOG_LABEL = `Template "${x.name}" changed`; save(); if (window.Sync) Sync.soon(); toast(`✓ "${x.name}" saved — every device has it now`); TXE = null; setTimeout(renderAll, 0); return true; });
  txDraw(o.addPick ? `.tpx-sec[data-si="${o.si}"] .tpx-q:last-of-type .tpx-l` : o.addSec ? `.tpx-sec[data-si="${TXE.focus}"] .tpx-title` : TXE.focus != null ? `.tpx-sec[data-si="${TXE.focus}"]` : null); }
crTplOpen = function (t) { txOpen(t); }; window.crTplOpen = crTplOpen; window.txOpen = txOpen;

document.addEventListener('change', (e) => { const el = e.target; if (!TXE || !el.classList || !el.classList.contains('tpx-type')) return; txRead(); const inp = ((TXE.t.sections[+el.dataset.si] || {}).inputs || [])[+el.dataset.qi]; if (!inp) return; txSetType(inp, el.value); txDraw(`.tpx-q[data-si="${el.dataset.si}"][data-qi="${el.dataset.qi}"] input, .tpx-q[data-si="${el.dataset.si}"][data-qi="${el.dataset.qi}"] textarea`); });
document.addEventListener('click', async (e) => { const el = e.target.closest && e.target.closest('[data-act^="tpx-"]'); if (!el) return; const a = el.dataset.act;
  if (a === 'tpx-edit' || a === 'tpx-addpl' || a === 'tpx-addsec') { e.preventDefault(); e.stopPropagation(); const t = crTpl(el.dataset.id); if (!t) return; txOpen(t, { si: el.dataset.si != null ? +el.dataset.si : null, addPick: a === 'tpx-addpl', addSec: a === 'tpx-addsec' }); return; }
  if (a === 'tpx-new') { e.preventDefault(); e.stopPropagation(); txOpen({ name: '', who: 'vet', species: [], charge: { hour: 'p-vet-hour' }, sections: [{ title: 'Identification and signalment', inputs: [{ k: txNewK(), l: 'Identification and signalment', text: true }] }, { title: 'History', inputs: [] }] }, { isNew: true, si: 1 }); return; }
  if (!TXE || !el.closest('#tpx-body')) return; e.preventDefault(); e.stopPropagation(); txRead(); const t = TXE.t; const si = +el.dataset.si, qi = +el.dataset.qi, oi = +el.dataset.oi, d = +el.dataset.d; const sec = t.sections[si]; const q = sec && sec.inputs[qi];
  const mv = (L, i, dd) => { const j = dd <= -99 ? 0 : dd >= 99 ? L.length - 1 : i + dd; if (j < 0 || j >= L.length || j === i) return false; const [x] = L.splice(i, 1); L.splice(j, 0, x); return j; };
  if (a === 'tpx-sadd') { t.sections.push({ title: '', inputs: [] }); TXE.focus = t.sections.length - 1; return txDraw(`.tpx-sec[data-si="${TXE.focus}"] .tpx-title`); }
  if (a === 'tpx-smv') { const j = mv(t.sections, si, d); if (j !== false) { TXE.focus = j; txDraw(`.tpx-sec[data-si="${j}"]`); } return; }
  if (a === 'tpx-sdel') { if (sec.inputs.length && !(await ask(`Delete the heading "${sec.title || 'Heading'}" and the ${sec.inputs.length} question${sec.inputs.length === 1 ? '' : 's'} under it?`, 'Delete'))) return; t.sections.splice(si, 1); TXE.focus = null; return txDraw(); }
  if (a === 'tpx-qadd') { const n = { k: txNewK(), l: '' }; txSetType(n, el.dataset.ty); if (el.dataset.ty === 'fixed') n.fixed = ''; sec.inputs.push(n); TXE.focus = si; return txDraw(`.tpx-q[data-si="${si}"][data-qi="${sec.inputs.length - 1}"] ${el.dataset.ty === 'fixed' ? 'textarea' : '.tpx-l'}`); }
  if (a === 'tpx-qmv') { const j = mv(sec.inputs, qi, d); if (j !== false) txDraw(`.tpx-q[data-si="${si}"][data-qi="${j}"]`); return; }
  if (a === 'tpx-qdel') { if (!(await ask(`Delete "${q.l || (q.fixed ? 'this set wording' : 'this question')}"?`, 'Delete'))) return; sec.inputs.splice(qi, 1); return txDraw(`.tpx-sec[data-si="${si}"]`); }
  if (a === 'tpx-oadd') { q.opts = q.opts || []; q.opts.push(''); return txDraw(`.tpx-o[data-si="${si}"][data-qi="${qi}"][data-oi="${q.opts.length - 1}"]`); }
  if (a === 'tpx-omv') { const j = mv(q.opts, oi, d); if (j !== false) txDraw(`.tpx-o[data-si="${si}"][data-qi="${qi}"][data-oi="${j}"]`); return; }
  if (a === 'tpx-odel') { q.opts.splice(oi, 1); return txDraw(`.tpx-q[data-si="${si}"][data-qi="${qi}"] [data-act=tpx-oadd]`); }
  if (a === 'tpx-copy') { const c = bkClone(t); delete c.id; delete c.ezyId; delete c.from; delete c.edited; Object.keys(c).filter((k) => k.startsWith('_')).forEach((k) => delete c[k]); c.name = (t.name || 'Template') + ' (copy)'; closeSheet(); setTimeout(() => txOpen(c, { isNew: true }), 0); return; }
  if (a === 'tpx-gone') { if (!(await ask(`Delete the template "${t.name}"? Records that already use it keep their answers.`, 'Delete'))) return; const ex = crCfg(t.id); if (ex) { ex.gone = true; touch(ex); save(); if (window.Sync) Sync.soon(); } TXE = null; closeSheet(); toast('Template deleted'); renderAll(); } }, true);

(function () { const st = document.createElement('style'); st.textContent = '.cr-tsec{margin:8px 0 4px}.cr-tsech{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:10px 0 4px;font-size:15px}.cr-tsech>b{flex:1;min-width:150px}.tpx-hbtns{display:none;gap:6px;flex-wrap:wrap}.cr-edit.lay-on .tpx-hbtns{display:inline-flex}.tpx-tplbtns{margin:8px 0}.tpx-sec{margin:10px 0}.tpx-sec.tpx-focus{outline:2px solid var(--acc,#2f7a55)}.tpx-q{border-left:3px solid var(--line,#ddd);padding:6px 0 6px 8px;margin:8px 0}.tpx-opts{margin:4px 0 0 4px}'; document.head.appendChild(st); })();

/* compact lists: as wide as the answer (browsers without field-sizing get measured), focus kept after a choice, TAB opens the next list */
const CX = { k: null };
function cxSize() { const fs = window.CSS && CSS.supports && CSS.supports('field-sizing', 'content'); if (fs) return; const cv = cxSize.c || (cxSize.c = document.createElement('canvas')); const g = cv.getContext('2d');
  document.querySelectorAll('select.cx-sel').forEach((s) => { const cs = getComputedStyle(s); g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; const t = (s.options[s.selectedIndex] || {}).text || ''; s.style.width = Math.min(s.parentElement ? s.parentElement.clientWidth : 9999, Math.ceil(g.measureText(t).width) + 34) + 'px'; }); }
const cxStops = () => [...document.querySelectorAll('.cr-edit .cr-tsecs select.cx-sel, .cr-edit .cr-tsecs textarea, .cr-edit .cr-tsecs input.cx-other, .cr-edit .cr-tsecs input.cx-x')].filter((x) => !x.disabled && x.offsetParent !== null);
function cxRestore() { cxSize(); if (!CX.k) return; const [pid, k] = CX.k; CX.k = null; const el = document.querySelector(`.cr-tsecs [data-crpr="${CSS.escape(pid)}"][data-k="${CSS.escape(k)}"]`); if (el && document.activeElement !== el) { try { el.focus({ preventScroll: true }); } catch (e) { } } }
document.addEventListener('change', (e) => { const t = e.target; if (t.classList && (t.classList.contains('cx-sel') || t.classList.contains('cx-other') || t.classList.contains('cx-x'))) CX.k = [t.dataset.crpr, t.dataset.k]; }, true);
if (typeof renderAll === 'function') renderAll = (function (orig) { return function () { const r = orig.apply(this, arguments); try { cxRestore(); } catch (e) { } return r; }; })(renderAll);
document.addEventListener('keydown', (e) => { if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return; const t = e.target; if (!t || !t.closest || !t.closest('.cr-edit .cr-tsecs')) return; const L = cxStops(); const i = L.indexOf(t); if (i < 0) return;
  const nx = L[i + (e.shiftKey ? -1 : 1)]; if (!nx) return; e.preventDefault(); nx.focus(); nx.scrollIntoView({ block: 'nearest' }); if (nx.tagName === 'SELECT' && typeof nx.showPicker === 'function') { try { nx.showPicker(); } catch (x) { } } }, true);
new MutationObserver(() => { clearTimeout(cxSize.t); cxSize.t = setTimeout(cxSize, 80); }).observe(document.documentElement, { childList: true, subtree: true });
(function () { const st = document.createElement('style'); st.textContent = '.cx-line{display:flex;flex-wrap:wrap;align-items:center;gap:2px 6px;margin:2px 0;font-size:14px;line-height:1.5}.cx-l{color:var(--ink,#141414)}'
  + '.cr-tsecs select.cx-sel{width:auto;min-width:0;max-width:100%;field-sizing:content;padding:1px 22px 1px 6px;margin:0;border:1px solid transparent;border-radius:6px;background-color:transparent;font-size:14px;font-weight:600;color:var(--ink,#141414);background-position:right 4px center;text-overflow:ellipsis}'
  + '.cr-tsecs select.cx-sel.cx-empty{color:#1a5fb4;font-weight:400}.cr-tsecs select.cx-sel.cx-ph{color:#888;font-weight:400;font-style:italic}.cr-tsecs select.cx-sel:hover,.cr-tsecs select.cx-sel:focus{border-color:var(--acc,#2f7a55);background-color:var(--card,#fff)}'
  + '.cr-tsecs input.cx-other.cx-txt{min-width:70px;max-width:160px;border:0;border-bottom:1.5px solid var(--acc,#2f7a55);border-radius:0;background:transparent}.cr-tsecs input.cx-other{width:auto;min-width:120px;padding:2px 6px;font-size:14px}.cx-fixed{color:var(--ink,#141414)}.cx-full{margin:0 0 4px 10px}.cx-xw{display:inline-flex;flex-wrap:wrap;align-items:center;gap:3px;font-weight:600}.cr-tsecs input.cx-x{width:auto;min-width:50px;padding:1px 4px;font-size:14px;border:0;border-bottom:1.5px solid var(--acc,#2f7a55);border-radius:0;background:transparent}.cr-tsecs select.cx-sel.cx-mini{width:30px!important;color:transparent;padding-right:18px}.cr-tsecs select.cx-sel.cx-mini option{color:#141414}.cx-sub{font-weight:700;font-style:italic;margin:6px 0 1px}.cx-exh{font-weight:700;margin:8px 0 2px;padding-top:4px;border-top:1px dashed var(--line,#ddd)}.pe-btn{margin-left:6px}.cr-tsec .cr-tsech{margin:12px 0 2px}'
  + 'html[data-theme=dark] .cr-tsecs select.cx-sel.cx-empty{color:#7fb2f0}'; document.head.appendChild(st); })();
if (typeof SETUP !== 'undefined' && typeof U8_TRY !== 'undefined') [
  ['chk2604-compact', 'Check: compact pick lists and TAB', 'Open a record → Clinical Record tab: each heading is one line per row like ezyVet (Tag: [Select…] [What number?]). Click the first list, choose an answer, press TAB — the next list opens. TAB carries on into the next heading; Shift+TAB goes back. Settings → ⌨️ Shortcuts → Find a shortcut now hides the ones that don\'t match.', 'u13:rec'],
].forEach(([id, t, tryIt, go]) => { U8_TRY[id] = tryIt; U8_TO[id] = go; if (SETUP.some((x) => x.id === id)) return; SETUP.push({ id, t, steps: [tryIt, `<button type="button" class="btn small" data-act="u8-go" data-go="${go}">➡️ Take me there</button>`, 'If it does what you want, tick <b>✓ Done</b>. If not, tell Claude what\'s wrong.'] }); });

/* Settings → Clinical records → 🧪 Test features */
function tfCard() { const all = ((D.settings || {}).testFeat) || {}; const ed = TX_ED();
  return `<div class="card"><h3>🧪 Test features</h3><div class="hint" style="margin-bottom:6px">New features arrive switched off. Switch one on <b>for this device</b> to try it — nobody else sees it. When it's ready, switch it on <b>for everyone</b>.</div>${Object.entries(TF_LIST).map(([k, f]) => { const me = localStorage.getItem('bvp-tf-' + k) === '1';
    return `<div class="kv" style="align-items:flex-start"><div class="v"><b>${h(f.n)}</b>${all[k] ? ' <span class="bk-pill">On for everyone</span>' : ''}<br><span class="hint">${h(f.d)}</span><div class="cr-chks" style="margin-top:4px"><label class="bk-radio"><input type="checkbox" data-tf="${k}" data-scope="me" ${me || all[k] ? 'checked' : ''} ${all[k] ? 'disabled' : ''}> On for this device</label>${ed ? `<label class="bk-radio"><input type="checkbox" data-tf="${k}" data-scope="all" ${all[k] ? 'checked' : ''}> On for everyone</label>` : ''}</div></div></div>`; }).join('')}</div>`; }
if (typeof crSettingsHtml === 'function') crSettingsHtml = (function (orig) { return function () { const html = orig.apply(this, arguments); try { const w = '<div class="cr-setwrap" data-tab="records">'; return html.includes(w) ? html.replace(w, w + tfCard()) : tfCard() + html; } catch (e) { return html; } }; })(crSettingsHtml);
document.addEventListener('change', async (e) => { const t = e.target; if (!t.dataset || !t.dataset.tf) return; e.stopImmediatePropagation(); const k = t.dataset.tf;
  if (t.dataset.scope === 'me') { try { localStorage.setItem('bvp-tf-' + k, t.checked ? '1' : '0'); } catch (x) { } toast(t.checked ? '🧪 On for this device' : 'Off for this device'); }
  else { if (t.checked && !(await ask(`Switch "${TF_LIST[k].n}" on for everyone?`, 'Yes — everyone'))) { t.checked = false; return; } D.settings.testFeat = { ...(D.settings.testFeat || {}), [k]: t.checked }; touch(D.settings); save(); if (window.Sync) Sync.soon(); toast(t.checked ? '🧪 On for everyone' : 'Off for everyone (devices switched on still have it)'); }
  if (typeof TS_X !== 'undefined') TS_X.clear(); renderAll(); }, true);
