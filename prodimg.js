/* Bovitech Super App — v2.63.0 · 2.63.1 · 2.63.2
   · Price list → ✏️ an item → 📸 Photos: each brand of the product gets a 📦 Boxed and a 🧴 Unboxed photo, uploaded from a file
     (on a phone the picker also offers the camera). Clear pictures (600 px, about 45 KB each) that sync and work offline.
   · A brand with no box: 🚫 No box — then only the unboxed photo is needed.
   · Jobs → Products missing photos (medications, consumables and merchandise — Settings → Clinical records → 📸 Product photos).
   · They are the same photos as Stock → Photos, so they also help the scanner recognise products with no barcode.
   · Photos already in Stock → Photos with no brand show under "Not given a brand yet" — tap one to give it a brand and say boxed or unboxed. */
'use strict';

const PIM_VIEWS = [['unboxed', '🧴', 'Unboxed'], ['boxed', '📦', 'Boxed']]; // 2.63.2: unboxed first (left), boxed second (right)
const PIM_PX = 600; // longest side of a saved photo, in pixels (2.63: clearer — about 45 KB each)
const pimPhotos = (pid) => stkL('stkphoto').filter((x) => !x.gone && x.prod === pid);
function pimBrands(pid) { const p = crProd(pid) || {}; const L = [...(p.brands || [])]; pimPhotos(pid).forEach((x) => { if (x.brand && !L.includes(x.brand)) L.push(x.brand); }); return L; }
const pimPhoto = (pid, brand, view) => pimPhotos(pid).filter((x) => x.brand === brand && x.view === view).sort((a, b) => (b.at || 0) - (a.at || 0))[0];
function pimSetBrands(pid, L) { const p = crProd(pid); if (!p) return; p.brands = L; touch(p); stkSync(); }
function pimFit(src) { const w = src.naturalWidth || src.width, ht = src.naturalHeight || src.height; const k = Math.min(1, PIM_PX / Math.max(w, ht)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(ht * k)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.8); }
const pimNoBox = (pid, b) => ((crProd(pid) || {}).noBox || []).includes(b);
function pimSetNoBox(pid, L) { const p = crProd(pid); if (!p) return; p.noBox = L; touch(p); stkSync(); }
const PIM_CATS0 = ['med', 'consumable', 'merch'];
const pimCats = () => { const c = (typeof stkCfg === 'function' && stkCfg().photoCats) || PIM_CATS0; return c; };
/* what's still missing: a product with no brand yet needs one; each brand needs boxed (unless 🚫 No box) and unboxed */
function pimNeed(pid) { const B = pimBrands(pid); if (!B.length) return 2; return B.reduce((n, b) => n + PIM_VIEWS.filter(([v]) => !pimPhoto(pid, b, v) && !(v === 'boxed' && pimNoBox(pid, b))).length, 0); }
const pimNeedList = () => { const C = pimCats(); return crList('crprod').filter((p) => !p.gone && p.active !== false && C.includes(p.cat) && pimNeed(p.id) > 0).sort((a, b) => (a.name || '').localeCompare(b.name || '')); };
const pimViewName = (v) => { const x = PIM_VIEWS.find((y) => y[0] === v) || PIM_VIEWS[0]; return `${x[1]} ${x[2].toLowerCase()}`; };

