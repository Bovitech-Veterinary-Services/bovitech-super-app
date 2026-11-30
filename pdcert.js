/* Bovitech Super App — v2.57: PD certificates from the RFID file (Gallagher HR5 reader), and Word (.docx) / PDF files for every certificate.
   · Records → Certificates (or the preg testing procedure) → 📥 RFID file: each EID with its result (Pregnant / Not detectably pregnant / Recheck).
     Results the app doesn't recognise are asked about once and remembered (Settings → Templates isn't needed).
   · Certificates and reports → 📤 Word / PDF: download the Word file and the PDF, share them (phones: email, WhatsApp, OneDrive app),
     or save both straight into a folder on this computer — e.g. a OneDrive folder, so they sync to OneDrive by themselves.
   The Word file and the PDF are made here in the app from the certificate's wording (no internet needed). */
'use strict';

/* ---------------- the RFID file (from the HR5 reader) ---------------- */
const PDC_P = /^(p|preg|pregnant|dp|in ?calf|ic|pic|yes|y|positive|pos|\+)$/i;
const PDC_N = /^(ndp|n\.d\.p\.?|empty|e|mt|np|not ?(detectably )?preg(nant)?|no|n|dry|open|negative|neg|-)$/i;
const PDC_RC = /^(r|recheck|re-check|\?|unsure)$/i;
const PDC_RES = { P: 'Pregnant', NDP: 'Not detectably pregnant', R: 'Recheck' };
const pdcMap = () => ((crCfg('pdmap') || {}).map || {});
function pdcStatus(v) { const s = String(v || '').trim(); if (!s) return null; const m = pdcMap()[s.toLowerCase()]; if (m) return m; if (PDC_P.test(s)) return 'P'; if (PDC_N.test(s)) return 'NDP'; if (PDC_RC.test(s)) return 'R'; return '?'; }
function pdcCsvRows(text) { const rows = []; let row = [], cur = '', q = false; const t = String(text || '').replace(/^﻿/, '');
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ',' || c === '\t' || c === ';') { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += c; }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); } return rows.filter((r) => r.some((x) => String(x).trim())); }
const pdcEid = (v) => { const raw = String(v || '').trim(); const d = raw.replace(/\D/g, ''); if (d.length === 15) return d.slice(0, 3) + ' ' + d.slice(3); return d.length >= 8 ? raw : ''; };
function pdcParse(text) {
  const rows = pdcCsvRows(text); const hi = rows.findIndex((r) => r.some((x) => /electronic id|\beid\b|rfid/i.test(x))); if (hi < 0) throw new Error('No "Electronic ID" column — is this the RFID file from the reader?');
  const H = rows[hi].map((x) => String(x).trim()); const col = (re, not) => H.findIndex((x, i) => i !== not && re.test(x));
  const cE = col(/electronic id|\beid\b|rfid/i); const cT = col(/tag number|visual|\bvid\b|management tag|^tag$/i, cE); const cD = col(/^date|time/i); const cG = col(/draft/i); const cN = col(/^notes?$/i); const cS = col(/\bpd\b|preg|status|result/i, cE);
  const out = []; rows.slice(hi + 1).forEach((r) => { const eid = pdcEid(r[cE]); if (!eid) return; out.push({ eid, tag: cT >= 0 ? String(r[cT] || '').trim() : '', raw: cS >= 0 ? String(r[cS] || '').trim() : '', at: cD >= 0 ? String(r[cD] || '').trim() : '', grp: cG >= 0 ? String(r[cG] || '').trim() : '', note: cN >= 0 ? String(r[cN] || '').trim() : '' }); });
  return { statusCol: cS >= 0 ? H[cS] : null, rows: out };
}
async function pdcImport(r, pr, file) {
  let p; try { p = pdcParse(await file.text()); } catch (e) { toast(e.message || "Couldn't read that file"); return; }
  if (!p.rows.length) { toast('No EIDs found in ' + file.name); return; }
  let all = null; if (!p.statusCol || p.rows.every((x) => !x.raw)) { // no results in the file
    const ok = await askBox('No pregnancy results in this file', `<p>${p.rows.length} EIDs, but no pregnancy result column. Mark them all as:</p><div class="cr-chks"><label class="bk-radio"><input type="radio" name="pdcall" data-ask="all" value="P" checked> Pregnant</label><label class="bk-radio"><input type="radio" name="pdcall" data-ask="all" value="NDP"> Not detectably pregnant</label></div>`, 'Add them', false, 'Cancel');
    if (!ok) return; all = ASK_FORM.all || 'P'; }
  const unk = [...new Set(p.rows.filter((x) => !all && x.raw && pdcStatus(x.raw) === '?').map((x) => x.raw))];
  if (unk.length) { // results the app doesn't know yet: asked once, remembered for next time
    const ok = await askBox('What do these results mean?', `<p>The RFID file has result${unk.length === 1 ? '' : 's'} the app doesn't know yet. Choose what each means — it's remembered for next time.</p>${unk.map((u, i) => `<div class="f"><label for="pdcu-${i}">“${h(u)}” (${p.rows.filter((x) => x.raw === u).length} head)</label><select id="pdcu-${i}" data-ask="u${i}"><option value="P">Pregnant</option><option value="NDP">Not detectably pregnant</option><option value="R">Recheck</option><option value="-">Leave these out</option></select></div>`).join('')}`, 'Save and add', false, 'Cancel');
    if (!ok) return; let c = crCfg('pdmap'); if (!c) { c = { id: 'pdmap', cfg: 'pdmap', name: 'HR5 results', map: {} }; D.crcfg.push(c); } c.map = { ...(c.map || {}) }; unk.forEach((u, i) => { c.map[u.toLowerCase()] = ASK_FORM['u' + i] || 'P'; }); touch(c); }
  const seen = new Map(); p.rows.forEach((x) => seen.set(x.eid, x)); const dup = p.rows.length - seen.size; // scanned twice: the last scan counts
  pr.animals = pr.animals || []; let add = 0, upd = 0, skip = 0;
  seen.forEach((x) => { const res = all || (x.raw ? pdcStatus(x.raw) : null); if (!res || res === '-' || res === '?') { skip++; return; } const ex = pr.animals.find((a) => a.eid === x.eid);
    if (ex) { if (ex.res !== res) upd++; ex.res = res; if (x.tag && !ex.tag) ex.tag = x.tag; } else { pr.animals.push({ n: pr.animals.length + 1, eid: x.eid, tag: x.tag || '', res, days: null, t: Date.now(), src: 'hr5', at: x.at }); add++; } });
  pr.hr5 = [...(pr.hr5 || []), { file: file.name, at: Date.now(), n: seen.size }];
  touch(r); if (typeof crInvSync === 'function') crInvSync(r); save(); Sync.soon(); renderAll();
  const c = crPdSummary(pr); toast(`${file.name}: ${add} added${upd ? `, ${upd} changed` : ''}${skip ? `, ${skip} left out` : ''}${dup ? ` (${dup} scanned twice — the last scan counts)` : ''} · now ${c.P + c.H} pregnant, ${c.NDP} NDP${c.R ? `, ${c.R} recheck` : ''}`);
}
function pdcHr5Btn(pr) { return `<label class="btn small" style="cursor:pointer" title="The session file from the RFID reader (Gallagher HR5, .csv): EIDs with their pregnancy result">📥 RFID file<input type="file" accept=".csv,text/csv,text/plain" data-pdchr5="${pr.id}" hidden></label>`; }
function pdcProcExtra(r, pr, sfx = '') { const n = (pr.animals || []).filter((x) => x.eid).length; const last = (pr.hr5 || []).slice(-1)[0];
  return `<div class="f" style="margin-top:6px"><label for="pdc-desc-${pr.id}${sfx}">Description of cattle (for the certificate)</label><input id="pdc-desc-${pr.id}${sfx}" data-crpr="${pr.id}" data-k="desc" value="${h(pr.desc || '')}"></div>
    ${n ? `<div class="cr-row"><span class="hint">${n} NLIS EID${n === 1 ? '' : 's'}${last ? ` · last file ${h(last.file)}` : ''}</span><span style="flex:1"></span><button class="btn small" data-act="pdc-eids" data-pr="${pr.id}">👁 EIDs and results</button></div>` : ''}`; }
