/* Bovitech Super App — v2.60.5: Physical examination — tick which exams to fill in.
   ezyVet made us ask "Was a … exam performed?" one by one (-EXAM-FULL etc.). Here the Physical examination heading has 🩺 Choose exams…:
   a pop-up of ticks (Brief exam, Female exam, Lameness exam, Udder exam…). Only the ticked exams show, each as its own sub-heading,
   in the record and the printed record. The "Was a … exam performed?" questions are gone from the page. */
'use strict';
const PE_SEC = /physical exam/i;
const peIsExam = (c) => !!c && /^-EXAM-/i.test(c);
const PE_M = new WeakMap();
function peModel(t) { if (!t) return null; const c = PE_M.get(t); if (c && c.u === t._u && c.n === JSON.stringify((t.sections || []).map((s) => (s.inputs || []).length))) return c.m;
  const m = { secs: {}, inpSec: new Map() };
  (t.sections || []).forEach((s, si) => { if (!PE_SEC.test(s.title || '')) return; const L = s.inputs || []; const byK = new Map(L.map((x) => [x.k, x])); const occ = new Map(); const occKey = new Set();
    L.forEach((g) => (g.brc || []).forEach((code, i) => { if (peIsExam(code) && !occ.has(code)) { occ.set(code, { k: g.k, i }); occKey.add(g.k + '|' + i); } }));
    if (!occ.size) return; const sm = { si, L, byK, occ, occKey }; m.secs[si] = sm; L.forEach((x) => m.inpSec.set(x, sm));
    /* the exams to offer: ones with something to fill in (menus like -EXAM-FULL only lead to other exams) */
    const has = {}; L.forEach((x) => { if (x.fixed || peGate(x)) return; const e = peLink(sm, x); if (e) has[e.code] = true; });
    const ord = [...occ.keys()].filter((c) => has[c] && !/^-EXAM-(FULL|PE)$/i.test(c)); const pri = ['-EXAM-BRIEF', '-EXAM-MOB']; sm.cat = [...pri.filter((c) => ord.includes(c)), ...ord.filter((c) => !pri.includes(c))]; });
  PE_M.set(t, { u: t._u, n: JSON.stringify((t.sections || []).map((s) => (s.inputs || []).length)), m }); return m; }
const peGate = (x) => !!(x && x.brc && x.brc.some(peIsExam));
const peGateOnly = (x) => peGate(x) && (x.opts || []).every((o, i) => peIsExam((x.brc || [])[i]) || /^-EXAM-/i.test(String(o).trim()));
/* the nearest exam above an input → { code, first } (first = the place that exam is shown from) */
function peLink(sm, x) { let cur = x; let n = 0; while (cur && cur.show && n++ < 8) { const P = sm.byK.get(cur.show.k); if (!P) return null; const code = (P.brc || [])[cur.show.i]; if (peIsExam(code)) return { code, first: sm.occKey.has(P.k + '|' + cur.show.i), via: cur }; cur = P; } return null; }
function peTicked(pr, sm) { if (Array.isArray(pr.exams)) return pr.exams; const a = pr.answers || {}; const out = []; /* older records: the exams answered the ezyVet way */ sm.L.forEach((g) => (g.brc || []).forEach((c, i) => { if (peIsExam(c) && a[g.k] === g.opts[i] && sm.cat.includes(c) && !out.includes(c)) out.push(c); })); return out; }
window.crShownHook = function (pr, inp) { if (!tfOn('pl2')) return null; try { const t = crTpl(pr.tpl); const m = peModel(t); const sm = m && m.inpSec.get(inp); if (!sm) return null;
  if (peGateOnly(inp)) return false; if (inp.show) { const a = pr.answers || {}; let cur = inp; let n = 0; while (cur && cur.show && n++ < 8) { const P = sm.byK.get(cur.show.k); if (!P) return false; const code = (P.brc || [])[cur.show.i];
      if (peIsExam(code)) return sm.occKey.has(P.k + '|' + cur.show.i) && peTicked(pr, sm).includes(code); if (a[cur.show.k] !== (P.opts || [])[cur.show.i]) return false; cur = P; } }
  return null; } catch (e) { return null; } };