function pimHtml(pid, job) {
  if (!pid || !crProd(pid)) return `<div class="f pim" id="pim-box"><label>📸 Photos</label><div class="hint">Save the item first, then open it again to add photos.</div></div>`;
  const B = pimBrands(pid); const loose = pimPhotos(pid).filter((x) => !x.brand || !x.view);
  const need = B.length ? pimNeed(pid) : 0;
  const slot = (b, bi, [v, ic, l]) => { const ph = pimPhoto(pid, b, v); const nb = v === 'boxed' && !ph && pimNoBox(pid, b);
    if (nb) return `<div class="pim-slot"><div class="pim-lab">${ic} ${l}</div><div class="pim-empty pim-nobox">🚫 No box</div><div class="pim-btns"><button type="button" class="btn small" data-act="pim-hasbox" data-b="${bi}">↩️ It has a box</button></div></div>`;
    return `<div class="pim-slot"><div class="pim-lab">${ic} ${l}</div>
    ${ph ? `<img class="pim-img" src="${ph.img}" alt="${h(b)} — ${l.toLowerCase()}" data-act="pim-view" data-id="${ph.id}">` : `<div class="pim-empty">No photo yet</div>`}
    <div class="pim-btns"><button type="button" class="btn small" data-act="pim-up" data-b="${bi}" data-v="${v}">⬆️ ${ph ? 'Change' : 'Upload'}</button>${ph ? `<button type="button" class="btn small" data-act="pim-del" data-id="${ph.id}" aria-label="Remove this photo">🗑️</button>` : ''}${v === 'boxed' && !ph ? `<button type="button" class="btn small" data-act="pim-nobox" data-b="${bi}">🚫 No box</button>` : ''}</div></div>`; };
  return `<div class="f pim" ${job ? 'data-job="1"' : 'id="pim-box"'} data-pid="${h(pid)}">${job ? '' : '<label>📸 Photos</label>'}
    ${job ? '' : `<div class="hint">An unboxed and a boxed photo of each brand (🚫 No box if it doesn't come in one).</div>
    <div class="hint">They also help the scanner recognise this product when there's no barcode.</div>`}
    ${need ? `<div class="pim-need">${need} photo${need === 1 ? '' : 's'} still to add.</div>` : ''}
    ${B.map((b, bi) => `<div class="pim-brand"><div class="pim-bh"><b>${h(b)}</b><span style="flex:1"></span><button type="button" class="btn small" data-act="pim-bren" data-b="${bi}" aria-label="Rename this brand">✏️</button><button type="button" class="btn small" data-act="pim-bdel" data-b="${bi}" aria-label="Remove this brand">🗑️</button></div>
      <div class="pim-slots">${PIM_VIEWS.map((x) => slot(b, bi, x)).join('')}</div></div>`).join('')}
    <div class="actions"><button type="button" class="btn small" data-act="pim-badd">➕ Add a brand</button></div>
    ${loose.length ? `<div class="pim-loose"><div><b>Not given a brand yet</b></div><div class="hint">From Stock → Photos. Tap one to give it a brand and say whether it's boxed or unboxed.</div>
      <div class="pim-row">${loose.map((x) => `<img class="pim-sm" src="${x.img}" alt="Photo with no brand" data-act="pim-give" data-id="${x.id}">`).join('')}</div></div>` : ''}</div>`;
}
const PIM = { pid: null };
function pimRedraw(root) { if (!root || !root.isConnected) return; const pid = root.dataset.pid, job = !!root.dataset.job;
  if (job && pimNeed(pid) === 0) { const p = crProd(pid); if (typeof JOBS_CACHE !== 'undefined') JOBS_CACHE = null; toast(`✓ ${p ? p.name : 'That item'}: all its photos are in`); renderAll(); setTimeout(() => { const nx = document.querySelector('.pim[data-job]'); if (nx) nx.scrollIntoView({ block: 'center' }); }, 80); return; }
  if (!job) PIM.dirty = true; const t = document.createElement('div'); t.innerHTML = pimHtml(pid, job); root.replaceWith(t.firstElementChild); }

async function pimBrandName(title, val, note) {
  const ok = await askBox(title, `<div class="f"><label for="pim-bn">Brand name</label><input id="pim-bn" data-ask="n" value="${h(val || '')}" autocomplete="off"></div>${note ? `<div class="pim-red">${note}</div>` : ''}`, '✓ Save');
  if (!ok) return null; return String(ASK_FORM.n || '').trim();
}

async function pimAct(a, d, root) {
  const pid = root && root.dataset.pid; if (!pid || !crProd(pid)) return; const B = pimBrands(pid); const redraw = () => pimRedraw(root);
  if (a === 'pim-badd') { const first = !B.length; const p = crProd(pid) || {};
    const n = await pimBrandName('➕ Add a brand', first ? p.name || '' : '', first ? `Filled in from the item's name (${h(p.name || '')}) — check it's the brand name.` : ''); if (!n) return;
    if (B.some((b) => b.toLowerCase() === n.toLowerCase())) { toast(`${n} is already there`); return; }
    if (!(await ask(`Add the brand <b>${h(n)}</b> to ${h(p.name || 'this item')}?`, 'Yes — add it'))) return; pimSetBrands(pid, [...B, n]); redraw(); toast('➕ Brand added'); return; }
  if (a === 'pim-bren') { const old = B[+d.b]; if (old == null) return; const n = await pimBrandName('✏️ Rename brand', old); if (!n || n === old) return;
    if (B.some((b, i) => i !== +d.b && b.toLowerCase() === n.toLowerCase())) { toast(`${n} is already there`); return; }
    const P = pimPhotos(pid).filter((x) => x.brand === old);
    if (!(await ask(`Rename <b>${h(old)}</b> to <b>${h(n)}</b>?${P.length ? ` Its ${P.length} photo${P.length === 1 ? '' : 's'} move${P.length === 1 ? 's' : ''} with it.` : ''}`, 'Yes — rename it'))) return;
    P.forEach((x) => { x.brand = n; touch(x); }); pimSetBrands(pid, B.map((b) => (b === old ? n : b))); if (pimNoBox(pid, old)) pimSetNoBox(pid, (crProd(pid).noBox || []).map((b) => (b === old ? n : b))); redraw(); toast('✏️ Renamed'); return; }
  if (a === 'pim-bdel') { const b = B[+d.b]; if (b == null) return; const P = pimPhotos(pid).filter((x) => x.brand === b);
    if (!(await ask(`Remove the brand <b>${h(b)}</b>${P.length ? ` and its ${P.length} photo${P.length === 1 ? '' : 's'}` : ''}? This can't be undone.`, 'Yes — remove it', true))) return;
    P.forEach((x) => { x.gone = true; touch(x); }); pimSetBrands(pid, B.filter((y) => y !== b)); if (pimNoBox(pid, b)) pimSetNoBox(pid, (crProd(pid).noBox || []).filter((y) => y !== b)); redraw(); toast('🗑️ Removed'); return; }
  if (a === 'pim-nobox' || a === 'pim-hasbox') { const b = B[+d.b]; if (b == null) return; const on = a === 'pim-nobox';
    if (!(await ask(on ? `<b>${h(b)}</b> doesn't come in a box? Only its unboxed photo will be needed.` : `<b>${h(b)}</b> does come in a box? A boxed photo will be needed again.`, on ? 'Yes — no box' : 'Yes — it has a box'))) return;
    const L = (crProd(pid).noBox || []).filter((y) => y !== b); if (on) L.push(b); pimSetNoBox(pid, L); redraw(); toast(on ? '🚫 No box' : '↩️ Has a box'); return; }
  if (a === 'pim-up') { const b = B[+d.b]; if (b == null) return; const v = d.v; const old = pimPhoto(pid, b, v);
    const img = await stkPhotoPick(false); if (!img) return; let url; try { url = pimFit(img); } catch (x) { toast("Couldn't read that picture"); return; }
    const kb = Math.round(url.length * 0.75 / 1024);
    const ok = await askBox('Please confirm', `<div style="text-align:center"><img src="${url}" alt="" class="pim-big"></div><div>Save this as the <b>${pimViewName(v)}</b> photo of <b>${h(b)}</b>?</div>${old ? '<div class="hint">It replaces the photo there now.</div>' : ''}<div class="hint">About ${kb} KB.</div>`, '✓ Save the photo');
    if (!ok) return; const r = { id: uid('ph'), prod: pid, brand: b, view: v, img: url, f: stkFeat(img), at: Date.now(), by: SBAuth.staff && SBAuth.staff.id };
    touch(r); stkL('stkphoto').push(r); if (old) { old.gone = true; touch(old); } if (v === 'boxed' && pimNoBox(pid, b)) pimSetNoBox(pid, (crProd(pid).noBox || []).filter((y) => y !== b)); stkSync(); redraw(); toast('📸 Photo saved'); return; }
  if (a === 'pim-del') { const x = stkL('stkphoto').find((y) => y.id === d.id); if (!x) return;
    if (!(await askBox('Please confirm', `<div style="text-align:center"><img src="${x.img}" alt="" class="pim-big"></div><div>Remove the <b>${pimViewName(x.view)}</b> photo of <b>${h(x.brand || '')}</b>? This can't be undone.</div>`, 'Yes — remove it', true))) return;
    x.gone = true; touch(x); stkSync(); redraw(); toast('🗑️ Photo removed'); return; }
  if (a === 'pim-view') { const x = stkL('stkphoto').find((y) => y.id === d.id); if (!x) return; await askBox(`${x.brand || ''} — ${pimViewName(x.view)}`, `<div style="text-align:center"><img src="${x.img}" alt="" class="pim-big"></div>`, '✓ Close', false, '‹ Back'); return; }
  if (a === 'pim-give') { const x = stkL('stkphoto').find((y) => y.id === d.id); if (!x) return;
    if (!B.length) { toast('Add a brand first (➕ Add a brand)'); return; }
    const ok = await askBox('Give this photo a brand', `<div style="text-align:center"><img src="${x.img}" alt="" class="pim-big"></div>
      <div class="f"><label for="pim-gb">Brand</label><select id="pim-gb" data-ask="b">${B.map((b, i) => `<option value="${i}">${h(b)}</option>`).join('')}</select></div>
      <div class="f"><label>It shows the product</label>${PIM_VIEWS.map(([v, ic, l], i) => `<label class="bk-radio"><input type="radio" name="pim-gv" data-ask="v" value="${v}" ${i ? '' : 'checked'}> ${ic} ${l}</label>`).join(' ')}</div>`, '✓ Save');
    if (!ok) return; const bi = +(ASK_FORM.b || 0); const v = ASK_FORM.v || 'unboxed'; const b = B[bi]; if (b == null) return;
    const old = pimPhoto(pid, b, v); if (old && !(await ask(`${h(b)} already has a ${pimViewName(v)} photo. Replace it with this one?`, 'Yes — replace it'))) return;
    x.brand = b; x.view = v; touch(x); if (old) { old.gone = true; touch(old); } stkSync(); redraw(); toast('✓ Saved'); return; }
}
document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-act^="pim-"]'); const root = el && el.closest('.pim[data-pid]'); if (!root) return; e.preventDefault(); e.stopPropagation(); pimAct(el.dataset.act, el.dataset, root).catch((x) => { console.warn(x); toast('Something went wrong with the photo — nothing was changed'); }); }, true);