function pdcCertBlock(r) { if (!r || r.status === 'final') return ''; const L = typeof crPdProcs === 'function' ? crPdProcs(r) : [];
  return `<div class="cr-item pdc-block"><div class="lbl">Preg testing results for the PD certificate</div>${L.length ? L.map((pr, i) => { const c = crPdSummary(pr); return `${L.length > 1 ? `<div class="hint" style="margin-top:4px"><b>${h(crPatName(r, pr.pat) || 'Preg test ' + (i + 1))}</b></div>` : ''}
    <div class="cr-row">${pdcHr5Btn(pr)}<span class="hint">${c.n ? `${c.n} examined — ${c.P + c.H} pregnant · ${c.NDP} not detectably pregnant${c.R ? ` · ${c.R} recheck` : ''}` : 'No results yet'}</span></div>${pdcProcExtra(r, pr, 'c')}`; }).join('')
    : `<div class="cr-row"><label class="btn small" style="cursor:pointer">📥 RFID file<input type="file" accept=".csv,text/csv,text/plain" data-pdchr5="__new" hidden></label><span class="hint">Adds a preg testing procedure to this record with the results from the file.</span></div>`}</div>`; }
window.pdcCertBlock = pdcCertBlock;
function pdcEidsOpen(r, pr) { const L = (pr.animals || []).filter((x) => x.eid);
  openSheet(`NLIS EIDs — ${L.length} head`, `<div class="hint" style="margin-bottom:6px">Change a result or take an animal off. Saved when you tap Save.</div>
    <div class="actions" style="margin-bottom:6px"><button type="button" class="btn small" data-act="pdc-eidall" data-v="P">All pregnant</button><button type="button" class="btn small" data-act="pdc-eidall" data-v="NDP">All NDP</button></div>
    <table class="ezy-t"><tr><th>#</th><th>NLIS EID</th><th>Result</th><th></th></tr>${L.map((x, i) => `<tr data-eidrow="${h(x.eid)}"><td>${i + 1}</td><td>${h(x.eid)}${x.tag ? ` <span class="hint">tag ${h(x.tag)}</span>` : ''}</td><td><select data-eidres aria-label="Result for ${h(x.eid)}">${Object.entries(PDC_RES).map(([k, l]) => `<option value="${k}" ${(x.res === 'H' ? 'P' : x.res) === k ? 'selected' : ''}>${l}</option>`).join('')}</select></td><td><label class="bk-radio"><input type="checkbox" data-eidoff> take off</label></td></tr>`).join('')}</table>`, () => {
    document.querySelectorAll('[data-eidrow]').forEach((tr) => { const a = pr.animals.find((x) => x.eid === tr.dataset.eidrow); if (!a) return; if (tr.querySelector('[data-eidoff]').checked) { pr.animals = pr.animals.filter((x) => x !== a); return; } const v = tr.querySelector('[data-eidres]').value; if (!(a.res === 'H' && v === 'P')) a.res = v; });
    pr.animals.forEach((a, i) => (a.n = i + 1)); touch(r); if (typeof crInvSync === 'function') crInvSync(r); save(); Sync.soon(); setTimeout(renderAll, 0); return true; });
}

