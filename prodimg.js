/* Bovitech Super App — v2.63.0
   · Price list → ✏️ an item → 📸 Photos: each brand of the product gets a 📦 Boxed and a 🧴 Unboxed photo, uploaded from a file
     (on a phone the picker also offers the camera). Small pictures (about 10 KB each) that sync and work offline.
   · They are the same photos as Stock → Photos, so they also help the scanner recognise products with no barcode.
   · Photos already in Stock → Photos with no brand show under "Not given a brand yet" — tap one to give it a brand and say boxed or unboxed. */
'use strict';

const PIM_VIEWS = [['boxed', '📦', 'Boxed'], ['unboxed', '🧴', 'Unboxed']];
const PIM_PX = 220; // longest side of a saved photo, in pixels
const pimPhotos = (pid) => stkL('stkphoto').filter((x) => !x.gone && x.prod === pid);
function pimBrands(pid) { const p = crProd(pid) || {}; const L = [...(p.brands || [])]; pimPhotos(pid).forEach((x) => { if (x.brand && !L.includes(x.brand)) L.push(x.brand); }); return L; }
const pimPhoto = (pid, brand, view) => pimPhotos(pid).filter((x) => x.brand === brand && x.view === view).sort((a, b) => (b.at || 0) - (a.at || 0))[0];
function pimSetBrands(pid, L) { const p = crProd(pid); if (!p) return; p.brands = L; touch(p); stkSync(); }
function pimFit(src) { const w = src.naturalWidth || src.width, ht = src.naturalHeight || src.height; const k = Math.min(1, PIM_PX / Math.max(w, ht)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(ht * k)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.72); }
const pimViewName = (v) => { const x = PIM_VIEWS.find((y) => y[0] === v) || PIM_VIEWS[0]; return `${x[1]} ${x[2].toLowerCase()}`; };

function pimHtml(pid) {
  if (!pid || !crProd(pid)) return `<div class="f pim" id="pim-box"><label>📸 Photos</label><div class="hint">Save the item first, then open it again to add photos.</div></div>`;
  const B = pimBrands(pid); const loose = pimPhotos(pid).filter((x) => !x.brand || !x.view);
  const need = B.reduce((n, b) => n + PIM_VIEWS.filter(([v]) => !pimPhoto(pid, b, v)).length, 0);
  const slot = (b, bi, [v, ic, l]) => { const ph = pimPhoto(pid, b, v); return `<div class="pim-slot"><div class="pim-lab">${ic} ${l}</div>
    ${ph ? `<img class="pim-img" src="${ph.img}" alt="${h(b)} — ${l.toLowerCase()}" data-act="pim-view" data-id="${ph.id}">` : `<div class="pim-empty">No photo yet</div>`}
    <div class="pim-btns"><button type="button" class="btn small" data-act="pim-up" data-b="${bi}" data-v="${v}">⬆️ ${ph ? 'Change' : 'Upload'}</button>${ph ? `<button type="button" class="btn small" data-act="pim-del" data-id="${ph.id}" aria-label="Remove this photo">🗑️</button>` : ''}</div></div>`; };
  return `<div class="f pim" id="pim-box"><label>📸 Photos</label>
    <div class="hint">A boxed and an unboxed photo of each brand.</div>
    <div class="hint">They also help the scanner recognise this product when there's no barcode.</div>
    ${need ? `<div class="pim-need">${need} photo${need === 1 ? '' : 's'} still to add.</div>` : ''}
    ${B.map((b, bi) => `<div class="pim-brand"><div class="pim-bh"><b>${h(b)}</b><span style="flex:1"></span><button type="button" class="btn small" data-act="pim-bren" data-b="${bi}" aria-label="Rename this brand">✏️</button><button type="button" class="btn small" data-act="pim-bdel" data-b="${bi}" aria-label="Remove this brand">🗑️</button></div>
      <div class="pim-slots">${PIM_VIEWS.map((x) => slot(b, bi, x)).join('')}</div></div>`).join('')}
    <div class="actions"><button type="button" class="btn small" data-act="pim-badd">➕ Add a brand</button></div>
    ${loose.length ? `<div class="pim-loose"><div><b>Not given a brand yet</b></div><div class="hint">From Stock → Photos. Tap one to give it a brand and say whether it's boxed or unboxed.</div>
      <div class="pim-row">${loose.map((x) => `<img class="pim-sm" src="${x.img}" alt="Photo with no brand" data-act="pim-give" data-id="${x.id}">`).join('')}</div></div>` : ''}</div>`;
}
const PIM = { pid: null };
function pimRedraw() { const el = document.getElementById('pim-box'); if (el) el.outerHTML = pimHtml(PIM.pid); }