/* the Photos section on the item's edit page (Price list → ✏️) */
if (typeof crProdOpen === 'function') crProdOpen = (function (orig) { return function (p) { const r = orig.apply(this, arguments); const sh = document.getElementById('sheet'); if (!sh || !SHEET) return r;
  PIM.pid = p && p.id && crProd(p.id) ? p.id : null; const g = sh.querySelector('.form .grid2'); const div = document.createElement('div'); div.innerHTML = pimHtml(PIM.pid); const box = div.firstElementChild;
  if (g) g.parentNode.insertBefore(box, g.nextSibling); else (sh.querySelector('.form') || sh).appendChild(box);
  /* the brands are saved as soon as they change — make sure saving the item afterwards doesn't put back the old list */
  const os = SHEET.onSave; const pid = PIM.pid; if (pid && os) SHEET.onSave = async () => { const p0 = crProd(pid) || {}; const keep = { brands: p0.brands, noBox: p0.noBox }; const res = await os(); const ex = crProd(pid);
    if (res !== false && ex) { let ch = false; Object.entries(keep).forEach(([k, v]) => { if (v && JSON.stringify(ex[k] || []) !== JSON.stringify(v)) { ex[k] = v; ch = true; } }); if (ch) { touch(ex); stkSync(); } } return res; };
  setTimeout(() => { if (SHEET) SHEET.snap = sheetState(); }, 20); return r; }; })(crProdOpen);

