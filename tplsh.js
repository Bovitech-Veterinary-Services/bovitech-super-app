/* Bovitech Super App — v2.59.2: ezyVet shortcuts → pick lists in the clinical record templates.
   In ezyVet a box like -IDSIG opens a set of pick lists (#INPUT#[Tag:/black/blue/…/ ]). Here each of those becomes its own pick list
   under the template's heading, with "Other — type it" when ezyVet allowed typing your own.
   · Settings → Clinical records → Clinical record templates → ⌨️ Turn ezyVet shortcut boxes into pick lists: every template at once
     (uses the shortcuts in Settings → Clinical records → ⌨️ Shortcuts).
   · In the template editor, each heading has ⌨️ Add pick lists from a shortcut: choose a shortcut, or paste ezyVet's #INPUT#[…] text.
   · In the printed record, follow-on answers (ezyVet's 'What number?', '-' after Age, 'another colour?', 'Crossbred?') go on the same line. */
'use strict';
const TS_RX = /#INPUT#\[([^\]]*)\]/g;
/* the wording of a nested shortcut used as an answer (only when it has no pick lists of its own) */
function tsAns(a) { const sc = typeof shFind === 'function' ? shFind(a) : null; if (!sc) return a; const t = String(shList()[sc] || ''); return /#INPUT#/.test(t) ? a : (typeof shClean === 'function' ? shClean(t) : t).replace(/\s+/g, ' ').trim() || a; }
function tsBuild(text, base) { // ezyVet shortcut text → template inputs
  const out = []; let n = 0; const key = () => `${base || 'sc'}_${++n}_${Math.random().toString(36).slice(2, 5)}`;
  String(text || '').replace(/\r\n?/g, '\n').split('\n').forEach((line) => { let last = 0; let m; TS_RX.lastIndex = 0; let any = false;
    while ((m = TS_RX.exec(line))) { any = true; const lead = line.slice(last, m.index).trim(); last = m.index + m[0].length;
      const P = m[1].split('/'); const rawQ = (P.shift() || '').trim(); const own = P.some((x) => !x.trim()); const opts = P.map((x) => x.trim()).filter(Boolean).map(tsAns);
      const quoted = /^['‘’"].*['‘’"]$/.test(rawQ); const q = rawQ.replace(/^['‘’"]+|['‘’"]+$/g, '').replace(/:\s*$/, '').trim();
      const inp = { k: key(), opts, other: own || !opts.length }; if (!opts.length) { delete inp.opts; delete inp.other; inp.text = true; }
      if (lead && !/^[-–:,.]+$/.test(lead)) { const L = lead.replace(/:\s*$/, '').trim(); if (/:\s*$/.test(lead) || !out.length) inp.l = L || q; else { out.push({ k: key(), l: '', fixed: lead }); inp.l = q; } }
      else if (quoted || q === '-' || q === '' || (/\?$/.test(q) && out.length && !/:$/.test(rawQ))) { const prev = [...out].reverse().find((x) => !x.fixed); inp.l = q && q !== '-' ? q : prev ? `${prev.l} (continued)` : 'Answer'; if (out.length) inp.join = true; }
      else inp.l = q;
      out.push(inp); }
    const tail = line.slice(last).trim(); if (!any) { if (tail) out.push({ k: key(), l: '', fixed: tail }); } else if (tail && tail.length > 2) out.push({ k: key(), l: '', fixed: tail }); });
  return out; }
/* a template box that came from an ezyVet shortcut → its pick lists (null if the shortcut isn't in the app) */
function tsExpand(inp) { if (!inp || !inp.ezy || !inp.ezy.length || typeof shList !== 'function') return null; const L = []; for (const code of inp.ezy) { const sc = shFind('-' + code) || shFind(code); if (!sc) return null; const t = shList()[sc]; if (!/#INPUT#/.test(t || '')) { L.push({ k: inp.k + '_' + L.length, l: '', fixed: shClean(t) }); continue; } L.push(...tsBuild(t, inp.k)); }
  if (L[0] && !L[0].join && inp.l && inp.ezy.length === 1 && L.length > 1) L[0].first = inp.l; return L; }
function tsAllRun(dry) { const miss = {}; let boxes = 0, tpls = 0;
  crTpls().forEach((t) => { let ch = false; (t.sections || []).forEach((s) => { const out = []; (s.inputs || []).forEach((i) => { if (i.ezy && i.ezy.length && (i.text || !i.opts)) { const L = tsExpand(i); if (L) { out.push(...L.map((x) => { const y = { ...x }; delete y.first; return y; })); boxes++; ch = true; return; } i.ezy.forEach((c) => { miss[c] = (miss[c] || 0) + 1; }); } out.push(i); }); if (!dry) s.inputs = out; });
    if (ch) { tpls++; if (!dry) { if (t.from === 'ezyvet') t.edited = true; touch(t); } } });
  if (!dry && boxes) { save(); if (window.Sync) Sync.soon(); } return { boxes, tpls, miss }; }

/* Settings: one button for every template */
if (typeof crSettingsHtml === 'function') crSettingsHtml = (function (orig) { return function () { let html = orig.apply(this, arguments); try { const k = '<div class="hint" style="margin-bottom:6px">What each clinical record asks'; const i = html.indexOf(k); if (i < 0) return html;
  const r = tsAllRun(true); const nSh = typeof shList === 'function' ? Object.keys(shList()).length : 0; const left = Object.keys(r.miss);
  const box = r.boxes ? `<div class="kv" style="align-items:center;margin-bottom:6px"><div class="v"><b>${r.boxes} ezyVet shortcut boxes</b> in ${r.tpls} templates can become pick lists.${left.length ? `<br><span class="hint">Not in ⌨️ Shortcuts yet: ${left.map((c) => '-' + h(c)).join(', ')}</span>` : ''}</div><button class="btn small primary" data-act="ts-all">⌨️ Turn them into pick lists</button></div>`
    : left.length ? `<div class="hint" style="margin-bottom:6px">${nSh ? '' : '<b>Bring in the ezyVet shortcuts first</b> (⌨️ Shortcuts, below) — then '}the ezyVet shortcut boxes (${left.map((c) => '-' + h(c)).slice(0, 8).join(', ')}${left.length > 8 ? '…' : ''}) can be turned into pick lists here.</div>` : '';
  return html.slice(0, i) + box + html.slice(i); } catch (e) { console.warn(e); return html; } }; })(crSettingsHtml);
document.addEventListener('click', async (e) => { const el = e.target.closest && e.target.closest('[data-act=ts-all]'); if (!el) return; e.preventDefault(); e.stopPropagation(); const r = tsAllRun(true);
  if (!(await ask(`Turn ${r.boxes} ezyVet shortcut boxes in ${r.tpls} templates into pick lists? Each box becomes the shortcut's pick lists (with "Other — type it" where ezyVet let you type). Answers already on records are kept.`, 'Yes — turn them into pick lists'))) return;
  const x = tsAllRun(false); NEXT_LOG_LABEL = 'ezyVet shortcuts turned into pick lists'; toast(`✓ ${x.boxes} boxes in ${x.tpls} templates are pick lists now`); renderAll(); }, true);

/* the template editor: ⌨️ Add pick lists from a shortcut (per heading), and "Turn into pick lists" on a shortcut box */
if (typeof txBodyHtml === 'function') txBodyHtml = (function (orig) { return function () { let html = orig.apply(this, arguments); try { const tp = document.createElement('template'); tp.innerHTML = html;
  tp.content.querySelectorAll('.tpx-sec').forEach((sec) => { const si = sec.dataset.si; const acts = sec.querySelector(':scope > .actions'); if (acts) acts.insertAdjacentHTML('beforeend', `<button type="button" class="btn small" data-act="ts-add" data-si="${si}">⌨️ Add pick lists from a shortcut</button>`);
    sec.querySelectorAll('.tpx-q').forEach((q) => { const inp = ((TXE.t.sections[+si] || {}).inputs || [])[+q.dataset.qi]; if (!inp || !inp.ezy || !inp.ezy.length || !(inp.text || !inp.opts)) return; const ok = !!tsExpand(inp);
      q.insertAdjacentHTML('beforeend', `<div class="cr-row" style="gap:6px;flex-wrap:wrap;margin-top:4px"><span class="hint">ezyVet shortcut: ${inp.ezy.map((c) => '-' + h(c)).join(', ')}</span>${ok ? `<button type="button" class="btn small primary" data-act="ts-one" data-si="${si}" data-qi="${q.dataset.qi}">⌨️ Turn into pick lists</button>` : '<span class="hint">— not in ⌨️ Shortcuts yet (use ⌨️ Add pick lists from a shortcut and paste it)</span>'}</div>`); }); });
  const out = document.createElement('div'); out.appendChild(tp.content); return out.innerHTML; } catch (e) { return html; } }; })(txBodyHtml);
document.addEventListener('click', async (e) => { const el = e.target.closest && e.target.closest('[data-act=ts-add],[data-act=ts-one]'); if (!el || !TXE || !el.closest('#tpx-body')) return; e.preventDefault(); e.stopPropagation(); txRead(); const sec = TXE.t.sections[+el.dataset.si]; if (!sec) return;
  if (el.dataset.act === 'ts-one') { const qi = +el.dataset.qi; const L = tsExpand(sec.inputs[qi]); if (!L) return; sec.inputs.splice(qi, 1, ...L.map((x) => { const y = { ...x }; delete y.first; return y; })); TXE.focus = +el.dataset.si; txDraw(`.tpx-sec[data-si="${el.dataset.si}"]`); toast(`✓ ${L.filter((x) => !x.fixed).length} pick lists added — check them, then Save`); return; }
  const ks = typeof shList === 'function' ? Object.keys(shList()).filter((k) => /#INPUT#/.test(shList()[k])).sort((a, b) => a.localeCompare(b)) : [];
  const ok = await askBox('Add pick lists from a shortcut', `${ks.length ? `<div class="f"><label for="ts-sc">An ezyVet shortcut in the app</label><select id="ts-sc" data-ask="sc"><option value="">Choose…</option>${ks.map((k) => `<option value="${h(k)}">${h(k)}</option>`).join('')}</select></div><div class="hint" style="margin:4px 0 8px">Or paste it instead:</div>` : ''}
    <div class="f"><label for="ts-txt">ezyVet's wording, as it is in ezyVet (#INPUT#[Tag:/black/blue/ ] …)</label><textarea id="ts-txt" data-ask="txt" rows="6"></textarea></div><div class="hint">Each #INPUT#[…] becomes a pick list: the first part is the question, the rest are the options; an empty option at the end means "Other — type it".</div>`, 'Add the pick lists', false, 'Cancel');
  if (!ok) return; const f = { ...ASK_FORM }; const txt = (f.txt || '').trim() || (f.sc ? shList()[f.sc] : ''); if (!/#INPUT#\[/.test(txt || '')) { toast('Choose a shortcut or paste its #INPUT#[…] wording'); return; }
  const L = tsBuild(txt, 'p' + Math.random().toString(36).slice(2, 5)); sec.inputs.push(...L); TXE.focus = +el.dataset.si; txDraw(`.tpx-sec[data-si="${el.dataset.si}"]`); toast(`✓ ${L.filter((x) => !x.fixed).length} pick lists added — check them, then Save`); }, true);
/* the record screen: a follow-on question sits beside the one before it */
(function () { const st = document.createElement('style'); st.textContent = '.cr-tsec .f.ts-join{margin-top:-4px}'; document.head.appendChild(st); })();
if (typeof SETUP !== 'undefined' && typeof U8_TRY !== 'undefined') [
  ['chk2592-sc', 'Check: ezyVet shortcuts → pick lists', 'Settings → Clinical records → Clinical record templates → ⌨️ Turn them into pick lists. Open a record with that template: -IDSIG is now Tag, What number?, Brand, Age… pick lists. In a template\'s editor, ⌨️ Add pick lists from a shortcut lets you choose one or paste ezyVet\'s #INPUT#[…] wording.', 'settings'],
].forEach(([id, t, tryIt, go]) => { U8_TRY[id] = tryIt; U8_TO[id] = go; if (SETUP.some((x) => x.id === id)) return; SETUP.push({ id, t, steps: [tryIt, `<button type="button" class="btn small" data-act="u8-go" data-go="${go}">➡️ Take me there</button>`, 'If it does what you want, tick <b>✓ Done</b>. If not, tell Claude what\'s wrong.'] }); });
window.tsBuild = tsBuild; window.tsAllRun = tsAllRun;