async function pimBrandName(title, val, note) {
  const ok = await askBox(title, `<div class="f"><label for="pim-bn">Brand name</label><input id="pim-bn" data-ask="n" value="${h(val || '')}" autocomplete="off"></div>${note ? `<div class="pim-red">${note}</div>` : ''}`, '✓ Save');
  if (!ok) return null; return String(ASK_FORM.n || '').trim();
}

async function pimAct(a, d) {
  const pid = PIM.pid; if (!pid) return; const B = pimBrands(pid);
  if (a === 'pim-badd') { const first = !B.length; const p = crProd(pid) || {};
    const n = await pimBrandName('➕ Add a brand', first ? p.name || '' : '', first ? `Filled in from the item's name (${h(p.name || '')}) — check it's the brand name.` : ''); if (!n) return;
    if (B.some((b) => b.toLowerCase() === n.toLowerCase())) { toast(`${n} is already there`); return; }
    if (!(await ask(`Add the brand <b>${h(n)}</b> to ${h(p.name || 'this item')}?`, 'Yes — add it'))) return; pimSetBrands(pid, [...B, n]); pimRedraw(); toast('➕ Brand added'); return; }
  if (a === 'pim-bren') { const old = B[+d.b]; if (old == null) return; const n = await pimBrandName('✏️ Rename brand', old); if (!n || n === old) return;
    if (B.some((b, i) => i !== +d.b && b.toLowerCase() === n.toLowerCase())) { toast(`${n} is already there`); return; }
    const P = pimPhotos(pid).filter((x) => x.brand === old);
    if (!(await ask(`Rename <b>${h(old)}</b> to <b>${h(n)}</b>?${P.length ? ` Its ${P.length} photo${P.length === 1 ? '' : 's'} move${P.length === 1 ? 's' : ''} with it.` : ''}`, 'Yes — rename it'))) return;
    P.forEach((x) => { x.brand = n; touch(x); }); pimSetBrands(pid, B.map((b) => (b === old ? n : b))); pimRedraw(); toast('✏️ Renamed'); return; }
  if (a === 'pim-bdel') { const b = B[+d.b]; if (b == null) return; const P = pimPhotos(pid).filter((x) => x.brand === b);
    if (!(await ask(`Remove the brand <b>${h(b)}</b>${P.length ? ` and its ${P.length} photo${P.length === 1 ? '' : 's'}` : ''}? This can't be undone.`, 'Yes — remove it', true))) return;
    P.forEach((x) => { x.gone = true; touch(x); }); pimSetBrands(pid, B.filter((y) => y !== b)); pimRedraw(); toast('🗑️ Removed'); return; }
  if (a === 'pim-up') { const b = B[+d.b]; if (b == null) return; const v = d.v; const old = pimPhoto(pid, b, v);
    const img = await stkPhotoPick(false); if (!img) return; let url; try { url = pimFit(img); } catch (x) { toast("Couldn't read that picture"); return; }
    const kb = Math.round(url.length * 0.75 / 1024);
    const ok = await askBox('Please confirm', `<div style="text-align:center"><img src="${url}" alt="" class="pim-big"></div><div>Save this as the <b>${pimViewName(v)}</b> photo of <b>${h(b)}</b>?</div>${old ? '<div class="hint">It replaces the photo there now.</div>' : ''}<div class="hint">About ${kb} KB.</div>`, '✓ Save the photo');
    if (!ok) return; const r = { id: uid('ph'), prod: pid, brand: b, view: v, img: url, f: stkFeat(img), at: Date.now(), by: SBAuth.staff && SBAuth.staff.id };
    touch(r); stkL('stkphoto').push(r); if (old) { old.gone = true; touch(old); } stkSync(); pimRedraw(); toast('📸 Photo saved'); return; }
  if (a === 'pim-del') { const x = stkL('stkphoto').find((y) => y.id === d.id); if (!x) return;
    if (!(await askBox('Please confirm', `<div style="text-align:center"><img src="${x.img}" alt="" class="pim-big"></div><div>Remove the <b>${pimViewName(x.view)}</b> photo of <b>${h(x.brand || '')}</b>? This can't be undone.</div>`, 'Yes — remove it', true))) return;
    x.gone = true; touch(x); stkSync(); pimRedraw(); toast('🗑️ Photo removed'); return; }
  if (a === 'pim-view') { const x = stkL('stkphoto').find((y) => y.id === d.id); if (!x) return; await askBox(`${x.brand || ''} — ${pimViewName(x.view)}`, `<div style="text-align:center"><img src="${x.img}" alt="" class="pim-big"></div>`, '✓ Close', false, '‹ Back'); return; }
  if (a === 'pim-give') { const x = stkL('stkphoto').find((y) => y.id === d.id); if (!x) return;
    if (!B.length) { toast('Add a brand first (➕ Add a brand)'); return; }
    const ok = await askBox('Give this photo a brand', `<div style="text-align:center"><img src="${x.img}" alt="" class="pim-big"></div>
      <div class="f"><label for="pim-gb">Brand</label><select id="pim-gb" data-ask="b">${B.map((b, i) => `<option value="${i}">${h(b)}</option>`).join('')}</select></div>
      <div class="f"><label>It shows the product</label>${PIM_VIEWS.map(([v, ic, l], i) => `<label class="bk-radio"><input type="radio" name="pim-gv" data-ask="v" value="${v}" ${i ? '' : 'checked'}> ${ic} ${l}</label>`).join(' ')}</div>`, '✓ Save');
    if (!ok) return; const bi = +(ASK_FORM.b || 0); const v = ASK_FORM.v || 'boxed'; const b = B[bi]; if (b == null) return;
    const old = pimPhoto(pid, b, v); if (old && !(await ask(`${h(b)} already has a ${pimViewName(v)} photo. Replace it with this one?`, 'Yes — replace it'))) return;
    x.brand = b; x.view = v; touch(x); if (old) { old.gone = true; touch(old); } stkSync(); pimRedraw(); toast('✓ Saved'); return; }
}
document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-act^="pim-"]'); if (!el || !el.closest('#pim-box')) return; e.preventDefault(); e.stopPropagation(); pimAct(el.dataset.act, el.dataset).catch((x) => { console.warn(x); toast('Something went wrong with the photo — nothing was changed'); }); }, true);