(function () { const st = document.createElement('style'); st.textContent = '.pim-brand{border:1px solid var(--line,#ddd);border-radius:10px;padding:8px;margin:8px 0}.pim-bh{display:flex;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap}.pim-bh b{font-size:16px;word-break:break-word}'
  + '.pim-slots{display:grid;grid-template-columns:1fr 1fr;gap:8px}.pim-slot{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0}.pim-lab{font-weight:600}.pim-img{width:100%;max-width:150px;aspect-ratio:1;object-fit:contain;background:#fff;border:1px solid var(--line,#ddd);border-radius:8px;cursor:zoom-in}'
  + '.pim-empty{width:100%;max-width:150px;aspect-ratio:1;display:flex;align-items:center;justify-content:center;text-align:center;border:2px dashed var(--line,#ccc);border-radius:8px;color:var(--muted,#777);font-size:13px;padding:4px}.pim-btns{display:flex;gap:4px;flex-wrap:wrap;justify-content:center}'
  + '.pim-nobox{border-style:solid;font-weight:600}.pim[data-job]{margin:6px 0}.pim-need{color:var(--red,#b42318);font-weight:600;margin:4px 0}.pim-red{color:var(--red,#b42318);margin-top:4px}.pim-loose{margin-top:8px}.pim-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}.pim-sm{width:60px;height:60px;object-fit:cover;border-radius:6px;border:1px solid var(--line,#ddd);cursor:pointer}.pim-big{max-width:100%;max-height:42vh;border-radius:8px;margin-bottom:6px}'; document.head.appendChild(st); })();