function peExamOf(pr, sec, inp) { if (!tfOn('pl2')) return null; try { const m = peModel(crTpl(pr.tpl)); const sm = m && m.inpSec.get(inp); if (!sm) return null; const l = peLink(sm, inp); return l && l.first ? l.code : null; } catch (e) { return null; } }
function peOpts(pr, inp) { if (!tfOn('pl2')) return inp.opts; try { const m = peModel(crTpl(pr.tpl)); const sm = m && m.inpSec.get(inp); if (!sm || !peGate(inp)) return inp.opts; return inp.opts.filter((o, i) => !peIsExam((inp.brc || [])[i]) && !/^-EXAM-/i.test(String(o).trim())); } catch (e) { return inp.opts; } }
/* shown in the order of the pop-up (Brief exam first), questions that aren't part of an exam first */
function peSort(pr, t, si, ins) { if (!tfOn('pl2')) return ins; const m = peModel(t); const sm = m && m.secs[si]; if (!sm) return ins; const T = peTicked(pr, sm); const rank = (x) => { const l = peLink(sm, x); if (!l || !l.first) return -1; const i = sm.cat.indexOf(l.code); return i < 0 ? 999 : i; };
  return ins.map((x, i) => ({ x, i, r: rank(x) })).sort((a, b) => a.r - b.r || a.i - b.i).map((o) => o.x).filter((x) => T || true); }
function peBtn(pr, t, si) { if (!tfOn('pl2')) return ''; const m = peModel(t); const sm = m && m.secs[si]; if (!sm || !sm.cat.length) return ''; const T = peTicked(pr, sm); const r = typeof CR !== 'undefined' && CR.id ? crGet('crrec', CR.id) : null; const fin = r && r.status === 'final';
  return `<span class="pe-btn">${fin ? '' : `<button type="button" class="btn small" data-act="pe-pick" data-pr="${h(pr.id)}" data-si="${si}">🩺 Choose exams…</button>`}${T.length ? ` <span class="hint">${h(T.map(tsName).join(', '))}</span>` : ' <span class="hint">none chosen</span>'}</span>`; }
document.addEventListener('click', async (e) => { const el = e.target.closest && e.target.closest('[data-act=pe-pick]'); if (!el) return; e.preventDefault(); e.stopPropagation(); const r = typeof CR !== 'undefined' && CR.id ? crGet('crrec', CR.id) : null; if (!r || r.status === 'final') return; const pr = (r.procs || []).find((x) => x.id === el.dataset.pr); if (!pr) return;
  const t = crTpl(pr.tpl); const sm = (peModel(t) || { secs: {} }).secs[+el.dataset.si]; if (!sm) return; const T = peTicked(pr, sm);
  const ok = await askBox('🩺 Which exams?', `<div class="hint" style="margin-bottom:6px">Tick the exams to fill in — only these show under Physical examination.</div><div class="pe-list">${sm.cat.map((c) => `<label class="bk-radio" style="display:flex;margin:6px 0"><input type="checkbox" class="pe-cb" value="${h(c)}" ${T.includes(c) ? 'checked' : ''}> ${h(tsName(c))}</label>`).join('')}</div>`, 'Done', false, 'Cancel');
  if (!ok) return; const pick = window.PE_PICK || []; window.PE_PICK = null; pr.exams = sm.cat.filter((c) => pick.includes(c)); crSave(r); if (typeof crInvSync === 'function') crInvSync(r); if (window.Sync) Sync.soon(); renderAll(); }, true);
/* the ticks are read before the box closes */
document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('#askbox [data-act=ask-yes]'); if (!el) return; const cbs = (el.closest('#askbox') || document).querySelectorAll('.pe-cb'); if (!cbs.length) return; window.PE_PICK = [...cbs].filter((x) => x.checked).map((x) => x.value); }, true);
if (typeof SETUP !== 'undefined' && typeof U8_TRY !== 'undefined') [
  ['chk2605-pe', 'Check: 🩺 Choose exams and X boxes (🧪 test feature)', 'Settings → Clinical records → 🧪 Test features → switch on "Pick lists — X boxes and 🩺 Choose exams" for this device. Then open a record with a template that has Physical examination → 🩺 Choose exams… → tick Brief exam and Female exam → Done: only those show, each with its own sub-heading (also in 🖨 Record PDF). In Identification, choose Brand "freeze brand X on nearside rump" → type in the box where the X was.', 'u13:rec'],
].forEach(([id, t, tryIt, go]) => { U8_TRY[id] = tryIt; U8_TO[id] = go; if (SETUP.some((x) => x.id === id)) return; SETUP.push({ id, t, steps: [tryIt, `<button type="button" class="btn small" data-act="u8-go" data-go="${go}">➡️ Take me there</button>`, 'If it does what you want, tick <b>✓ Done</b>. If not, tell Claude what\'s wrong.'] }); });
window.peModel = peModel;
