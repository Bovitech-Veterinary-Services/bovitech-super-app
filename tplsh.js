/* Bovitech Super App — v2.59.2: ezyVet shortcuts → pick lists in the clinical record templates.
   In ezyVet a box like -IDSIG opens a set of pick lists (#INPUT#[Tag:/black/blue/…/ ]). Here each of those becomes its own pick list
   under the template's heading, with "Other — type it" when ezyVet allowed typing your own.
   · Settings → Clinical records → Clinical record templates → ⌨️ Turn ezyVet shortcut boxes into pick lists: every template at once
     (uses the shortcuts in Settings → Clinical records → ⌨️ Shortcuts).
   · In the template editor, each heading has ⌨️ Add pick lists from a shortcut: choose a shortcut, or paste ezyVet's #INPUT#[…] text.
   · In the printed record, follow-on answers (ezyVet's 'What number?', '-' after Age, 'another colour?', 'Crossbred?') go on the same line. */
'use strict';
const TS_RX = /#INPUT#\[([^\]]*)\]/g;
/* the name a shortcut shows under in templates (🏷 Shortcut names): e.g. -IDMOB → "Mob ID" */
const tsNames = () => ((typeof shRec === 'function' && shRec()) || {}).names || {};
const TS_DEFN = { 'ID-SINGLE': 'Single animal ID', 'ID-MOB': "Mob's ID", 'ID-SHEEP': 'Sheep ID' };
function tsDefName(sc) { const c = String(sc || '').replace(/^[-#*]+/, '').toUpperCase(); if (TS_DEFN[c]) return TS_DEFN[c]; const w = c.split(/[-_]+/).filter(Boolean).map((x) => (x.length <= 2 || /^(BCS|NLIS|ECG|ESI|WHP|FNA|MSK)$/.test(x) ? x : x.toLowerCase()));
  if (w[0] === 'pro' && w.length > 1) { w.shift(); w.push('prolapse'); } else if ((w[0] === 'ID' || w[0] === 'exam') && w.length > 1) { w.push(w.shift()); } if (w.length && w[0] === w[0].toLowerCase()) w[0] = w[0][0].toUpperCase() + w[0].slice(1); return w.join(' ') || c; } // a readable name until it's renamed: -SX-PREP → "SX prep"
const tsName = (sc) => tsNames()[sc] || tsDefName(sc);
const tsHasPick = (sc) => /#INPUT#/.test(String((typeof shList === 'function' ? shList() : {})[sc] || ''));
/* the wording of a nested shortcut used as an answer (only when it has no pick lists of its own) */
function tsAns(a) { const sc = typeof shFind === 'function' ? shFind(a) : null; if (!sc) return a; const t = String(shList()[sc] || ''); return /#INPUT#/.test(t) ? a : (typeof shClean === 'function' ? shClean(t) : t).replace(/\s+/g, ' ').trim() || a; }
function tsBuild(text, base, depth, chain) { // ezyVet shortcut text → template inputs; answers that are shortcuts with pick lists become branches (up to 3 levels)
  depth = depth || 0; chain = chain || []; const out = []; let n = 0; const key = () => `${base || 'sc'}_${++n}`;
  String(text || '').replace(/\r\n?/g, '\n').replace(/#INPUT#\[[^\]]*\]/g, (m) => (typeof tfOn === 'function' && tfOn('pl2') ? m.replace(/\s*\n\s*/g, ' ') : m)).split('\n').forEach((line) => { /* a pick list written over two lines stays one pick list */ let last = 0; let m; const RX = new RegExp(TS_RX.source, 'g'); let any = false;
    while ((m = RX.exec(line))) { any = true; const lead = line.slice(last, m.index).trim(); last = m.index + m[0].length; if (m[1].trim() === '~') { out.push({ k: key(), l: '', once: true }); continue; } /* v2.62: a retired question keeps its place so older answers stay matched */
      const P = m[1].split('/'); const rawQ = (P.shift() || '').trim(); const own = P.some((x) => !x.trim()); const raw = P.map((x) => x.trim()).filter(Boolean);
      const quoted = /^['‘’"].*['‘’"]$/.test(rawQ); const q = rawQ.replace(/^['‘’"]+|['‘’"]+$/g, '').replace(/:\s*$/, '').trim();
      const inp = { k: key() }; const kids = []; const brc = [];
      inp.opts = raw.map((a, i) => { const sc = typeof shFind === 'function' ? shFind(a) : null;
        if (sc && tsHasPick(sc) && depth < 3 && !chain.includes(sc)) { brc[i] = sc; tsBuild(shList()[sc], `${inp.k}b${i}`, depth + 1, [...chain, sc]).forEach((x) => kids.push(x.show ? x : { ...x, show: { k: inp.k, i } })); return tsName(sc); }
        return tsAns(a); });
      inp.other = own || !inp.opts.length; if (!inp.opts.length) { delete inp.opts; delete inp.other; inp.text = true; }
      if (brc.length) { inp.brc = brc.map((x) => x || null); inp.br = inp.brc.map((x, i) => (x ? inp.opts[i] : null)).filter(Boolean); }
      if (lead && !/^[-–:,.]+$/.test(lead)) { const L = lead.replace(/:\s*$/, '').trim(); if (/:\s*$/.test(lead) || !out.length) { inp.l = L || q; if (!/:\s*$/.test(lead)) inp.sent = true; } else { out.push({ k: key(), l: '', fixed: lead }); inp.l = q; } }
      else if (quoted || q === '-' || q === '' || (/\?$/.test(q) && out.length && !/:$/.test(rawQ))) { const prev = [...out].reverse().find((x) => !x.fixed && !x.show); inp.l = q && q !== '-' ? q : prev ? `${prev.l} (continued)` : 'Answer'; if (out.length) inp.join = true; }
      else inp.l = q;
      out.push(inp, ...kids); }
    const tail = line.slice(last).trim(); if (!any) { if (tail) out.push({ k: key(), l: '', fixed: tail }); } else if (tail && !/^[.,;:]$/.test(tail)) out.push({ k: key(), l: '', fixed: tail, join: true }); });
  return out; }
/* a template box that came from an ezyVet shortcut → its pick lists (null if the shortcut isn't in the app) */
function tsExpand(inp) { if (!inp || !inp.ezy || !inp.ezy.length || typeof shList !== 'function') return null; const L = []; for (const code of inp.ezy) { const sc = shFind('-' + code) || shFind(code); if (!sc) return null; const t = shList()[sc]; if (!/#INPUT#/.test(t || '')) { L.push({ k: inp.k + '_' + L.length, l: '', fixed: shClean(t) }); continue; } L.push(...tsBuild(t, inp.k, 0, [sc])); }
  if (L[0] && !L[0].join && inp.l && inp.ezy.length === 1 && L.length > 1) L[0].first = inp.l; return L; }
function tsAllRun(dry) { const miss = {}; let boxes = 0, tpls = 0;
  crTpls().forEach((t) => { let ch = false; (t.sections || []).forEach((s) => { const out = []; (s.inputs || []).forEach((i) => { if (i.ezy && i.ezy.length && (i.text || !i.opts)) { const L = tsExpand(i); if (L) { out.push(...tsSlim(L).map((x) => { const y = { ...x }; delete y.first; return y; })); boxes++; ch = true; return; } i.ezy.forEach((c) => { miss[c] = (miss[c] || 0) + 1; }); } out.push(i); }); if (!dry) s.inputs = out; });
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
  if (el.dataset.act === 'ts-one') { const qi = +el.dataset.qi; const L = tsExpand(sec.inputs[qi]); if (!L) return; sec.inputs.splice(qi, 1, ...tsSlim(L).map((x) => { const y = { ...x }; delete y.first; return y; })); TXE.focus = +el.dataset.si; txDraw(`.tpx-sec[data-si="${el.dataset.si}"]`); toast(`✓ ${L.filter((x) => !x.fixed).length} pick lists added — check them, then Save`); return; }
  const ks = typeof shList === 'function' ? Object.keys(shList()).filter((k) => /#INPUT#/.test(shList()[k])).sort((a, b) => a.localeCompare(b)) : [];
  const ok = await askBox('Add pick lists from a shortcut', `${ks.length ? `<div class="f"><label for="ts-sc">An ezyVet shortcut in the app</label><select id="ts-sc" data-ask="sc"><option value="">Choose…</option>${ks.map((k) => `<option value="${h(k)}">${h(k)}</option>`).join('')}</select></div><div class="hint" style="margin:4px 0 8px">Or paste it instead:</div>` : ''}
    <div class="f"><label for="ts-txt">ezyVet's wording, as it is in ezyVet (#INPUT#[Tag:/black/blue/ ] …)</label><textarea id="ts-txt" data-ask="txt" rows="6"></textarea></div><div class="hint">Each #INPUT#[…] becomes a pick list: the first part is the question, the rest are the options; an empty option at the end means "Other — type it".</div>`, 'Add the pick lists', false, 'Cancel');
  if (!ok) return; const f = { ...ASK_FORM }; const txt = (f.txt || '').trim() || (f.sc ? shList()[f.sc] : ''); if (!/#INPUT#\[/.test(txt || '')) { toast('Choose a shortcut or paste its #INPUT#[…] wording'); return; }
  const L = tsBuild(txt, 'p' + Math.random().toString(36).slice(2, 5), 0, f.sc ? [f.sc] : []); sec.inputs.push(...tsSlim(L)); TXE.focus = +el.dataset.si; txDraw(`.tpx-sec[data-si="${el.dataset.si}"]`); toast(`✓ ${L.filter((x) => !x.fixed).length} pick lists added — check them, then Save`); }, true);
/* the record screen: a follow-on question sits beside the one before it */
(function () { const st = document.createElement('style'); st.textContent = '.cr-tsec .f.ts-join{margin-top:-4px}'; document.head.appendChild(st); })();
if (typeof SETUP !== 'undefined' && typeof U8_TRY !== 'undefined') [
  ['chk2592-sc', 'Check: ezyVet shortcuts → pick lists', 'Settings → Clinical records → Clinical record templates → ⌨️ Turn them into pick lists. Open a record with that template: -IDSIG is now Tag, What number?, Brand, Age… pick lists. In a template\'s editor, ⌨️ Add pick lists from a shortcut lets you choose one or paste ezyVet\'s #INPUT#[…] wording.', 'settings'],
].forEach(([id, t, tryIt, go]) => { U8_TRY[id] = tryIt; U8_TO[id] = go; if (SETUP.some((x) => x.id === id)) return; SETUP.push({ id, t, steps: [tryIt, `<button type="button" class="btn small" data-act="u8-go" data-go="${go}">➡️ Take me there</button>`, 'If it does what you want, tick <b>✓ Done</b>. If not, tell Claude what\'s wrong.'] }); });
window.tsBuild = tsBuild; window.tsAllRun = tsAllRun;

/* ---------- v2.60.0: automatic — shortcut boxes become pick lists as soon as their shortcut is in ⌨️ Shortcuts ---------- */
function tsAuto() { try { if (typeof shList !== 'function' || !Object.keys(shList()).length || typeof crTpls !== 'function') return; const r = tsAllRun(true); if (!r.boxes) return; const x = tsAllRun(false); console.log('shortcut boxes → pick lists', x.boxes); if (typeof renderAll === 'function' && !document.querySelector('#sheet, #askbox')) renderAll(); } catch (e) { console.warn(e); } }
setTimeout(tsAuto, 8000); setInterval(tsAuto, 60000);
/* saving a shortcut (➕ New shortcut / ✏️) or bringing in the file converts straight away */
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-act=ask-yes],[data-act=sheet-save]')) setTimeout(tsAuto, 900); }, true);
document.addEventListener('change', (e) => { if (e.target && e.target.files && e.target.files.length) setTimeout(tsAuto, 2500); });

/* ---------- 🏷 Shortcut names: what a shortcut is called when it's a choice in a template (e.g. -IDMOB → Mob ID) ---------- */
function tsBranchCodes() { const L = typeof shList === 'function' ? shList() : {}; const used = new Set(); Object.values(L).forEach((t) => { const RX = new RegExp(TS_RX.source, 'g'); let m; while ((m = RX.exec(String(t || '')))) m[1].split('/').slice(1).forEach((a) => { const sc = shFind(a.trim()); if (sc && tsHasPick(sc)) used.add(sc); }); });
  crTpls().forEach((t) => (t.sections || []).forEach((s) => (s.inputs || []).forEach((i) => (i.brc || []).forEach((c) => { if (c) used.add(c); })))); return [...used].sort((a, b) => a.localeCompare(b)); }
function tsRenameAll(code, name) { let n = 0; crTpls().forEach((t) => { let ch = false; (t.sections || []).forEach((s) => (s.inputs || []).forEach((i) => { if (!i.brc) return; i.brc.forEach((c, ix) => { if (c !== code || !i.opts) return; const old = i.opts[ix]; if (old === name) return; i.opts[ix] = name; i.br = (i.br || []).map((x) => (x === old ? name : x)); ch = true; }); })); if (ch) { touch(t); n++; } }); return n; }
function tsNamesOpen() { const codes = tsBranchCodes(); const N = tsNames();
  openSheet('🏷 Shortcut names in templates', `<div class="hint" style="margin-bottom:6px">When a pick list's choice opens another shortcut (e.g. -IDSIG → -IDMOB), the template shows this name instead of the code. Until you name one it shows a readable guess (e.g. -ID-MOB → Mob's ID, -SX-PREP → SX prep). You can also name a shortcut where you add it (⌨️ Shortcuts → ➕ New shortcut).</div>
    <div class="search"><input id="ts-nq" type="search" placeholder="Search shortcuts" autocomplete="off" aria-label="Search shortcuts"></div>
    ${codes.map((c) => `<div class="cr-row ts-nrow" data-c="${h(c.toLowerCase())}" style="gap:8px;margin:5px 0"><b style="min-width:120px">${h(c)}</b><input class="ts-n" data-code="${h(c)}" value="${h(N[c] || tsDefName(c))}" aria-label="Name for ${h(c)}" style="flex:1"></div>`).join('') || '<div class="hint">No shortcuts open other shortcuts yet — bring the shortcuts in first (⌨️ Shortcuts).</div>'}`, () => {
    const r = shEnsure(); r.names = { ...(r.names || {}) }; let t = 0; document.querySelectorAll('.ts-n').forEach((el) => { const c = el.dataset.code; const v = el.value.trim(); const keep = v && v !== tsDefName(c) ? v : ''; if ((r.names[c] || '') === keep) return; if (keep) r.names[c] = keep; else delete r.names[c]; t += tsRenameAll(c, v || tsDefName(c)); });
    touch(r); save(); if (window.Sync) Sync.soon(); toast(`✓ Names saved${t ? ` — ${t} template${t === 1 ? '' : 's'} updated` : ''}`); setTimeout(renderAll, 0); return true; }); }
document.addEventListener('input', (e) => { if (e.target.id !== 'ts-nq') return; const v = e.target.value.toLowerCase().trim(); document.querySelectorAll('.ts-nrow').forEach((r) => { r.hidden = !!v && !r.dataset.c.includes(v) && !(r.querySelector('.ts-n').value || '').toLowerCase().includes(v); }); });
document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-act=ts-names]'); if (!el) return; e.preventDefault(); e.stopPropagation(); tsNamesOpen(); }, true);
if (typeof crSettingsHtml === 'function') crSettingsHtml = (function (orig) { return function () { let html = orig.apply(this, arguments); try { const k = '<div class="hint" style="margin-bottom:6px">What each clinical record asks'; const i = html.indexOf(k); if (i < 0) return html;
  return html.slice(0, i) + `<div class="actions" style="margin:0 0 6px"><button class="btn small" data-act="ts-names">🏷 Shortcut names in templates</button></div>` + html.slice(i); } catch (e) { return html; } }; })(crSettingsHtml);

/* the template editor: a branch sits indented under the choice that opens it */
if (typeof txBodyHtml === 'function') txBodyHtml = (function (orig) { return function () { let html = orig.apply(this, arguments); try { const tp = document.createElement('template'); tp.innerHTML = html;
  tp.content.querySelectorAll('.tpx-q').forEach((q) => { const sec = TXE.t.sections[+q.dataset.si]; const inp = sec && sec.inputs[+q.dataset.qi]; if (!inp || !inp.show) return; const all = sec.inputs; let lvl = 0; let cur = inp; while (cur && cur.show && lvl < 4) { const p = all.find((x) => x.k === cur.show.k); if (!p) break; lvl++; cur = p; }
    const par = all.find((x) => x.k === inp.show.k); q.style.marginLeft = (lvl * 18) + 'px'; q.classList.add('ts-branch'); const pv = all[all.indexOf(inp) - 1] || {}; if (!(pv.show && pv.show.k === inp.show.k && pv.show.i === inp.show.i)) q.insertAdjacentHTML('afterbegin', `<div class="hint ts-when">Shows when "${h(par ? par.l || 'the choice above' : 'the choice above')}" is <b>${h(par && par.opts ? par.opts[inp.show.i] || '' : '')}</b></div>`); });
  const out = document.createElement('div'); out.appendChild(tp.content); return out.innerHTML; } catch (e) { console.warn(e); return html; } }; })(txBodyHtml);
(function () { const st = document.createElement('style'); st.textContent = '.tpx-q.ts-branch{border-left-color:var(--acc,#2f7a55)}.ts-when{margin-bottom:4px}'; document.head.appendChild(st); })();
if (typeof SETUP !== 'undefined' && typeof U8_TRY !== 'undefined') [
  ['chk260-branch', 'Check: shortcuts inside shortcuts', 'Add -IDSIG (and the shortcuts it opens) in ⌨️ Shortcuts. Open a record with a template that used -IDSIG: choose a choice that is another shortcut — its pick lists open underneath; choose another and they swap. 🖨 Record PDF prints only the chosen branch.', 'u13:rec'],
  ['chk260-names', 'Check: 🏷 Shortcut names', 'Settings → Clinical records → Clinical record templates → 🏷 Shortcut names in templates: name -IDMOB "Mob ID" → Save. On a record the choice now reads Mob ID.', 'settings'],
  ['chk260-dose', 'Check: dose calculator → crush side notes', 'Record → Dose calculator: 600 kg, add Oxytetracycline 300mg/mL — long acting → ✓ Yes, I used this. The crush side notes get "60mL Oxytetracycline 300mg/mL - IM", and Medications → Found in the notes offers it to bill.', 'u13:rec'],
].forEach(([id, t, tryIt, go]) => { U8_TRY[id] = tryIt; U8_TO[id] = go; if (SETUP.some((x) => x.id === id)) return; SETUP.push({ id, t, steps: [tryIt, `<button type="button" class="btn small" data-act="u8-go" data-go="${go}">➡️ Take me there</button>`, 'If it does what you want, tick <b>✓ Done</b>. If not, tell Claude what\'s wrong.'] }); });

/* ---------- v2.60.3: pick lists that were made before their shortcuts were in the app (choices still reading "-ID-SINGLE") get their branches now ---------- */
function tsUpgrade(dry) { if (typeof shList !== 'function' || !Object.keys(shList()).length) return 0; let n = 0;
  crTpls().forEach((t) => { let ch = false; (t.sections || []).forEach((s) => { const L = s.inputs || []; for (let qi = 0; qi < L.length; qi++) { const inp = L[qi]; if (!Array.isArray(inp.opts)) continue; const kids = [];
      inp.opts.forEach((o, i) => { const sc = shFind(String(o).trim()); if (!sc || (inp.brc && inp.brc[i])) return; if (tsHasPick(sc)) { if (dry) { n++; return; } const nm = tsName(sc); const B = [];
          inp.brc = inp.brc || []; inp.brc[i] = sc; for (let j = 0; j < inp.opts.length; j++) if (inp.brc[j] === undefined) inp.brc[j] = null; inp.br = [...(inp.br || []), nm]; inp.opts[i] = nm; kids.push(...B); n++; ch = true; }
        else { const w = tsAns(o); if (w !== o) { if (dry) { n++; return; } inp.opts[i] = w; n++; ch = true; } } });
      if (kids.length) { let at = qi + 1; while (at < L.length && L[at].show && (L[at].show.k === inp.k || L[at].show.k.startsWith(inp.k + 'b'))) at++; L.splice(at, 0, ...kids); } } });
    if (ch && !dry) { if (t.from === 'ezyvet') t.edited = true; touch(t); } });
  if (n && !dry) { save(); if (window.Sync) Sync.soon(); } return n; }
if (typeof tsAuto === 'function') tsAuto = (function (orig) { return function () { orig.apply(this, arguments); try { if (tsUpgrade(true)) { const n = tsUpgrade(false); console.log('shortcut choices → branches', n); if (!document.querySelector('#sheet, #askbox')) renderAll(); } } catch (e) { console.warn(e); } }; })(tsAuto);
setTimeout(() => { try { tsAuto(); } catch (e) { } }, 3000);
setInterval(() => { try { tsAuto(); } catch (e) { } }, 60000);

/* ---------- v2.60.7 speed fix: branches are built when a record is shown — never saved into the template ---------- */
function tsSlim(L) { const byK = new Map(L.map((x) => [x.k, x])); const gone = new Set();
  L.forEach((x) => { let cur = x; let n = 0; while (cur && cur.show && n++ < 10) { const P = byK.get(cur.show.k); if (!P) break; if (gone.has(P.k) || (P.brc && P.brc[cur.show.i])) { gone.add(x.k); break; } cur = P; } });
  return L.filter((x) => !gone.has(x.k)); }
const TS_X = new Map();
function tsExpandTpl(t) { try { if (!t || !t.sections || typeof shList !== 'function') return t; if (!t.sections.some((s) => (s.inputs || []).some((i) => i.brc))) return t;
  const r = shRec() || {}; const key = `${t._u}|${t._rev}|${r._u}|${r._rev}|${JSON.stringify(r.names || {})}|${typeof tfOn === 'function' && tfOn('pl2') ? 1 : 0}`; const c = TS_X.get(t.id); if (c && c.key === key) return c.val;
  const val = { ...t, sections: t.sections.map((s) => { const out = []; (s.inputs || []).forEach((inp) => { if (inp.fixed && /#INPUT#\[/.test(inp.fixed) && typeof tfOn === 'function' && tfOn('pl2')) { tsBuild(inp.fixed, inp.k, 1, []).forEach((x) => out.push(x.show || !inp.show ? x : { ...x, show: inp.show })); return; } out.push(inp); if (!inp.brc) return; inp.brc.forEach((code, i) => { if (!code || !shList()[code]) return;
      tsBuild(shList()[code], `${inp.k}b${i}`, 1, [code]).forEach((x) => out.push(x.show ? x : { ...x, show: { k: inp.k, i } })); }); }); return { ...s, inputs: out }; }) };
  TS_X.set(t.id, { key, val }); return val; } catch (e) { console.warn('expand', e); return t; } }
window.tsExpandTpl = tsExpandTpl;
function tsSlimAll() { if (typeof crTpls !== 'function') return; let n = 0; crTpls().forEach((t) => { let ch = false; (t.sections || []).forEach((s) => { const L = s.inputs || []; if (!L.some((i) => i.brc)) return; const S2 = tsSlim(L); if (S2.length !== L.length) { s.inputs = S2; ch = true; } }); if (ch) { touch(t); n++; } });
  if (n) { save(); if (window.Sync) Sync.soon(); console.log('templates slimmed', n); } return n; }
setTimeout(() => { try { tsSlimAll(); } catch (e) { console.warn(e); } }, 1500); setInterval(() => { try { tsSlimAll(); } catch (e) { } }, 120000);

/* ---------- v2.60.8: emergency clean-up before anything is drawn — big templates and their sync clashes ---------- */
function tsSlimTpl(t) { if (!t || !t.sections) return t; let ch = false; const sec = t.sections.map((s) => { const L = s.inputs || []; if (!L.some((i) => i.brc)) return s; const S2 = tsSlim(L); if (S2.length === L.length) return s; ch = true; return { ...s, inputs: S2 }; }); return ch ? { ...t, sections: sec } : t; }
window.tsSlimTpl = tsSlimTpl;
let TS_CLEAN = false;
function tsCleanNow() { try { if (!D || !Array.isArray(D.crcfg)) return; TS_CLEAN = true; const before = (D.conflicts || []).length;
  if (Array.isArray(D.conflicts)) D.conflicts = D.conflicts.filter((cf) => !(cf.kind === 'crcfg' && ((cf.mine && cf.mine.cfg === 'tpl') || String(cf.id || '').startsWith('tpl:'))));
  const n = tsSlimAll() || 0; if (n || before !== (D.conflicts || []).length) { save(); if (window.Sync) Sync.soon(); console.log('clean-up: templates', n, 'clashes', before - (D.conflicts || []).length); } } catch (e) { console.warn('clean-up', e); } }
if (typeof renderAll === 'function') renderAll = (function (orig) { return function () { if (!TS_CLEAN) tsCleanNow(); return orig.apply(this, arguments); }; })(renderAll);