/* Settings → Symbols → Every symbol */
if (window.EMOJI_ALL) [['📸', 'Price list → item → Photos'], ['📦', 'Price list → item → Photos: boxed'], ['🧴', 'Price list → item → Photos: unboxed'], ['⬆️', 'Price list → item → Photos: upload'], ['🗑️', 'Price list → item → Photos: remove a photo or brand'], ['✏️', 'Price list → item → Photos: rename a brand'], ['➕', 'Price list → item → Photos: add a brand'], ['🚫', 'Price list → item → Photos: no box'], ['↩️', 'Price list → item → Photos: it has a box'], ['➡️', 'Jobs → Products missing photos: next']].forEach(([e, w]) => { const x = EMOJI_ALL.find((y) => y[0] === e); if (!x) EMOJI_ALL.push([e, w]); else if (!String(x[1]).includes('Price list → item → Photos')) x[1] += ' · ' + w; });

/* admin job: check it works */
if (typeof u8Go === 'function') u8Go = (function (orig) { return function (k) { if (k !== 'pim:prods') return orig.apply(this, arguments); if (typeof SHEET !== 'undefined' && SHEET) closeSheet(); S.tab = 'rec'; CR.page = 'prods'; CR.pcat = 'med'; CR.prodQ = ''; renderAll(); }; })(u8Go);
if (typeof SETUP !== 'undefined' && typeof U8_TRY !== 'undefined') [
  ['chk263-pim', 'Check: product photos in the price list', 'Price list → Medications → ✏️ on an item (e.g. Metacam). Under 📸 Photos tap ➕ Add a brand (the item\'s name is filled in — check it). Under 📦 Boxed tap ⬆️ Upload and choose a photo — it asks before saving. Do the same for 🧴 Unboxed. Tap a photo to see it bigger; ✏️ renames the brand; 🗑️ removes a photo or brand (it asks first). Add a second brand. Photos taken in Stock → Photos with no brand show under "Not given a brand yet" — tap one to give it a brand.', 'pim:prods'],
].forEach(([id, t, tryIt, go]) => { U8_TRY[id] = tryIt; U8_TO[id] = go; if (SETUP.some((x) => x.id === id)) return; SETUP.push({ id, t, steps: [tryIt, `<button type="button" class="btn small" data-act="u8-go" data-go="${go}">➡️ Take me there</button>`, 'If it does what you want, tick <b>✓ Done</b>. If not, tell Claude what\'s wrong.'] }); });

/* ---------- 📸 Jobs → Products missing photos: each item's photo slots right in the job (upload, 🚫 No box), ➡️ Next ---------- */
if (typeof JOB_TYPES !== 'undefined') JOB_TYPES.pimneed = { t: 'Products missing photos', manual: true };
function pimJobs() { const dis = D.dismissed || {}; return pimNeedList().map((p) => { const key = 'pimneed:' + p.id; if (dis[key]) return null; const n = pimNeed(p.id); const nb = !pimBrands(p.id).length;
  return { type: 'pimneed', key, kind: 'price', id: null, who: p.name, note: nb ? 'Add its brand, then a boxed and an unboxed photo.' : `${n} photo${n === 1 ? '' : 's'} still to add.`, herdpull: 'pimneed', pimneed: p.id }; }).filter(Boolean); }