/* ---------------- the certificate as blocks (from its HTML) → Word and PDF ---------------- */
function pdcBlocks(html) { // paragraphs, list items and tables, each a list of runs {text, b, i, u} / {br} / {img}
  const t = document.createElement('template'); t.innerHTML = html; const out = [];
  const runsOf = (node, st, acc) => { node.childNodes.forEach((c) => { if (c.nodeType === 3) { const tx = c.textContent.replace(/\s+/g, ' '); if (tx) acc.push({ text: tx, ...st }); return; } if (c.nodeType !== 1) return; const tg = c.tagName;
    if (tg === 'BR') { acc.push({ br: true }); return; } if (tg === 'IMG') { if (/^data:image\//.test(c.getAttribute('src') || '')) acc.push({ img: c.getAttribute('src') }); return; }
    if (['TABLE', 'UL', 'OL'].includes(tg)) return; const s2 = { ...st }; if (tg === 'B' || tg === 'STRONG' || tg === 'TH') s2.b = true; if (tg === 'I' || tg === 'EM') s2.i = true; if (tg === 'U') s2.u = true; runsOf(c, s2, acc); }); return acc; };
  const trim = (rs) => { while (rs.length && rs[0].text != null && !rs[0].text.trim()) rs.shift(); while (rs.length && rs[rs.length - 1].text != null && !rs[rs.length - 1].text.trim()) rs.pop(); if (rs.length && rs[0].text) rs[0] = { ...rs[0], text: rs[0].text.replace(/^\s+/, '') }; const l = rs.length - 1; if (l >= 0 && rs[l].text) rs[l] = { ...rs[l], text: rs[l].text.replace(/\s+$/, '') }; return rs; };
  const align = (el) => { const m = /text-align\s*:\s*(center|right|left|justify)/i.exec(el.getAttribute && el.getAttribute('style') || ''); return m ? m[1].toLowerCase() : null; };
  const walk = (node, inherited) => { node.childNodes.forEach((c) => { if (c.nodeType === 3) { if (c.textContent.trim()) out.push({ t: 'p', runs: trim([{ text: c.textContent.replace(/\s+/g, ' ') }]), align: inherited }); return; } if (c.nodeType !== 1) return; const tg = c.tagName;
    if (/^H[1-4]$/.test(tg)) { out.push({ t: 'p', head: +tg[1], runs: trim(runsOf(c, { b: true }, [])), align: align(c) || inherited }); return; }
    if (tg === 'P') { const hasBlock = c.querySelector('table,ul,ol'); out.push({ t: 'p', runs: trim(runsOf(c, {}, [])), align: align(c) || inherited }); if (hasBlock) walk(c, inherited); return; }
    if (tg === 'UL' || tg === 'OL') { let n = 0; c.querySelectorAll(':scope > li').forEach((li) => { n++; out.push({ t: 'li', ord: tg === 'OL', n, runs: trim(runsOf(li, {}, [])) }); const sub = li.querySelector('ul,ol'); if (sub) walk(li, inherited); }); return; }
    if (tg === 'TABLE') { const rows = []; c.querySelectorAll('tr').forEach((tr) => rows.push({ cells: [...tr.children].map((td) => { const rs = trim(runsOf(td, td.tagName === 'TH' ? { b: true } : {}, [])); const paras = [[]]; rs.forEach((x) => { if (x.br) paras.push([]); else paras[paras.length - 1].push(x); }); return { th: td.tagName === 'TH', span: +td.getAttribute('colspan') || 1, paras: paras.map(trim) }; }) }));
      out.push({ t: 'table', pdt: c.classList.contains('pdt'), rows }); return; }
    if (tg === 'IMG') { const s = c.getAttribute('src') || ''; if (/^data:image\//.test(s)) out.push({ t: 'p', runs: [{ img: s }] }); return; }
    if (tg === 'DIV' || tg === 'SECTION' || tg === 'SPAN' && !c.textContent.trim()) { walk(c, align(c) || inherited); return; }
    out.push({ t: 'p', runs: trim(runsOf(c, {}, [])), align: inherited }); }); };
  walk(t.content, null); return out.filter((b) => b.t !== 'p' || b.runs.length);
}
function pdcModel(r, docId) { // everything the files need, in one place
  const doc = (r.docs || []).find((d) => d.id === docId); const tpl = doc && crDocTpl(doc.tpl); if (!tpl) return null;
  const v = crVetInfo(doc.vet); const br = crBrand(); const blocks = pdcBlocks(crDocBodyHtml(tpl, doc, r, null));
  const head = tpl.head === 'none' ? null : tpl.head === 'practice' || !doc.vet ? { kind: 'practice', lines: (br.lines || []).slice(), logo: br.logo || '' }
    : { kind: tpl.head === 'vetleft' ? 'left' : 'right', lines: [[v.name, v.quals].filter(Boolean).join(' '), ...(v.reg ? ['Veterinary Surgeons’ Board of Western Australia', 'Registration ' + v.reg] : []), v.phone, v.email].filter(Boolean), logo: br.logo || '' };
  const foot = tpl.foot === 'sig' ? { sig: v.img || '', name: [v.name, v.quals].filter(Boolean).join(' '), date: crDMY(doc.signed || bkToday()) } : null;
  const idLine = doc.code && /^BVS-/.test(doc.code) ? `Certificate no. ${doc.code} · Version ${doc.ver || 1}` : '';
  const b = IDX.biz.get(r.bid); const initials = ((SBAuth.list || []).find((s) => s.id === doc.vet) || {}).initials || ''; const short = crIsPdTpl(tpl) ? 'PD cert' : tpl.name;
  const name = `${String(doc.date || r.date || bkToday()).replace(/-/g, '')} ${initials ? initials + ' - ' : ''}${(b ? b.tradingName || b.name : 'Certificate')} ${short}`.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim();
  return { doc, tpl, head, blocks, foot, idLine, name, title: tpl.name };
}
const pdcImgCache = new Map();
function pdcImgSize(src) { if (pdcImgCache.has(src)) return Promise.resolve(pdcImgCache.get(src)); return new Promise((res) => { const im = new Image(); im.onload = () => { const s = { w: im.naturalWidth || 100, h: im.naturalHeight || 50, el: im }; pdcImgCache.set(src, s); res(s); }; im.onerror = () => res({ w: 100, h: 50 }); im.src = src; }); }
const pdcPngCache = new Map();
async function pdcPng(src) { // Word and the PDF want PNG or JPEG, and no bigger than they need (a big logo would make every file huge)
  if (pdcPngCache.has(src)) return pdcPngCache.get(src); const s = await pdcImgSize(src); const jpg = /^data:image\/jpe?g;/i.test(src); const k = Math.min(1, 900 / Math.max(s.w, s.h));
  if (k === 1 && /^data:image\/(png|jpe?g);/i.test(src)) { pdcPngCache.set(src, src); return src; }
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(s.w * k)); c.height = Math.max(1, Math.round(s.h * k)); const x = c.getContext('2d'); if (jpg) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } if (s.el) x.drawImage(s.el, 0, 0, c.width, c.height);
  const out = jpg ? c.toDataURL('image/jpeg', 0.9) : c.toDataURL('image/png'); pdcPngCache.set(src, out); return out; }

/* ---------------- Word (.docx) ---------------- */
const pdcX = (s) => String(s ?? '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
async function pdcDocx(m) {
  if (!window.JSZip) throw new Error('The Word tool is still loading — try again in a moment');
  const zip = new JSZip(); const media = []; let rid = 10; const EMU = 9525; // 1px = 9525 EMU
  const addImg = async (src, maxW, maxH, part) => { const png = await pdcPng(src); const s = await pdcImgSize(src); const k = Math.min(maxW / s.w, maxH / s.h, 1); const w = Math.round(s.w * k), hh = Math.round(s.h * k); const ext = /jpe?g/i.test(png.slice(0, 30)) ? 'jpeg' : 'png'; const id = 'rId' + rid++; const fn = `image${media.length + 1}.${ext}`; media.push({ id, fn, data: png.split(',')[1], part });
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${w * EMU}" cy="${hh * EMU}"/><wp:docPr id="${rid}" name="${fn}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${rid}" name="${fn}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${w * EMU}" cy="${hh * EMU}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`; };
  const run = async (x, part, sz) => { if (x.br) return '<w:r><w:br/></w:r>'; if (x.img) return addImg(x.img, 220, 70, part); const pr = `${x.b ? '<w:b/>' : ''}${x.i ? '<w:i/>' : ''}${x.u ? '<w:u w:val="single"/>' : ''}${sz ? `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>` : ''}`; return `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ''}<w:t xml:space="preserve">${pdcX(x.text)}</w:t></w:r>`; };
  const runs = async (rs, part, sz) => (await Promise.all(rs.map((x) => run(x, part, sz)))).join('');
  const para = async (rs, o = {}) => `<w:p><w:pPr>${o.keep ? '<w:keepNext/>' : ''}<w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? 160}" w:line="${o.line || 276}" w:lineRule="auto"/>${o.ind ? `<w:ind w:left="${o.ind}" w:hanging="300"/>` : ''}${o.align ? `<w:jc w:val="${o.align === 'justify' ? 'both' : o.align}"/>` : ''}</w:pPr>${await runs(rs, o.part || 'doc', o.sz)}</w:p>`;
  const body = [];
  for (const b of m.blocks) {
    if (b.t === 'p') body.push(await para(b.runs, { align: b.align, sz: b.head ? 24 : null, before: b.head ? 240 : 0, after: b.head ? 360 : 200, keep: !!b.head }));
    else if (b.t === 'li') body.push(await para([{ text: (b.ord ? b.n + '.' : '•') + '\t' }, ...b.runs], { ind: 600, after: 60 }));
    else if (b.t === 'table') { const cols = Math.max(...b.rows.map((r0) => r0.cells.reduce((s, c) => s + c.span, 0))); const W = 9638; const cw = Math.floor(W / cols);
      const rowsX = []; for (const r0 of b.rows) { const cells = []; for (const c of r0.cells) { const ps = []; for (const p of c.paras.length ? c.paras : [[]]) ps.push(await para(p.map((x) => (b.pdt && c.th ? { ...x, b: true, u: true } : x)), { after: 0, line: 240, align: b.pdt ? (c.th || r0.cells.length === 3 && c !== r0.cells[2] ? 'center' : 'left') : null }));
          cells.push(`<w:tc><w:tcPr><w:tcW w:w="${cw * c.span}" w:type="dxa"/>${c.span > 1 ? `<w:gridSpan w:val="${c.span}"/>` : ''}${b.pdt && !c.th && c !== r0.cells[2] ? '<w:vAlign w:val="center"/>' : ''}${c.th && !b.pdt ? '<w:shd w:val="clear" w:color="auto" w:fill="F1F1F1"/>' : ''}</w:tcPr>${ps.join('')}</w:tc>`); }
        rowsX.push(`<w:tr>${r0.cells.some((c) => c.th) ? '<w:trPr><w:tblHeader/></w:trPr>' : ''}${cells.join('')}</w:tr>`); }
      const bd = (k) => `<w:${k} w:val="single" w:sz="4" w:space="0" w:color="000000"/>`;
      body.push(`<w:tbl><w:tblPr><w:tblW w:w="${W}" w:type="dxa"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(bd).join('')}</w:tblBorders><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${Array(cols).fill(`<w:gridCol w:w="${cw}"/>`).join('')}</w:tblGrid>${rowsX.join('')}</w:tbl>`, '<w:p><w:pPr><w:spacing w:after="120"/></w:pPr></w:p>'); }
  }
  if (m.foot) { body.push(await para([{ text: 'Regards,' }], { before: 240, after: 60, keep: true })); if (m.foot.sig) body.push(`<w:p><w:pPr><w:keepNext/><w:spacing w:after="0"/></w:pPr>${await addImg(m.foot.sig, 180, 60, 'doc')}</w:p>`); body.push(await para([{ text: m.foot.name }], { after: 0, keep: true }), await para([{ text: m.foot.date }], { after: 120 })); }
  if (m.idLine) body.push(await para([{ text: m.idLine }], { sz: 18, before: 240 }));
  // header: the vet's (or practice's) details and the logo, side by side
  let hdr = ''; if (m.head) { const lines = (await Promise.all(m.head.lines.map((l, i) => para([{ text: l, b: i === 0 }], { after: 0, line: 240, sz: 18, align: m.head.kind === 'left' ? 'left' : 'right' })))).join('') || '<w:p/>';
    const logo = m.head.logo ? `<w:p><w:pPr><w:jc w:val="${m.head.kind === 'left' ? 'right' : 'left'}"/></w:pPr>${await addImg(m.head.logo, 210, 95, 'hdr')}</w:p>` : '<w:p/>';
    const cell = (x, w) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>${x}</w:tc>`; const nb = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((k) => `<w:${k} w:val="nil"/>`).join('');
    hdr = `<w:tbl><w:tblPr><w:tblW w:w="9638" w:type="dxa"/><w:tblBorders>${nb}</w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="5400"/><w:gridCol w:w="4238"/></w:tblGrid><w:tr>${m.head.kind === 'left' ? cell(lines, 5400) + cell(logo, 4238) : cell(logo, 5400) + cell(lines, 4238)}</w:tr></w:tbl><w:p><w:pPr><w:spacing w:after="120"/></w:pPr></w:p>`; }
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  const fld = (code) => `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ${code} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`;
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${body.join('')}<w:sectPr>${m.head ? '<w:headerReference w:type="default" r:id="rIdH"/>' : ''}<w:footerReference w:type="default" r:id="rIdF"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="454" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  if (m.head) zip.file('word/header1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}>${hdr}</w:hdr>`);
  zip.file('word/footer1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t xml:space="preserve">Page </w:t></w:r>${fld('PAGE')}<w:r><w:t xml:space="preserve"> of </w:t></w:r>${fld('NUMPAGES')}<w:r><w:t>.</w:t></w:r></w:p></w:ftr>`);
  zip.file('word/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-AU"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`);
  const rels = (part) => media.filter((x) => x.part === part).map((x) => `<Relationship Id="${x.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${x.fn}"/>`).join('');
  zip.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${m.head ? '<Relationship Id="rIdH" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>' : ''}<Relationship Id="rIdF" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>${rels('doc')}</Relationships>`);
  if (m.head) zip.file('word/_rels/header1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels('hdr')}</Relationships>`);
  media.forEach((x) => zip.file('word/media/' + x.fn, x.data, { base64: true }));
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>${m.head ? '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>' : ''}<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>`);
  return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

/* ---------------- PDF ---------------- */
const pdcAnsi = (s) => String(s).replace(/[✓✔]/g, 'v').replace(/[✗✘]/g, 'x').replace(/[⚠]/g, '!').replace(/[^\x00-\xFF‘’“”–—…•€]/g, '');
async function pdcPdf(m) {
  const J = window.jspdf && window.jspdf.jsPDF; if (!J) throw new Error('The PDF tool is still loading — try again in a moment');
  const pdf = new J({ unit: 'pt', format: 'a4' }); const PW = 595.28, PH = 841.89, ML = 56.7, MR = 56.7, MB = 60; const CW = PW - ML - MR; const FS = 11; const LH = FS * 1.35;
  const imgs = {}; const prep = async (src) => { if (!src || imgs[src]) return; const png = await pdcPng(src); const s = await pdcImgSize(src); imgs[src] = { png, w: s.w, h: s.h, fmt: /jpe?g/i.test(png.slice(0, 30)) ? 'JPEG' : 'PNG' }; };
  if (m.head && m.head.logo) await prep(m.head.logo); if (m.foot && m.foot.sig) await prep(m.foot.sig); for (const b of m.blocks) for (const x of b.runs || []) if (x.img) await prep(x.img);
  const font = (x, sz) => { pdf.setFont('times', x.b && x.i ? 'bolditalic' : x.b ? 'bold' : x.i ? 'italic' : 'normal'); pdf.setFontSize(sz || FS); };
  // the header on every page
  let headH = 30; const drawHead = () => { if (!m.head) return; let y = 36; const lg = m.head.logo && imgs[m.head.logo]; let lw = 0, lh = 0; if (lg) { const k = Math.min(175 / lg.w, 82 / lg.h); lw = lg.w * k; lh = lg.h * k; }
    const left = m.head.kind === 'left'; if (lg) pdf.addImage(lg.png, lg.fmt, left ? PW - MR - lw : ML, y - 6, lw, lh);
    m.head.lines.forEach((l, i) => { font({ b: i === 0 }, 9); const tx = pdcAnsi(l); if (left) pdf.text(tx, ML, y + i * 10.5); else pdf.text(tx, PW - MR, y + i * 10.5, { align: 'right' }); });
    headH = Math.max(lh, m.head.lines.length * 10.5) + 36 + 14; };
  drawHead(); let y = headH + 10; const top = () => headH + 10; const newPage = () => { pdf.addPage(); drawHead(); y = top(); };
  // words with their style, wrapped to a width
  const tokens = (rs) => { const out = []; rs.forEach((x) => { if (x.br) { out.push({ br: true }); return; } if (x.img) { out.push({ img: x.img }); return; } pdcAnsi(x.text).split(/(\s+)/).forEach((w) => { if (w) out.push({ w, st: x }); }); }); return out; };
  const wrap = (rs, width, sz) => { const lines = [[]]; let lw = 0; tokens(rs).forEach((t) => { if (t.br) { lines.push([]); lw = 0; return; } if (t.img) { lines[lines.length - 1].img = t.img; return; } font(t.st, sz); const tw = pdf.getTextWidth(t.w); const sp = /^\s+$/.test(t.w);
      if (lw + tw > width && !sp && lines[lines.length - 1].length) { lines.push([]); lw = 0; } if (sp && !lines[lines.length - 1].length) return; lines[lines.length - 1].push({ ...t, tw }); lw += tw; }); return lines.map((l) => { while (l.length && /^\s+$/.test(l[l.length - 1].w)) l.pop(); return l; }); };
  const lineW = (l) => l.reduce((s, t) => s + t.tw, 0);
  const drawLine = (l, x0, yy, width, align, sz) => { const w = lineW(l); let x = align === 'center' ? x0 + (width - w) / 2 : align === 'right' ? x0 + width - w : x0; l.forEach((t) => { font(t.st, sz); pdf.text(t.w, x, yy); if (t.st.u && !/^\s+$/.test(t.w)) { pdf.setLineWidth(0.6); pdf.line(x, yy + 1.5, x + t.tw, yy + 1.5); } else if (t.st.u) { pdf.setLineWidth(0.6); pdf.line(x, yy + 1.5, x + t.tw, yy + 1.5); } x += t.tw; }); };
  const drawImg = (src, maxW, maxH) => { const im = imgs[src]; if (!im) return; const k = Math.min(maxW / im.w, maxH / im.h, 1); const w = im.w * k, hh = im.h * k; if (y + hh > PH - MB) newPage(); pdf.addImage(im.png, im.fmt, ML, y, w, hh); y += hh + 4; };
  const paraOut = (rs, o = {}) => { const sz = o.sz || FS; const lh = sz * 1.35; const x0 = ML + (o.ind || 0); const lines = wrap(rs, CW - (o.ind || 0), sz); if (o.keep && y + lh * Math.min(lines.length, 3) + 40 > PH - MB) newPage();
    lines.forEach((l) => { if (l.img) { drawImg(l.img, 220, 60); if (!l.length) return; } if (y + lh > PH - MB) newPage(); drawLine(l, x0, y + sz, CW - (o.ind || 0), o.align, sz); y += lh; }); y += o.after ?? 8; };
  for (const b of m.blocks) {
    if (b.t === 'p') { if (b.head) y += 6; paraOut(b.runs, { align: b.align, sz: b.head ? 12 : FS, after: b.head ? 14 : 9, keep: !!b.head }); }
    else if (b.t === 'li') { const lab = b.ord ? b.n + '.' : '•'; font({}, FS); if (y + LH > PH - MB) newPage(); pdf.text(lab, ML + 8, y + FS); paraOut(b.runs, { ind: 26, after: 3 }); }
    else if (b.t === 'table') { const cols = Math.max(...b.rows.map((r0) => r0.cells.reduce((s, c) => s + c.span, 0))); const cw = CW / cols; const pad = 4; const lh = FS * 1.2;
      y += 4; for (const r0 of b.rows) { let x = ML; const cells = r0.cells.map((c, ci) => { const w = cw * c.span; const lines = []; c.paras.forEach((p) => { const st = p.map((t) => (b.pdt && c.th ? { ...t, b: true, u: true } : t)); const L = wrap(st.length ? st : [{ text: '' }], w - pad * 2, FS); lines.push(...(L.length ? L : [[]])); });
          const al = b.pdt ? (c.th || (r0.cells.length === 3 && ci < 2) ? 'center' : 'left') : 'left'; const o = { x, w, lines, al, th: c.th, vc: b.pdt && !c.th && ci < 2 }; x += w; return o; });
        let done = 0; const total = Math.max(1, ...cells.map((c) => c.lines.length));
        while (done < total) { let room = Math.floor((PH - MB - y - pad * 2) / lh); if (room < 2 && done === 0 || room < 1) { newPage(); room = Math.floor((PH - MB - y - pad * 2) / lh); } const n = Math.min(room, total - done); const hh = n * lh + pad * 2;
          cells.forEach((c) => { if (c.th && !b.pdt) { pdf.setFillColor(241, 241, 241); pdf.rect(c.x, y, c.w, hh, 'F'); } pdf.setLineWidth(0.6); pdf.rect(c.x, y, c.w, hh);
            let part; let yy; if (c.vc && c.lines.length <= n && done === 0) { part = c.lines; yy = y + (hh - part.length * lh) / 2; } else if (c.vc) { part = done === 0 ? c.lines.slice(0, n) : []; yy = y + pad; } else { part = c.lines.slice(done, done + n); yy = y + pad; }
            part.forEach((l, i) => drawLine(l, c.x + pad, yy + i * lh + FS * 0.95, c.w - pad * 2, c.al, FS)); });
          y += hh; done += n; if (done < total) newPage(); } }
      y += 12; }
  }
  if (m.foot) { if (y + 110 > PH - MB) newPage(); y += 8; paraOut([{ text: 'Regards,' }], { after: 2 }); if (m.foot.sig && imgs[m.foot.sig]) drawImg(m.foot.sig, 170, 50); else y += 30; paraOut([{ text: m.foot.name }], { after: 0 }); paraOut([{ text: m.foot.date }], { after: 6 }); }
  if (m.idLine) paraOut([{ text: m.idLine }], { sz: 8, after: 0 });
  const n = pdf.getNumberOfPages(); for (let i = 1; i <= n; i++) { pdf.setPage(i); font({}, 10); const s1 = 'Page ', s2 = String(i), s3 = ' of ', s4 = String(n), s5 = '.'; font({}, 10); const w1 = pdf.getTextWidth(s1), w3 = pdf.getTextWidth(s3), w5 = pdf.getTextWidth(s5); font({ b: true }, 10); const w2 = pdf.getTextWidth(s2), w4 = pdf.getTextWidth(s4);
    let x = (PW - (w1 + w2 + w3 + w4 + w5)) / 2; const yy = PH - 30; font({}, 10); pdf.text(s1, x, yy); x += w1; font({ b: true }, 10); pdf.text(s2, x, yy); x += w2; font({}, 10); pdf.text(s3, x, yy); x += w3; font({ b: true }, 10); pdf.text(s4, x, yy); x += w4; font({}, 10); pdf.text(s5, x, yy); }
  pdf.setProperties({ title: m.name, author: m.foot ? m.foot.name : 'Bovitech Veterinary Services', creator: 'Bovitech Super App' });
  return pdf.output('blob');
}

/* ---------------- saving, sharing, and a folder on this computer (OneDrive) ---------------- */
const pdcIdb = () => new Promise((res, rej) => { const q = indexedDB.open('bvp-files', 1); q.onupgradeneeded = () => q.result.createObjectStore('h'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
async function pdcDirGet() { try { const db = await pdcIdb(); return await new Promise((res) => { const t = db.transaction('h').objectStore('h').get('certdir'); t.onsuccess = () => res(t.result || null); t.onerror = () => res(null); }); } catch (e) { return null; } }
async function pdcDirSet(hd) { const db = await pdcIdb(); await new Promise((res) => { const t = db.transaction('h', 'readwrite'); t.objectStore('h').put(hd, 'certdir'); t.oncomplete = res; t.onerror = res; }); }
const pdcCanFolder = () => typeof window.showDirectoryPicker === 'function';
async function pdcPickDir() { if (!pdcCanFolder()) { toast('Saving to a folder works in Chrome or Edge on a computer'); return null; } try { const hd = await window.showDirectoryPicker({ id: 'bvp-certs', mode: 'readwrite' }); await pdcDirSet(hd); return hd; } catch (e) { return null; } }
async function pdcFiles(r, docId) { const m = pdcModel(r, docId); if (!m) throw new Error('That certificate has gone'); const [docx, pdf] = await Promise.all([pdcDocx(m), pdcPdf(m)]);
  return { m, docx: new File([docx], m.name + '.docx', { type: docx.type }), pdf: new File([pdf], m.name + '.pdf', { type: 'application/pdf' }) }; }
async function pdcSaveToFolder(files, pick) { let hd = pick ? null : await pdcDirGet(); if (!hd) hd = await pdcPickDir(); if (!hd) return false;
  try { if ((await hd.queryPermission({ mode: 'readwrite' })) !== 'granted' && (await hd.requestPermission({ mode: 'readwrite' })) !== 'granted') { toast('The folder needs permission to save'); return false; }
    for (const f of files) { const fh = await hd.getFileHandle(f.name, { create: true }); const w = await fh.createWritable(); await w.write(f); await w.close(); } toast(`✓ Saved to “${hd.name}”: ${files.map((f) => f.name).join(' and ')}`); return true; }
  catch (e) { console.warn(e); toast("Couldn't save to that folder — choose it again"); return false; } }
async function pdcExportSheet(r, docId) {
  const doc = (r.docs || []).find((d) => d.id === docId); const tpl = doc && crDocTpl(doc.tpl); if (!tpl) return; const m = pdcModel(r, docId); const dir = await pdcDirGet();
  const canShare = !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] }));
  openSheet(`${tpl.name}${doc.code ? ' — ' + crDocNo(doc) : ''}`, `<div class="hint" style="margin-bottom:8px">Files are named <b>${h(m.name)}</b> (.docx and .pdf).</div>
    <div class="actions" style="flex-wrap:wrap">
      <button class="btn primary" data-act="pdc-get" data-k="pdf" data-id="${docId}">⬇ PDF</button>
      <button class="btn primary" data-act="pdc-get" data-k="docx" data-id="${docId}">⬇ Word</button>
      ${canShare ? `<button class="btn" data-act="pdc-share" data-id="${docId}">📤 Share (email, WhatsApp, OneDrive…)</button>` : ''}
      ${pdcCanFolder() ? `<button class="btn" data-act="pdc-folder" data-id="${docId}">💾 Save both to ${dir ? `“${h(dir.name)}”` : 'a folder…'}</button>${dir ? `<button class="btn small" data-act="pdc-folderpick" data-id="${docId}">Change folder</button>` : ''}` : ''}
      <button class="btn" data-act="pdc-print" data-id="${docId}">🖨 Print</button></div>
    <div class="hint" style="margin-top:8px">ezyVet: download the PDF and attach it to the patient. Email: ${canShare ? 'Share opens your email app with both files attached, or ' : ''}download them and attach them to the email.${pdcCanFolder() ? ' The folder is remembered on this computer — choose your OneDrive certificates folder and the files sync to OneDrive by themselves.' : ' On a phone, Share → OneDrive saves them to OneDrive.'}</div>`, null);
  const sv = document.getElementById('sheet-save'); if (sv) sv.style.display = 'none';
}
document.addEventListener('click', async (e) => {
  const el = e.target.closest && e.target.closest('[data-act]'); if (!el) return; const a = el.dataset.act; if (!/^pdc-/.test(a)) return; const d = el.dataset;
  const r = typeof CR !== 'undefined' && CR.id ? crGet('crrec', CR.id) : null; if (!r) return;
  if (a === 'pdc-eids') { const pr = (r.procs || []).find((p) => p.id === d.pr); if (pr) pdcEidsOpen(r, pr); return; }
  if (a === 'pdc-eidall') { document.querySelectorAll('[data-eidres]').forEach((s) => (s.value = d.v)); return; }
  if (a === 'pdc-export') { const doc = (r.docs || []).find((x) => x.id === d.id); const t = doc && crDocTpl(doc.tpl); if (t && !doc.code) { crDocStamp(t, doc, null); touch(r); save(); Sync.soon(); } pdcExportSheet(r, d.id); return; }
  if (a === 'pdc-print') { const doc = (r.docs || []).find((x) => x.id === d.id); const t = doc && crDocTpl(doc.tpl); if (t) crPrint(crDocFull(t, doc, r)); return; }
  el.disabled = true; const was = el.textContent; el.textContent = '⏳ Making the files…';
  try { const f = await pdcFiles(r, d.id);
    if (a === 'pdc-get') crSaveBlob(d.k === 'pdf' ? f.pdf : f.docx, (d.k === 'pdf' ? f.pdf : f.docx).name);
    if (a === 'pdc-share') { try { await navigator.share({ files: [f.pdf, f.docx], title: f.m.name, text: f.m.name }); } catch (x) { if (x && x.name !== 'AbortError') toast("Couldn't share — download them instead"); } }
    if (a === 'pdc-folder' || a === 'pdc-folderpick') { if (await pdcSaveToFolder([f.pdf, f.docx], a === 'pdc-folderpick')) { closeSheet(); pdcExportSheet(r, d.id); return; } }
  } catch (x) { console.warn(x); toast(x.message || "Couldn't make the files"); }
  el.disabled = false; el.textContent = was;
});
document.addEventListener('change', (e) => { const t = e.target; if (!t || !t.dataset || !t.dataset.pdchr5) return; const r = typeof CR !== 'undefined' && CR.id ? crGet('crrec', CR.id) : null; if (!r) return; const f = t.files && t.files[0]; t.value = ''; if (!f) return;
  let pr = (r.procs || []).find((p) => p.id === t.dataset.pdchr5);
  if (!pr && t.dataset.pdchr5 === '__new') { const tp = (typeof crTpls === 'function' ? crTpls() : []).find((x) => x.quick === 'pd'); if (!tp) { toast('No preg testing procedure template'); return; } const pats = r.patients || []; const pat = pats.find((x) => x.species === 'cattle') || pats[0];
    pr = { id: uid('pr'), tpl: tp.id, pat: pat ? pat.id : null, answers: {}, head: 0, animals: [] }; r.procs = [...(r.procs || []), pr]; }
  if (pr) pdcImport(r, pr, f); });