/* the Photos section on the item's edit page (Price list → ✏️) */
if (typeof crProdOpen === 'function') crProdOpen = (function (orig) { return function (p) { const r = orig.apply(this, arguments); const sh = document.getElementById('sheet'); if (!sh || !SHEET) return r;
  PIM.pid = p && p.id && crProd(p.id) ? p.id : null; const g = sh.querySelector('.form .grid2'); const div = document.createElement('div'); div.innerHTML = pimHtml(PIM.pid); const box = div.firstElementChild;
  if (g) g.parentNode.insertBefore(box, g.nextSibling); else (sh.querySelector('.form') || sh).appendChild(box);
  /* the brands are saved as soon as they change — make sure saving the item afterwards doesn't put back the old list */
  const os = SHEET.onSave; const pid = PIM.pid; if (pid && os) SHEET.onSave = async () => { const keep = (crProd(pid) || {}).brands; const res = await os(); const ex = crProd(pid); if (res !== false && ex && keep && JSON.stringify(ex.brands || []) !== JSON.stringify(keep)) { ex.brands = keep; touch(ex); stkSync(); } return res; };
  setTimeout(() => { if (SHEET) SHEET.snap = sheetState(); }, 20); return r; }; })(crProdOpen);

(function () { const st = document.createElement('style'); st.textContent = '.pim-brand{border:1px solid var(--line,#ddd);border-radius:10px;padding:8px;margin:8px 0}.pim-bh{display:flex;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap}.pim-bh b{font-size:16px;word-break:break-word}'
  + '.pim-slots{display:grid;grid-template-columns:1fr 1fr;gap:8px}.pim-slot{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0}.pim-lab{font-weight:600}.pim-img{width:100%;max-width:150px;aspect-ratio:1;object-fit:contain;background:#fff;border:1px solid var(--line,#ddd);border-radius:8px;cursor:zoom-in}'
  + '.pim-empty{width:100%;max-width:150px;aspect-ratio:1;display:flex;align-items:center;justify-content:center;text-align:center;border:2px dashed var(--line,#ccc);border-radius:8px;color:var(--muted,#777);font-size:13px;padding:4px}.pim-btns{display:flex;gap:4px;flex-wrap:wrap;justify-content:center}'
  + '.pim-need{color:var(--red,#b42318);font-weight:600;margin:4px 0}.pim-red{color:var(--red,#b42318);margin-top:4px}.pim-loose{margin-top:8px}.pim-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}.pim-sm{width:60px;height:60px;object-fit:cover;border-radius:6px;border:1px solid var(--line,#ddd);cursor:pointer}.pim-big{max-width:100%;max-height:42vh;border-radius:8px;margin-bottom:6px}'; document.head.appendChild(st); })();

