/* Bovitech Super App — v2.61.0: the template builder (everyone can use it).
   · ⚙️ Settings on each question: (blank) choice, "Other — type it", same line as the question before, print the answer only,
     X becomes a box to type in, must be answered before finalising.
   · Shared lists (shortcuts such as Single animal ID / Mob's ID) are edited right in the template — no #INPUT# code —
     with "Shared — used in N templates" and 📄 Change only in this template.
   · 👁 Preview: the record screen and the printout, live, while you edit (try answers in it — nothing is saved).
   · ↩ Earlier versions of every template and shared list (last 5 saves). */
'use strict';
const TBX_FLAGS = ['blank', 'join', 'noName', 'noX', 'req'];
const TBX_HMAX = 5;

/* ---------- shared lists: ezyVet wording ⇄ plain rows ---------- */
function tbxParse(text) { const T = []; let last = 0; let nl = false; const s = String(text || '').replace(/\r\n?/g, '\n'); const RX = /#INPUT#\[([^\]]*)\]/g; let m;
  const txt = (x) => x.split('\n').forEach((seg, i) => { if (i > 0) nl = true; const v = seg.trim(); if (v) { T.push({ fixed: v, nl: nl && T.length > 0 }); nl = false; } });
  while ((m = RX.exec(s))) { txt(s.slice(last, m.index)); last = m.index + m[0].length; const P = m[1].split('/'); const raw = (P.shift() || '').replace(/\s*\n\s*/g, ' ').trim();
    const l = raw.replace(/^['‘’"]+|['‘’"]+$/g, '').replace(/:\s*$/, '').trim(); T.push({ raw, l, l0: l, opts: P.map((x) => x.trim()).filter(Boolean), other: P.some((x) => !x.trim()), nl: nl && T.length > 0 }); nl = false; }
  txt(s.slice(last)); return T; }
function tbxSer(T) { return T.map((x, i) => { const sep = i === 0 ? '' : x.nl ? '\n' : ' '; if (x.fixed != null) return sep + x.fixed;
  if (x.raw === '~') return `${sep}#INPUT#[~]`; let q; if (x.raw != null && x.l === x.l0) q = x.raw; else { const r = x.raw || ''; q = /^['‘’"]/.test(r) ? `'${x.l}'` : x.l + (x.raw == null || /:\s*$/.test(r) ? ':' : ''); }
  const parts = [q, ...(x.opts || []).map((o) => String(o).replace(/[\/\]]/g, ' ').trim()).filter(Boolean)]; if (x.other) parts.push(' ');
  return `${sep}#INPUT#[${parts.length > 1 ? parts.join('/') : q + '/ '}]`; }).join(''); }
const tbxText = (code) => (TXE && TXE.sh && TXE.sh[code] ? tbxSer(TXE.sh[code]) : (shList()[code] || ''));
function tbxUsage(code) { let n = 0; crTpls().forEach((t) => { if (TXE && t.id === TXE.t.id) return; if ((t.sections || []).some((s) => (s.inputs || []).some((i) => (i.brc || []).includes(code)))) n++; });
  if (TXE && TXE.t.sections.some((s) => s.inputs.some((i) => (i.brc || []).includes(code)))) n++; return n; }

/* ---------- history (crcfg records hist:tpl:… and hist:sh:…) ---------- */
function tbxHist(key) { return crCfg('hist:' + key); }
function tbxHistPush(key, data, label) { if (data == null) return; let r = tbxHist(key); if (!r) { r = { id: 'hist:' + key, cfg: 'hist', of: key, v: [] }; D.crcfg.push(r); }
  const last = r.v[0]; const js = JSON.stringify(data); if (last && JSON.stringify(last.data) === js) return; r.v = [{ at: new Date().toISOString(), by: typeof myInitials === 'function' ? myInitials() : '', label, data }, ...(r.v || [])].slice(0, TBX_HMAX); touch(r); }
const tbxSnap = (t) => { if (!t) return null; const c = bkClone(t); Object.keys(c).forEach((k) => { if (k.startsWith('_') || k === 'cfg') delete c[k]; }); return c; };
const tbxWhen = (iso) => { try { return new Date(iso).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { return iso; } };
async function tbxPickVersion(key, what) { const r = tbxHist(key); if (!r || !(r.v || []).length) { toast(`No earlier versions of ${what} yet — they're kept from now on, each time it's saved`); return null; }
  const ok = await askBox('↩ Earlier versions', `<div class="hint" style="margin-bottom:6px">The last ${TBX_HMAX} saves of ${h(what)}. Choosing one puts it in the editor — nothing changes until you Save.</div>${r.v.map((v, i) => `<label class="bk-radio" style="display:flex;margin:6px 0"><input type="radio" name="tbx-v" data-ask="v" value="${i}" ${i === 0 ? 'checked' : ''}> ${h(tbxWhen(v.at))}${v.by ? ' — ' + h(v.by) : ''}</label>`).join('')}`, 'Put it in the editor');
  if (!ok) return null; const v = r.v[+ASK_FORM.v]; return v ? bkClone(v.data) : null; }

/* ---------- the editor: ⚙️ settings and shared lists on each question ---------- */
function tbxSetHtml(si, qi, inp) { const pick = Array.isArray(inp.opts); const on = TXE.open && TXE.open.has(inp.k);
  const ck = (f, label, val) => `<label class="bk-radio"><input type="checkbox" class="tbx-f" data-f="${f}" data-si="${si}" data-qi="${qi}" ${val ? 'checked' : ''}> ${label}</label>`;
  return `<details class="tbx-set" data-k="${h(inp.k)}" ${on ? 'open' : ''}><summary>⚙️ Settings${inp.req ? ' · <b>required</b>' : ''}</summary><div class="cr-chks tbx-chks">
    ${pick ? ck('blank', 'Allow (blank)', inp.blank !== undefined ? inp.blank : inp.other) : ''}
    ${ck('join', 'Same line as the question before', inp.join)}
    ${ck('noName', 'Print the answer only (not the question)', inp.noName)}
    ${pick ? ck('noX', 'An X in an answer is a box to type in', !inp.noX) : ''}
    ${ck('req', 'Must be answered before finalising', inp.req)}</div></details>`; }
function tbxShRowsHtml(code) { const T = TXE.sh[code] || (TXE.sh[code] = tbxParse(shList()[code] || ''));
  return T.map((x, j) => x.raw === '~' ? '' : `<div class="tbx-srow" data-j="${j}"><div class="cr-row" style="gap:6px;flex-wrap:wrap">${x.fixed != null ? `<span class="hint" style="min-width:80px">Wording</span><input class="tbx-sf" data-code="${h(code)}" data-j="${j}" value="${h(x.fixed)}" aria-label="Wording" style="flex:1;min-width:160px">`
      : `<span class="hint" style="min-width:80px">Pick list</span><input class="tbx-sl" data-code="${h(code)}" data-j="${j}" value="${h(x.l)}" aria-label="Question" style="flex:1;min-width:160px">`}
    <button type="button" class="btn small" data-act="tbx-sdel" data-code="${h(code)}" data-j="${j}" aria-label="Delete">🗑️</button></div>
    ${x.fixed != null ? '' : `<textarea class="tbx-so" data-code="${h(code)}" data-j="${j}" rows="${Math.min(8, Math.max(2, (x.opts || []).length + 1))}" aria-label="Options, one per line">${h((x.opts || []).join('\n'))}</textarea>
      <div class="cr-chks"><label class="bk-radio"><input type="checkbox" class="tbx-sx" data-code="${h(code)}" data-j="${j}" ${x.other ? 'checked' : ''}> Allow "Other — type it"</label>`}
    ${j ? `<label class="bk-radio"><input type="checkbox" class="tbx-snl" data-code="${h(code)}" data-j="${j}" ${x.nl ? 'checked' : ''}> Starts a new line</label>` : ''}${x.fixed != null ? '' : '</div>'}</div>`).join('') || '<div class="hint">Nothing in this list yet.</div>'; }
function tbxShHtml(si, qi, inp) { return (inp.brc || []).map((code, i) => { if (!code) return ''; const n = tbxUsage(code); const nm = (inp.opts || [])[i] || tsName(code); const open = TXE.shOpen === code;
  return `<div class="tbx-shr"><div class="cr-row" style="gap:6px;flex-wrap:wrap;align-items:center">↳ <b>${h(nm)}</b> opens a list <span class="tbx-badge">${n > 1 ? `Shared — used in ${n} templates` : 'Only in this template'}</span>
      <button type="button" class="btn small" data-act="tbx-shopen" data-code="${h(code)}">${open ? 'Done' : '✏️ Edit list'}</button>${n > 1 ? `<button type="button" class="btn small" data-act="tbx-shown" data-si="${si}" data-qi="${qi}" data-i="${i}">📄 Change only in this template</button>` : ''}</div>
    ${open ? `<div class="tbx-shed">${n > 1 ? `<div class="hint" style="margin-bottom:6px">Changes here go to <b>all ${n} templates</b> that use ${h(nm)} when you Save. To change it for this template alone, tap 📄 Change only in this template first.</div>` : ''}<div class="hint" style="margin-bottom:6px">Options one per line. A choice that's another shortcut (e.g. -ID-MOB) opens that list.</div>
      ${tbxShRowsHtml(code)}<div class="actions"><button type="button" class="btn small" data-act="tbx-sadd" data-code="${h(code)}" data-ty="q">➕ Add a pick list</button><button type="button" class="btn small" data-act="tbx-sadd" data-code="${h(code)}" data-ty="f">➕ Add wording</button><button type="button" class="btn small" data-act="tbx-shist" data-code="${h(code)}">↩ Earlier versions</button></div></div>` : ''}</div>`; }).join(''); }
txBodyHtml = (function (orig) { return function () { let html = orig.apply(this, arguments); try { TXE.sh = TXE.sh || {}; const tp = document.createElement('template'); tp.innerHTML = html;
  tp.content.querySelectorAll('.tpx-q').forEach((q) => { const si = +q.dataset.si, qi = +q.dataset.qi; const inp = ((TXE.t.sections[si] || {}).inputs || [])[qi]; if (!inp || inp.fixed != null) return;
    q.insertAdjacentHTML('beforeend', (inp.brc ? tbxShHtml(si, qi, inp) : '') + tbxSetHtml(si, qi, inp)); });
  const top = `<div class="actions tbx-top"><button type="button" class="btn small${TXE.pv ? ' primary' : ''}" data-act="tbx-pv">👁 ${TXE.pv ? 'Hide preview' : 'Preview'}</button>${TXE.t.id && crCfg(TXE.t.id) ? '<button type="button" class="btn small" data-act="tbx-hist">↩ Earlier versions</button>' : ''}</div><div id="tbx-pv" class="tbx-pv" ${TXE.pv ? '' : 'hidden'}></div>`;
  const out = document.createElement('div'); out.appendChild(tp.content); return top + out.innerHTML; } catch (e) { console.warn('builder', e); return html; } }; })(txBodyHtml);
txRead = (function (orig) { return function () { orig.apply(this, arguments); try { const b = document.getElementById('tpx-body'); if (!b || !TXE) return; const t = TXE.t;
  b.querySelectorAll('.tbx-f').forEach((x) => { const inp = ((t.sections[+x.dataset.si] || {}).inputs || [])[+x.dataset.qi]; if (!inp) return; const f = x.dataset.f;
    if (f === 'blank') { if (x.checked === !!inp.other) delete inp.blank; else inp.blank = x.checked; } else if (f === 'noX') { if (x.checked) delete inp.noX; else inp.noX = true; } else if (x.checked) inp[f] = true; else delete inp[f]; });
  const S = TXE.sh || {}; const at = (x) => (S[x.dataset.code] || [])[+x.dataset.j];
  b.querySelectorAll('.tbx-sf').forEach((x) => { const r = at(x); if (r) r.fixed = x.value; }); b.querySelectorAll('.tbx-sl').forEach((x) => { const r = at(x); if (r) r.l = x.value.trim(); });
  b.querySelectorAll('.tbx-so').forEach((x) => { const r = at(x); if (r) r.opts = x.value.split('\n').map((v) => v.trim()).filter(Boolean); });
  b.querySelectorAll('.tbx-sx').forEach((x) => { const r = at(x); if (r) r.other = x.checked; }); b.querySelectorAll('.tbx-snl').forEach((x) => { const r = at(x); if (r) r.nl = x.checked; }); } catch (e) { console.warn(e); } }; })(txRead);
txDraw = (function (orig) { return function () { const r = orig.apply(this, arguments); try { tbxPv(); } catch (e) { } return r; }; })(txDraw);
document.addEventListener('toggle', (e) => { const d = e.target; if (!TXE || !d.classList || !d.classList.contains('tbx-set')) return; TXE.open = TXE.open || new Set(); if (d.open) TXE.open.add(d.dataset.k); else TXE.open.delete(d.dataset.k); }, true);
document.addEventListener('click', async (e) => { const el = e.target.closest && e.target.closest('[data-act^="tbx-"]'); if (!el || !TXE || !el.closest('#tpx-body')) return; e.preventDefault(); e.stopPropagation(); txRead(); const a = el.dataset.act; const code = el.dataset.code;
  if (a === 'tbx-pv') { TXE.pv = !TXE.pv; return txDraw(); }
  if (a === 'tbx-hist') { const v = await tbxPickVersion('tpl:' + TXE.t.id, `"${TXE.t.name}"`); if (!v) return; TXE.t = { ...v, id: TXE.t.id }; TXE.sh = {}; TXE.shOpen = null; txDraw(); toast('Earlier version is in the editor — Save to keep it'); return; }
  if (a === 'tbx-shopen') { TXE.shOpen = TXE.shOpen === code ? null : code; return txDraw(`.tbx-shed`); }
  const T = code && (TXE.sh[code] || (TXE.sh[code] = tbxParse(shList()[code] || ''))); const j = +el.dataset.j;
  if (a === 'tbx-sadd') { T.push(el.dataset.ty === 'f' ? { fixed: '', nl: true } : { l: '', opts: [], other: true, nl: true }); return txDraw(`.tbx-srow[data-j="${T.length - 1}"] input`); }
  if (a === 'tbx-sdel') { const nk = (L) => tsBuild(tbxSer(L), 'z', 3, []).filter((x) => /^z_\d+$/.test(x.k)).length; const n0 = nk(T); const R = T.map((x, i) => (i === j ? { raw: '~', l: '~', l0: '~', opts: [], nl: x.nl } : x)); const D2 = T.filter((x, i) => i !== j);
    TXE.sh[code] = nk(D2) === n0 ? D2 : R; if (TXE.sh[code][0]) TXE.sh[code][0].nl = false; return txDraw('.tbx-shed'); }
  if (a === 'tbx-smv') { const k = j + +el.dataset.d; if (k < 0 || k >= T.length) return; const [x] = T.splice(j, 1); T.splice(k, 0, x); return txDraw(`.tbx-srow[data-j="${k}"]`); }
  if (a === 'tbx-shist') { const v = await tbxPickVersion('sh:' + code, tsName(code)); if (v == null) return; TXE.sh[code] = tbxParse(v); txDraw('.tbx-shed'); toast('Earlier version is in the editor — Save to keep it'); return; }
  if (a === 'tbx-shown') { const inp = TXE.t.sections[+el.dataset.si].inputs[+el.dataset.qi]; const i = +el.dataset.i; const old = inp.brc[i]; const L = shList();
    const tag = (TXE.t.name || 'T').split(/\s+/).map((w) => w[0] || '').join('').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'T'; let nc = `${old}-${tag}`; let n = 2; while (L[nc] || (TXE.sh[nc])) nc = `${old}-${tag}${n++}`;
    TXE.sh[nc] = tbxParse(tbxText(old)).map((x) => ({ ...x })); TXE.sh[nc].isNew = true; TXE.shNames = { ...(TXE.shNames || {}), [nc]: tsName(old) }; inp.brc = [...inp.brc]; inp.brc[i] = nc; TXE.shOpen = nc;
    txDraw('.tbx-shed'); toast(`✓ ${tsName(old)} is now this template's own copy — change it here; the other templates keep theirs`); } }, true);
document.addEventListener('input', (e) => { if (!TXE || !e.target.closest || !e.target.closest('#tpx-body') || e.target.closest('#tbx-pv')) return; clearTimeout(tbxPv.t); tbxPv.t = setTimeout(() => { try { txRead(); tbxPv(); } catch (x) { } }, 450); });
document.addEventListener('change', (e) => { if (!TXE || !e.target.closest || !e.target.closest('#tpx-body') || e.target.closest('#tbx-pv')) return; setTimeout(() => { try { txRead(); tbxPv(); } catch (x) { } }, 0); });

/* ---------- 👁 live preview: the template as it is in the editor, drawn as the record screen and the printout ---------- */
function tbxPv() { const box = document.getElementById('tbx-pv'); if (!box || !TXE || !TXE.pv) return; const r0 = shRec(); const keepL = r0 && r0.list; const keepN = r0 && r0.names;
  const tmp = { ...bkClone(TXE.t), id: 'tpl:__pv', cfg: 'tpl', _u: Date.now() + Math.random(), order: 999 }; delete tmp.gone; let html = '';
  try { if (r0) { const add = {}; Object.keys(TXE.sh || {}).forEach((c) => { add[c] = tbxSer(TXE.sh[c]); }); r0.list = { ...keepL, ...add }; r0.names = { ...(keepN || {}), ...(TXE.shNames || {}) }; }
    D.crcfg.push(tmp); const pr = { id: '__pv', tpl: tmp.id, answers: TXE.pva || (TXE.pva = {}), exams: [] }; const r = { id: '__pvr', procs: [pr], patients: [], items: [], stops: [] };
    let scr = ''; try { scr = txSecsHtml(r, pr); } catch (x) { console.warn(x); } let doc = ''; try { doc = txProcDoc(r, pr); } catch (x) { console.warn(x); }
    const tp = document.createElement('template'); tp.innerHTML = scr; tp.content.querySelectorAll('.tpx-hbtns, .pe-btn').forEach((x) => x.remove()); const d = document.createElement('div'); d.appendChild(tp.content);
    html = `<div class="tbx-pvh"><b>👁 Preview</b> <span class="hint">Try answers here — nothing is saved. The printout shows only what's answered.</span>${Object.keys(TXE.pva).length ? ' <button type="button" class="btn small" data-act="tbx-pvclr">Clear answers</button>' : ''}</div>
      <div class="tbx-pvg"><div><div class="tbx-pvt">On the record</div><div class="cr-edit tbx-scr"><div class="cr-tsecs">${d.innerHTML || '<div class="hint">Nothing to show yet.</div>'}</div></div></div><div><div class="tbx-pvt">Printed</div><div class="tbx-doc">${doc || '<div class="hint">Answer something on the left to see it printed.</div>'}</div></div></div>`;
  } finally { const i = D.crcfg.indexOf(tmp); if (i >= 0) D.crcfg.splice(i, 1); if (r0) { r0.list = keepL; r0.names = keepN; } if (typeof TS_X !== 'undefined') TS_X.delete('tpl:__pv'); }
  box.innerHTML = html; }
function tbxPvSet(el) { const k = String(el.dataset.k || '').replace(/^answers\./, ''); if (!k || !TXE) return; const A = TXE.pva || (TXE.pva = {});
  if (el.tagName === 'SELECT' && el.value === '__other') { A['_o_' + k] = 1; A[k] = ''; } else { if (el.tagName === 'SELECT') delete A['_o_' + k]; if (el.value === '') delete A[k]; else A[k] = el.value; } }
['change', 'input'].forEach((ev) => document.addEventListener(ev, (e) => { const el = e.target; if (!el.closest || !el.closest('#tbx-pv') || !el.dataset || !el.dataset.k) return; e.stopPropagation(); e.stopImmediatePropagation(); tbxPvSet(el);
  if (ev === 'change') { const k = el.dataset.k; tbxPv(); const nx = document.querySelector(`#tbx-pv [data-k="${CSS.escape(k)}"]`); if (nx && el.tagName !== 'SELECT') try { nx.focus(); } catch (x) { } } }, true));
document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-act=tbx-pvclr]'); if (!el || !TXE) return; e.preventDefault(); e.stopPropagation(); TXE.pva = {}; tbxPv(); }, true);
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#tbx-pv') && e.target.closest('[data-act]') && !e.target.closest('[data-act=tbx-pvclr]')) { e.preventDefault(); e.stopPropagation(); } }, true);

/* ---------- Save: shared lists and history go with the template ---------- */
document.addEventListener('click', (e) => { if (!e.target.closest || !e.target.closest('#sheet-save') || !TXE) return; const E = TXE; try { txRead(); } catch (x) { } const before = E.t.id ? tbxSnap(crCfg(E.t.id)) : null;
  setTimeout(() => { if (TXE === E) return; /* not saved (e.g. no name) */ try { let ch = 0; const sid = E.t.id || (crTpls().find((t) => t.name === E.t.name) || {}).id;
      if (before && sid) tbxHistPush('tpl:' + sid, before); const now = sid ? tbxSnap(crCfg(sid)) : null; if (now && sid) tbxHistPush('tpl:' + sid, now);
      const sh = E.sh || {}; const codes = Object.keys(sh); if (codes.length) { const r = shEnsure(); r.list = { ...r.list }; r.names = { ...(r.names || {}) };
        codes.forEach((c) => { const nt = tbxSer(sh[c]); const old = r.list[c]; if (old != null && nt === tbxSer(tbxParse(old))) return; if (old != null) tbxHistPush('sh:' + c, old); r.list[c] = nt; tbxHistPush('sh:' + c, nt); ch++; if (sh[c].isNew) { r.mine = [...(r.mine || []), c]; if (E.shNames && E.shNames[c]) r.names[c] = E.shNames[c]; } });
        if (ch) { touch(r); if (typeof TS_X !== 'undefined') TS_X.clear(); } }
      save(); if (window.Sync) Sync.soon(); if (ch) { toast(`✓ Saved — ${ch} shared list${ch === 1 ? '' : 's'} updated`); renderAll(); } } catch (x) { console.warn('builder save', x); } }, 30); }, true);

/* ---------- required questions: a warning on the record until they're answered ---------- */
if (typeof crWarnings === 'function') crWarnings = (function (orig) { return function (r) { const w = orig.apply(this, arguments) || []; try { (r.procs || []).forEach((pr) => { const t = crTpl(pr.tpl); if (!t) return;
  (t.sections || []).forEach((s) => (s.inputs || []).forEach((inp) => { if (!inp.req || !crShown(pr, inp)) return; const v = (pr.answers || {})[inp.k]; if (v == null || v === '' || (Array.isArray(v) && !v.length)) w.push(`Required in procedure "${t.name}": ${inp.l || 'a question'}`); })); }); } catch (e) { } return w; }; })(crWarnings);

(function () { const st = document.createElement('style'); st.textContent = '.tbx-set{margin:6px 0 0}.tbx-set>summary{cursor:pointer;font-size:13px;color:var(--muted,#555)}.tbx-chks{display:flex;flex-direction:column;gap:2px;margin:4px 0 0 4px}'
  + '.tbx-shr{margin:6px 0 0 8px}.tbx-badge{font-size:12px;padding:1px 8px;border-radius:10px;background:#eef3ff;color:#1a3f7a;border:1px solid #c9d7f2}.tbx-shed{border:1px dashed var(--line,#ccc);border-radius:8px;padding:8px;margin:6px 0}.tbx-srow{border-left:3px solid #c9d7f2;padding:4px 0 4px 8px;margin:6px 0}.tbx-srow textarea{width:100%;margin-top:4px}'
  + '.tbx-pv{position:sticky;top:0;z-index:3;max-height:48vh;overflow:auto;background:var(--card,#fff);border:1px solid #b9d7c6;box-shadow:0 2px 8px rgba(0,0,0,.08);border-radius:10px;padding:8px 10px;margin:6px 0 10px}.tbx-pvg{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media (max-width:700px){.tbx-pvg{grid-template-columns:1fr}}.tbx-pvt{font-weight:700;font-size:13px;color:var(--muted,#555);margin:6px 0 2px}.tbx-doc{font-size:13px;border:1px solid var(--line,#ddd);border-radius:6px;padding:6px 8px;background:#fff;color:#141414}.tbx-scr .cr-tsech{margin:6px 0 2px}'; document.head.appendChild(st); })();
if (typeof BOXES !== 'undefined') [
  { k: 'tbxpv', l: 'Templates — 👁 Preview', sel: '.tbx-pv', txt: '.tbx-pv', sample: '<div class="tbx-pv" style="position:static"><b>👁 Preview</b> — On the record / Printed</div>', d: { bg: '#ffffff', fg: '#141414', bd: '#b9d7c6', bold: false } },
  { k: 'tbxbadge', l: 'Templates — Shared list label', sel: '.tbx-badge', txt: '.tbx-badge', sample: '<span class="tbx-badge">Shared — used in 12 templates</span>', d: { bg: '#eef3ff', fg: '#1a3f7a', bd: '#c9d7f2', bold: false } },
].forEach((b) => { if (!BOXES.some((x) => x.k === b.k)) BOXES.push(b); });
if (typeof SETUP !== 'undefined' && typeof U8_TRY !== 'undefined') [
  ['chk261-set', 'Check: ⚙️ question settings', 'Open a template (✏️ Edit this template). Under a pick list tap ⚙️ Settings: untick Allow (blank), tick Must be answered before finalising → Save. On a record the (blank) choice is gone and the record warns until it is answered.', 'u13:rec'],
  ['chk261-shared', 'Check: shared lists', 'In a template with Tag → Single animal ID: ✏️ Edit list shows the list as rows (no #INPUT# code) and "Shared — used in N templates". Change an option → Save: every template using it has the change. 📄 Change only in this template makes this template\'s own copy.', 'u13:rec'],
  ['chk261-pv', 'Check: 👁 Preview', 'In the template editor tap 👁 Preview: the record screen and the printout show at the top and change as you edit. Choose answers in it — the printout fills in. Nothing is saved.', 'u13:rec'],
  ['chk261-hist', 'Check: ↩ Earlier versions', 'Save a template twice with a change. ✏️ Edit it again → ↩ Earlier versions → choose the older one → Save: it is back. Shared lists have their own ↩ Earlier versions.', 'u13:rec'],
  ['chk261-notes', 'Check: From your notes', 'Record → Crush side notes: "12mL em40 #123, 1 x O300 (100mL) pbc, T 38.6". Clinical Record → From your notes: each line shows how it was read — ✓ Accept all. Medications get the items (pbc ones not billed, not taken from stock), the animal is added, T fills in.', 'u13:rec'],
  ['chk261-straw', 'Check: straw table', 'A Post thaw template → Results: ➕ Add straw copies tank, canister, goblet and shape. 🖨 Record PDF prints it as a table.', 'u13:rec'],
  ['chk261-tidy', 'Check: (blank), X boxes and tidy-ups', 'A pick list with "Other" has (blank) straight under Select… — it prints nothing. X boxes grow as you type. One animal: no doubled Tag–Breed boxes. Abscess Sx → Was Sx performed? has -SX-ABSCESS again. The Medications administered and "…for billing" headings are gone.', 'u13:rec'],
].forEach(([id, t, tryIt, go]) => { U8_TRY[id] = tryIt; U8_TO[id] = go; if (SETUP.some((x) => x.id === id)) return; SETUP.push({ id, t, steps: [tryIt, `<button type="button" class="btn small" data-act="u8-go" data-go="${go}">➡️ Take me there</button>`, 'If it does what you want, tick <b>✓ Done</b>. If not, tell Claude what\'s wrong.'] }); });
window.tbxParse = tbxParse; window.tbxSer = tbxSer;