if (typeof herdJobs === 'function') herdJobs = (function (orig) { return function () { let L = []; try { L = orig.apply(this, arguments) || []; } catch (e) { console.warn(e); } try { L = L.concat(pimJobs()); } catch (e) { console.warn(e); } return L; }; })(herdJobs);
if (typeof herdJobHtml === 'function') herdJobHtml = (function (orig) { return function (j) { if (!j || !j.pimneed) return orig.apply(this, arguments); const p = crProd(j.pimneed); if (!p) return ''; const cat = (CR_PCATS.find((c) => c[0] === p.cat) || [])[1] || '';
  return `</div><div style="width:100%"><div class="kv"><div class="k">Product</div><div class="v"><b>${h(p.name)}</b>${cat ? `<br><span class="hint">${h(cat)}</span>` : ''}</div></div>
    ${pimHtml(p.id, true)}
    <div class="actions"><button class="btn small greenbtn" data-act="pim-next" data-id="${h(p.id)}">➡️ Next</button><button class="btn small" data-act="cr-prodedit" data-id="${h(p.id)}">✏️ Open in the price list</button><button class="btn small" data-act="job-dismiss" data-key="${h(j.key)}">Hide this job</button></div></div><div>`; }; })(herdJobHtml);
document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-act=pim-next]'); if (!el) return; e.preventDefault(); e.stopPropagation();
  const all = [...document.querySelectorAll('[data-act=pim-next]')]; const nx = all[all.indexOf(el) + 1]; if (nx) (nx.closest('.card, li, .job') || nx).scrollIntoView({ block: 'center' }); else toast('That was the last one'); }, true);

/* ---------- Settings → Clinical records → 📸 Product photos: which types of item need photos ---------- */
function pimSetCard() { const C = pimCats(); return `<div class="card pim-setcard"><h3>📸 Product photos</h3><div class="hint">Which types of price list item need photos. Items missing them show in Jobs → Products missing photos.</div>
  <div class="cr-chks">${CR_PCATS.map(([k, l]) => `<label class="bk-radio" style="display:flex"><input type="checkbox" data-pimcat="${k}" ${C.includes(k) ? 'checked' : ''}> ${h(l)}</label>`).join('')}</div></div>`; }
if (typeof crSettingsHtml === 'function') crSettingsHtml = (function (orig) { return function () { const html = orig.apply(this, arguments); try { const w = '<div class="cr-setwrap" data-tab="records">'; return html.includes(w) ? html.replace(w, w + pimSetCard()) : html + pimSetCard(); } catch (e) { console.warn(e); return html; } }; })(crSettingsHtml);
document.addEventListener('change', async (e) => { const t = e.target; if (!t.dataset || !t.dataset.pimcat) return; e.stopImmediatePropagation(); const k = t.dataset.pimcat, on = t.checked; const l = (CR_PCATS.find((c) => c[0] === k) || [])[1] || k;
  if (!(await ask(on ? `${l} will need photos (they'll show in Jobs → Products missing photos).` : `${l} won't need photos any more.`, 'Yes — change it'))) { t.checked = !on; return; }
  stkCfgSave((c) => { const L = (c.photoCats || PIM_CATS0).filter((x) => x !== k); if (on) L.push(k); c.photoCats = L; }); if (typeof JOBS_CACHE !== 'undefined') JOBS_CACHE = null; toast('✓ Saved'); }, true);
if (typeof u8Go === 'function') u8Go = (function (orig) { return function (k) { if (k === 'pim:jobs') { if (typeof SHEET !== 'undefined' && SHEET) closeSheet(); S.tab = 'jobs'; renderAll(); setTimeout(() => { const x = document.querySelector('.pim[data-job]'); if (x) x.scrollIntoView({ block: 'center' }); }, 300); return; }
  if (k === 'pim:set') { if (typeof SHEET !== 'undefined' && SHEET) closeSheet(); S.tab = 'settings'; S.setSub = 'records'; renderAll(); setTimeout(() => { const c = document.querySelector('.pim-setcard'); const d = c && c.closest('details'); if (d) d.open = true; if (c) c.scrollIntoView({ block: 'start' }); }, 300); return; }
  return orig.apply(this, arguments); }; })(u8Go);