/* Settings → Symbols → Every symbol */
if (window.EMOJI_ALL) [['📸', 'Price list → item → Photos'], ['📦', 'Price list → item → Photos: boxed'], ['🧴', 'Price list → item → Photos: unboxed'], ['⬆️', 'Price list → item → Photos: upload'], ['🗑️', 'Price list → item → Photos: remove a photo or brand'], ['✏️', 'Price list → item → Photos: rename a brand'], ['➕', 'Price list → item → Photos: add a brand']].forEach(([e, w]) => { const x = EMOJI_ALL.find((y) => y[0] === e); if (!x) EMOJI_ALL.push([e, w]); else if (!String(x[1]).includes('Price list → item → Photos')) x[1] += ' · ' + w; });

/* admin job: check it works */
if (typeof u8Go === 'function') u8Go = (function (orig) { return function (k) { if (k !== 'pim:prods') return orig.apply(this, arguments); if (typeof SHEET !== 'undefined' && SHEET) closeSheet(); S.tab = 'rec'; CR.page = 'prods'; CR.pcat = 'med'; CR.prodQ = ''; renderAll(); }; })(u8Go);
if (typeof SETUP !== 'undefined' && typeof U8_TRY !== 'undefined') [
  ['chk263-pim', 'Check: product photos in the price list', 'Price list → Medications → ✏️ on an item (e.g. Metacam). Under 📸 Photos tap ➕ Add a brand (the item\'s name is filled in — check it). Under 📦 Boxed tap ⬆️ Upload and choose a photo — it asks before saving. Do the same for 🧴 Unboxed. Tap a photo to see it bigger; ✏️ renames the brand; 🗑️ removes a photo or brand (it asks first). Add a second brand. Photos taken in Stock → Photos with no brand show under "Not given a brand yet" — tap one to give it a brand.', 'pim:prods'],
].forEach(([id, t, tryIt, go]) => { U8_TRY[id] = tryIt; U8_TO[id] = go; if (SETUP.some((x) => x.id === id)) return; SETUP.push({ id, t, steps: [tryIt, `<button type="button" class="btn small" data-act="u8-go" data-go="${go}">➡️ Take me there</button>`, 'If it does what you want, tick <b>✓ Done</b>. If not, tell Claude what\'s wrong.'] }); });