if (typeof SETUP !== 'undefined' && typeof U8_TRY !== 'undefined') [
  ['chk263-pimnobox', 'Check: 🚫 No box', 'Price list → ✏️ on an item → 📸 Photos: on a brand with no boxed photo, tap 🚫 No box (it asks first). The Boxed slot shows 🚫 No box, the red "still to add" count drops, and ↩️ It has a box undoes it.', 'pim:prods'],
  ['chk263-pimjob', 'Check: Jobs → Products missing photos', 'Jobs → Products missing photos: each medication, consumable and merchandise item without all its photos is listed, with its photo slots right there — ➕ Add a brand, ⬆️ Upload, 🚫 No box. When an item has all its photos it drops off the list. ➡️ Next goes to the next one.', 'pim:jobs'],
  ['chk263-pimset', 'Check: 📸 Product photos setting', 'Settings → Clinical records → 📸 Product photos: Medications, Consumables and Merchandise are ticked. Untick one (it asks first) — those items leave Jobs → Products missing photos. Tick it again to put them back.', 'pim:set'],
].forEach(([id, t, tryIt, go]) => { U8_TRY[id] = tryIt; U8_TO[id] = go; if (SETUP.some((x) => x.id === id)) return; SETUP.push({ id, t, steps: [tryIt, `<button type="button" class="btn small" data-act="u8-go" data-go="${go}">➡️ Take me there</button>`, 'If it does what you want, tick <b>✓ Done</b>. If not, tell Claude what\'s wrong.'] }); });

/* ---------- 2.63.2 · Price list: 📷 in the top right corner of an item that needs photos and has none yet — it goes once a photo is added ---------- */
const pimFlag = (p) => p && !p.gone && pimCats().includes(p.cat) && !pimPhotos(p.id).length;
if (typeof crProdsHtml === 'function') crProdsHtml = (function (orig) { return function () { let html = orig.apply(this, arguments); let n = 0;
  try { html = html.replace(/(<div class="kv[^"]*" data-pid="([^"]+)"[^>]*>)/g, (m, open, id) => { const p = crProd(id); if (!pimFlag(p)) return open; n++; return `${open}<span class="pim-flag" title="No photo yet" aria-label="No photo yet">📷</span>`; });
    if (n) html = html.replace('<div class="card">', `<div class="hint pim-key">📷 = no photo yet (${n} here). It goes once a photo is added (✏️ → 📸 Photos).</div><div class="card">`); } catch (e) { console.warn(e); }
  return html; }; })(crProdsHtml);
(function () { const st = document.createElement('style'); st.textContent = '.cr .kv[data-pid]{position:relative}.cr .kv[data-pid] .pim-flag{position:absolute;top:4px;right:6px;font-size:16px;line-height:1;pointer-events:none}.cr .kv[data-pid]:has(.pim-flag)>.v{padding-right:28px !important;box-sizing:border-box}.pim-key{margin:4px 0}'; document.head.appendChild(st); })();
if (window.EMOJI_ALL) { const w = 'Price list: no photo yet (top right of an item)'; const x = EMOJI_ALL.find((y) => y[0] === '📷'); if (!x) EMOJI_ALL.push(['📷', w]); else if (!String(x[1]).includes(w)) x[1] += ' · ' + w; }
if (typeof SETUP !== 'undefined' && typeof U8_TRY !== 'undefined') [
  ['chk2632-pimflag', 'Check: 📷 on price list items with no photo', 'Price list → Medications: items with no photo show a small 📷 in the top right corner, and a line above the list says how many. Open one with ✏️, add a photo under 📸 Photos and save — back in the list, its 📷 has gone. Services and other types that don\'t need photos (Settings → Clinical records → 📸 Product photos) never show it.', 'pim:prods'],
].forEach(([id, t, tryIt, go]) => { U8_TRY[id] = tryIt; U8_TO[id] = go; if (SETUP.some((x) => x.id === id)) return; SETUP.push({ id, t, steps: [tryIt, `<button type="button" class="btn small" data-act="u8-go" data-go="${go}">➡️ Take me there</button>`, 'If it does what you want, tick <b>✓ Done</b>. If not, tell Claude what\'s wrong.'] }); });
/* the list behind the item page shows the new 📷 state as soon as the page is closed, saved or not */
if (typeof closeSheet === 'function') closeSheet = (function (orig) { return function () { const r = orig.apply(this, arguments); if (PIM.dirty) { PIM.dirty = false; setTimeout(() => { try { renderAll(); } catch (e) { console.warn(e); } }, 0); } return r; }; })(closeSheet);
