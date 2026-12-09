/* views 2: price list, item editor, quick pricing, import */
function viewPrices() {
  const v = $('#view');
  const cats = allCats();
  const items = Object.keys(DIR).map(getItem).concat(Object.values(ST.lib.items).filter(i => !DIR[i.code]));
  const pc = {}; items.forEach(i => { if (isPriced(i)) pc[i.cat] = (pc[i.cat] || 0) + 1; });
  let list = items.filter(i => !i.hidden);
  if (UI.cat) list = list.filter(i => i.cat === UI.cat);
  if (UI.plq) { const hit = new Set(searchItems(UI.plq, 400).map(i => i.code)); list = list.filter(i => hit.has(i.code)); }
  if (UI.pf === 'priced') list = list.filter(isPriced); else if (UI.pf === 'unpriced') list = list.filter(i => !isPriced(i)); else if (UI.pf === 'fav') list = list.filter(i => i.fav); else if (UI.pf === 'mine') list = list.filter(i => !DIR[i.code]);
  const total = list.length; list = list.slice(0, 250);
  const range = i => { const r = i.vars.map(x => x.rate).filter(x => x != null && x !== ''); if (!r.length) return '<span class="tag warn">No price</span>'; const a = Math.min(...r), b = Math.max(...r); return a === b ? money(a) : money(a) + ' – ' + money(b); };
  v.innerHTML = `<div class="top"><div><h1>Price list</h1><p class="sub">${Object.keys(DIR).length} item types from the directory, plus anything you add. Only you set the prices.</p></div><span class="sp"></span>
    <button class="btn" id="qp">Quick price setup</button><button class="btn" id="imp">Import prices</button><button class="btn p" id="newIt">+ New item</button></div>
  <div class="split"><div class="side card soft tree"><button data-c="" class="${!UI.cat ? 'on' : ''}">All categories</button>${cats.map(c => `<button data-c="${esc(c.c)}" class="${UI.cat === c.c ? 'on' : ''}">${esc(c.n)}<small>${pc[c.c] || ''}</small></button>`).join('')}<button id="newCat" style="color:var(--acc)">+ New category</button></div>
  <div><div class="row" style="margin-bottom:10px"><input id="plq" type="search" placeholder="Search items, materials, finishes…" value="${esc(UI.plq)}" style="max-width:420px">
   <div class="chips">${[['', 'All'], ['priced', 'Priced'], ['unpriced', 'Not priced'], ['fav', 'Favourites'], ['mine', 'Added by me']].map(([k, n]) => `<button class="chip ${(UI.pf || '') === k ? 'on' : ''}" data-pf="${k}">${n}</button>`).join('')}</div></div>
   <div class="scroll"><table class="stack"><thead><tr><th>Item</th><th>Subcategory</th><th>Unit</th><th>Options</th><th class="r">Rate</th><th></th></tr></thead><tbody>
   ${list.map(i => `<tr><td><b>${esc(i.name)}</b>${i.fav ? ' <span class="tag acc">★</span>' : ''}${!DIR[i.code] ? ' <span class="tag">mine</span>' : ''}<div class="hint">${esc(i.code)}</div></td><td>${esc(i.sub)}</td><td>${esc(i.unit)}</td><td class="hint">${i.vars.length}</td><td class="r">${range(i)}</td><td><button class="btn s" data-ed="${esc(i.code)}">${isPriced(i) ? 'Edit' : 'Add price'}</button></td></tr>`).join('') || '<tr><td colspan="6"><div class="empty">Nothing matches. Try another word, or add it as a new item.</div></td></tr>'}
   </tbody></table></div>${total > 250 ? `<p class="hint">Showing 250 of ${total}. Search or pick a category to narrow it.</p>` : ''}</div></div>`;
  $('.tree', v).onclick = e => { const b = e.target.closest('[data-c]'); if (b) { UI.cat = b.dataset.c || null; viewPrices(); } };
  $('#newCat', v).onclick = async e => { e.stopPropagation(); const r = await dialog(`<form><h2>New category</h2><div class="grid g2">${fld('Name', 'n', '', 'required')}${fld('Short code (3 letters)', 'c', '', 'required maxlength="5"')}${sel('Site stage', 's', '7 Carpentry', D.seq.map(s => s[0]))}${fld('Subcategories (comma separated)', 'subs', 'General')}</div><div class="acts"><button class="btn" type="button" data-close="x">Cancel</button><button class="btn p">Add</button></div></form>`); if (!r) return; const c = r.c.toUpperCase().replace(/[^A-Z]/g, ''); if (catOf(c).n !== c || CAT[c]) { toast('That code is taken'); return; } ST.lib.cats.push({ c, n: r.n, s: r.s, t: 'General', h: '9954', g: 18, subs: r.subs.split(',').map(x => x.trim()).filter(Boolean), d: '' }); saveLib(); UI.cat = c; viewPrices(); };
  const q = $('#plq', v); q.oninput = () => { clearTimeout(q._t); q._t = setTimeout(() => { UI.plq = q.value; viewPrices(); const n = $('#plq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
  // one handler per render: #view outlives each render, so addEventListener here stacked a copy per redraw
  v.onclick = e => {
    const f = e.target.closest('[data-pf]'); if (f) { UI.pf = f.dataset.pf; viewPrices(); return; }
    const ed = e.target.closest('[data-ed]'); if (ed) { e.stopPropagation(); openEditor(ed.dataset.ed); }
  };
  $('#newIt', v).onclick = async () => { if (EDITING) return; EDITING = true; try { await editItem(null, { cat: UI.cat }); } finally { EDITING = false; } viewPrices(); };
  $('#qp', v).onclick = quickPrice;
  $('#imp', v).onclick = importFlow;
}
let EDITING = false;
async function openEditor(code) { // one editor at a time
  if (EDITING) return; EDITING = true;
  try { await editItem(code); } finally { EDITING = false; }
  if ((location.hash || '').slice(1) === 'prices') viewPrices();
}
async function editItem(code, preset = {}) {
  const it = code ? clone(getItem(code)) : { code: 'X-' + uid(), cat: preset.cat || allCats()[0].c, sub: '', name: preset.name || '', unit: preset.unit || 'nos', f: 'NOS', basis: 'SI', hsn: '', gst: null, waste: 0, note: '', vars: [{ n: preset.spec || 'Standard', g: '', rate: preset.rate ?? null, cost: null }], fav: false, custom: true };
  const T = ST.settings.tax;
  const vrow = (x, i) => `<tr><td><input data-v="${i}" data-k="n" value="${esc(x.n)}"></td><td><select data-v="${i}" data-k="g"><option value="">Any</option>${grades().map(g => `<option value="${g}" ${x.g === g ? 'selected' : ''}>${esc(gname(g))}</option>`).join('')}</select></td><td><input type="number" step="any" data-v="${i}" data-k="rate" value="${esc(x.rate ?? '')}" style="width:110px;text-align:right" placeholder="Rate"></td><td><input type="number" step="any" data-v="${i}" data-k="cost" value="${esc(x.cost ?? '')}" style="width:100px;text-align:right" placeholder="${esc(x.rate ? r2(x.rate * ST.settings.margin.costPct / 100) : 'Cost')}"></td><td><button type="button" class="btn s g d" data-vdel="${i}" aria-label="Remove option">✕</button></td></tr>`;
  const html = () => `<form><div class="row"><h2 style="margin:0;flex:1">${code ? esc(it.name) : 'New item'}</h2><label class="c"><input type="checkbox" name="fav" ${it.fav ? 'checked' : ''}> Favourite</label></div>
   <div class="grid g3" style="margin-top:12px">${fld('Name', 'name', it.name, 'required')}${sel('Category', 'cat', it.cat, allCats().map(c => [c.c, c.n]))}<label class="f"><span>Subcategory</span><input name="sub" value="${esc(it.sub)}" list="subl"></label>
   <label class="f"><span>Unit</span><input name="unit" value="${esc(it.unit)}" list="unitl" required></label>
   ${sel('Quantity from', 'f', it.f, D.formulas.map(f => [f[0], f[0] + ': ' + f[1].slice(0, 60)]))}${sel('Basis', 'basis', it.basis, Object.entries(BASIS))}
   ${fld('HSN or SAC', 'hsn', it.hsn)}${fld(`${esc(T.name)} % for this item`, 'gst', it.gst ?? '', `type="number" step="any" placeholder="${esc(T.catRates?.[it.cat] ?? T.rate)} (default)"`)}${fld('Wastage %', 'waste', it.waste, 'type="number" step="any"')}</div>
   <datalist id="unitl">${D.units.map(u => `<option>${esc(u)}</option>`).join('')}</datalist><datalist id="subl">${(catOf(it.cat).subs || []).map(s => `<option>${esc(s)}</option>`).join('')}</datalist>
   <h3 style="margin-top:16px">Options and prices</h3>
   <div class="scroll"><table><thead><tr><th>Specification</th><th>Grade</th><th class="r">Rate per ${esc(it.unit)}</th><th class="r">Your cost</th><th></th></tr></thead><tbody id="vt">${it.vars.map(vrow).join('')}</tbody></table></div>
   <button type="button" class="btn s" id="vadd" style="margin-top:6px">+ Add option</button>
   <div class="grid g2" style="margin-top:12px">${fld('Other names (for search)', 'syn', it.syn || '', 'placeholder="e.g. POP, false roof"')}${fld('Note', 'note', it.note || '')}</div>
   <div class="acts">${code && !DIR[code] ? '<button type="button" class="btn d" id="idel" style="margin-right:auto">Delete item</button>' : code && ST.lib.items[code] ? '<button type="button" class="btn g" id="ireset" style="margin-right:auto">Reset to directory</button>' : ''}<button type="button" class="btn" data-close="x">Cancel</button><button class="btn p">Save</button></div></form>`;
  let action = null;
  const r = await dialog(html(), {
    wide: true, onOpen: (w, close) => {
      const sync = () => $$('[data-v]', w).forEach(el => { const x = it.vars[el.dataset.v]; const k = el.dataset.k; x[k] = (k === 'rate' || k === 'cost') ? (el.value === '' ? null : num(el.value)) : el.value; });
      w.addEventListener('click', e => {
        if (e.target.id === 'vadd') { sync(); it.vars.push({ n: '', g: '', rate: null, cost: null }); $('#vt', w).innerHTML = it.vars.map(vrow).join(''); }
        const d = e.target.closest('[data-vdel]'); if (d) { sync(); if (it.vars.length > 1) it.vars.splice(+d.dataset.vdel, 1); $('#vt', w).innerHTML = it.vars.map(vrow).join(''); }
        if (e.target.id === 'idel') { action = 'del'; close(null); } if (e.target.id === 'ireset') { action = 'reset'; close(null); }
      });
      w.addEventListener('submit', () => sync(), true);
    }
  });
  if (action === 'del') { if (await confirmBox(`Delete ${it.name}?`, 'Delete', true)) { delete ST.lib.items[code]; saveLib(); buildSearch(); } return; }
  if (action === 'reset') { delete ST.lib.items[code]; saveLib(); buildSearch(); toast('Back to the directory version'); return; }
  if (!r) return;
  Object.assign(it, { name: r.name, cat: r.cat, sub: r.sub, unit: r.unit, f: r.f, basis: r.basis, hsn: r.hsn, gst: r.gst === '' ? null : num(r.gst), waste: num(r.waste), syn: r.syn, note: r.note, fav: r.fav });
  it.vars = it.vars.filter(x => x.n || x.rate != null); if (!it.vars.length) it.vars = [{ n: 'Standard', g: '', rate: null, cost: null }];
  ST.lib.items[it.code] = it; saveLib(); buildSearch(); toast('Saved to your price list');
  return it;
}
function ensureGrades(it) { // one option per studio grade, added only where missing
  const base = it.vars.find(v => !v.g)?.n || it.vars[0]?.n || it.name;
  const missing = grades().filter(g => !it.vars.some(v => v.g === g));
  it.vars.splice(0, 0, ...missing.map(g => ({ n: base + ', ' + (gname(g) || g).toLowerCase(), g, rate: null, cost: null })));
}
async function quickPrice() {
  const codes = [...new Set(D.tpl.map(t => t[1]).concat(Object.values(ST.lib.items).filter(i => i.fav).map(i => i.code)))];
  const rows = codes.map(getItem).filter(Boolean).sort((a, b) => catOf(a.cat).n.localeCompare(catOf(b.cat).n));
  const N = ST.settings.pkg.names;
  const gv = (it, g) => it.vars.find(v => v.g === g)?.rate ?? '';
  const r = await dialog(`<form><h2>Quick price setup</h2><p class="sub">The ${rows.length} items that room templates use most. Type your rate for each grade you sell; leave the rest blank. No spreadsheet needed.</p>
   <input type="search" id="qpf" placeholder="Filter" style="margin:10px 0;max-width:300px">
   <div class="scroll" style="max-height:58vh"><table><thead><tr><th>Item</th><th>Unit</th>${grades().map(g => `<th class="r">${esc(N[g])}</th>`).join('')}</tr></thead><tbody>
   ${rows.map(it => `<tr data-h="${esc((it.name + ' ' + catOf(it.cat).n).toLowerCase())}"><td><b>${esc(it.name)}</b><div class="hint">${esc(catOf(it.cat).n)}</div></td><td>${esc(it.unit)}</td>${grades().map(g => `<td class="r"><input type="number" step="any" name="${esc(it.code)}|${g}" value="${esc(gv(it, g))}" style="width:100px;text-align:right"></td>`).join('')}</tr>`).join('')}
   </tbody></table></div><div class="acts"><button type="button" class="btn" data-close="x">Cancel</button><button class="btn p">Save prices</button></div></form>`, { wide: true, onOpen: w => { $('#qpf', w).oninput = e => { const q = e.target.value.toLowerCase(); $$('tr[data-h]', w).forEach(tr => tr.hidden = !tr.dataset.h.includes(q)); }; } });
  if (!r) return;
  let n = 0;
  for (const [k, val] of Object.entries(r)) {
    const [code, g] = k.split('|'); if (!g) continue;
    const cur = getItem(code); const old = cur.vars.find(v => v.g === g)?.rate ?? '';
    if (String(old) === String(val)) continue;
    const it = ownItem(code); ensureGrades(it); const v = it.vars.find(x => x.g === g); v.rate = val === '' ? null : num(val); n++;
  }
  saveLib(); buildSearch(); toast(`${n} prices saved`); if (location.hash === '#prices') viewPrices();
}

/* import: a file, a paste from Excel, or any messy text read by Claude */
function parseTable(text) {
  const delim = text.includes('\t') ? '\t' : (text.split('\n')[0].split(';').length > text.split('\n')[0].split(',').length ? ';' : ',');
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === delim) { row.push(cell.trim()); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell.trim()); if (row.some(Boolean)) rows.push(row); row = []; cell = ''; } else cell += c;
  }
  row.push(cell.trim()); if (row.some(Boolean)) rows.push(row);
  return rows;
}
const COLS = { name: /item|descr|particular|product|work|name|material/i, spec: /spec|variant|brand|finish|grade|model|size|option/i, unit: /^(unit|uom|per)$|unit/i, rate: /rate|price|amount|cost to client|mrp|selling/i, cost: /cost|purchase|buy|vendor/i, cat: /categ|section|trade|group|head/i, gst: /gst|tax|vat/i };
function detectCols(head, body) {
  const map = {}; const used = new Set();
  for (const k of ['rate', 'cost', 'name', 'spec', 'unit', 'cat', 'gst']) {
    const i = head.findIndex((h, j) => !used.has(j) && COLS[k].test(h) && !(k === 'rate' && /cost/i.test(h) && !/client|sell/i.test(h)));
    if (i >= 0) { map[k] = i; used.add(i); }
  }
  if (map.rate == null) { const i = head.findIndex((h, j) => !used.has(j) && body.slice(0, 10).every(r => !r[j] || num(r[j]) > 0)); if (i >= 0) { map.rate = i; used.add(i); } }
  if (map.name == null) { const i = head.findIndex((h, j) => !used.has(j)); if (i >= 0) map.name = i; }
  return map;
}
function normUnit(u) {
  u = String(u || '').toLowerCase().replace(/[.\s]/g, '');
  const m = { sqft: /^(sqft|sft|sq\.?ft|squarefeet|squarefoot|psf|ft2)$/, sqm: /^(sqm|sqmt|m2|squaremetre|squaremeter)$/, rft: /^(rft|rf|runningfeet|runningfoot|lft|ft)$/, rmt: /^(rmt|rm|runningmetre|mtr|m)$/, nos: /^(nos|no|pcs|pc|piece|each|ea|qty|unit)$/, pts: /^(pts|point|points|pt)$/, LS: /^(ls|lumpsum|job|lot)$/, set: /^(set|sets)$/ };
  for (const [k, re] of Object.entries(m)) if (re.test(u)) return k;
  return u || '';
}
function matchRow(name, spec) {
  const res = searchItems(name, 5); if (!res.length) { const w = name.split(/\s+/).filter(x => x.length > 3); for (const x of w) { const r = searchItems(x, 3); if (r.length) return { it: r[0], conf: .4 }; } return null; }
  const a = new Set(name.toLowerCase().split(/\W+/).filter(Boolean)); const b = new Set(res[0].name.toLowerCase().split(/\W+/).filter(Boolean));
  const inter = [...a].filter(x => b.has(x)).length; return { it: res[0], conf: Math.min(1, inter / Math.max(1, Math.min(a.size, b.size)) * .9 + .1) };
}
async function importFlow() {
  const sample = window.claude ? await claude.use('sample').catch(() => null) : null;
  const r = await dialog(`<h2>Import prices</h2>
   <div class="grid g2" style="margin-top:12px">
    <div class="card"><h3>From a file</h3><p class="hint">CSV from Excel or Google Sheets (File, Save as CSV). Any column order, any headings.</p><input type="file" id="impFile" accept=".csv,.tsv,.txt,text/csv"></div>
    <div class="card"><h3>Paste from Excel</h3><p class="hint">Select the cells in Excel, copy, and paste here with the heading row.</p><textarea id="impPaste" placeholder="Item&#9;Unit&#9;Rate"></textarea><button class="btn s" id="impGo" style="margin-top:6px">Read the paste</button></div>
    ${sample ? `<div class="card" style="grid-column:1/-1"><h3>Anything else, read by Claude</h3><p class="hint">Paste an old quotation, a vendor rate list, WhatsApp messages or notes. Claude pulls out the items and rates for you to check.</p><textarea id="impAi" style="min-height:120px" placeholder="e.g. Kitchen base unit BWP ply with acrylic shutters 1850 per sft…"></textarea><button class="btn s" id="impAiGo" style="margin-top:6px">Read with Claude</button><span id="aiSt" class="hint"></span></div>` : ''}
   </div><div class="acts"><button class="btn" data-close="x">Close</button></div>`, {
    wide: true, onOpen: (w, close) => {
      $('#impFile', w).onchange = async e => { const f = e.target.files[0]; if (f) close({ rows: parseTable(await f.text()) }); };
      $('#impGo', w).onclick = () => { const t = $('#impPaste', w).value; if (t.trim()) close({ rows: parseTable(t) }); };
      const ai = $('#impAiGo', w); if (ai) ai.onclick = async () => {
        const t = $('#impAi', w).value.trim(); if (!t) return; ai.disabled = true; $('#aiSt', w).textContent = ' Reading…';
        try {
          const out = await sample.json(`You extract a price list for an Indian interior design studio. From the text below, return a JSON array of objects with keys name (the item, short), spec (material, brand or finish, or ""), unit (one of sqft, sqm, rft, rmt, nos, pts, set, LS, or the unit written), rate (number, price to the client, no currency), cost (number or null), category (short trade name such as Kitchen, Wardrobe, Flooring, Paint, Electrical, or ""). Ignore totals and quantities. Return only the array.\n\nTEXT:\n${t.slice(0, 20000)}`, { modelTier: 'default' });
          const arr = Array.isArray(out) ? out : (out?.items || []);
          close({ rows: [['name', 'spec', 'unit', 'rate', 'cost', 'category'], ...arr.map(o => [o.name, o.spec, o.unit, o.rate, o.cost ?? '', o.category])] });
        } catch (e) { ai.disabled = false; $('#aiSt', w).textContent = e?.code === 'not_granted' ? ' Claude is not available here.' : ' Could not read that. Try a shorter piece.'; }
      };
    }
  });
  if (!r || !r.rows || r.rows.length < 2) { if (r) toast('Need a heading row and at least one item'); return; }
  const head = r.rows[0], body = r.rows.slice(1);
  let map = detectCols(head, body);
  const colSel = (k, label) => `<label class="f"><span>${label}</span><select data-map="${k}"><option value="">Not in file</option>${head.map((h, i) => `<option value="${i}" ${map[k] === i ? 'selected' : ''}>${esc(h || 'Column ' + (i + 1))}</option>`).join('')}</select></label>`;
  const m2 = await dialog(`<h2>Which column is which?</h2><p class="sub">${body.length} rows found. We guessed the columns; fix any that are wrong.</p>
   <div class="grid g4" style="margin-top:12px">${colSel('name', 'Item name')}${colSel('spec', 'Specification')}${colSel('unit', 'Unit')}${colSel('rate', 'Rate to client')}${colSel('cost', 'Your cost')}${colSel('cat', 'Category')}</div>
   <div class="scroll" style="margin-top:12px;max-height:260px"><table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.slice(0, 6).map(rw => `<tr>${head.map((_, i) => `<td>${esc(rw[i] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
   <div class="acts"><button class="btn" data-close="x">Cancel</button><button class="btn p" data-close="ok" id="mapOk">Match to my items</button></div>`, { wide: true, onOpen: w => w.addEventListener('change', e => { const s = e.target.closest('[data-map]'); if (s) map[s.dataset.map] = s.value === '' ? undefined : +s.value; }) });
  if (!m2) return;
  if (map.name == null || map.rate == null) { toast('Pick at least the item name and rate columns'); return; }
  const g = (rw, k) => map[k] == null ? '' : (rw[map[k]] ?? '');
  const rows = body.filter(rw => g(rw, 'name') && num(g(rw, 'rate')) > 0).map(rw => {
    const name = g(rw, 'name'), spec = g(rw, 'spec'); const m = matchRow(name + ' ' + spec, spec) || matchRow(name);
    return { name, spec, unit: normUnit(g(rw, 'unit')), rate: num(g(rw, 'rate')), cost: g(rw, 'cost') === '' ? null : num(g(rw, 'cost')), catText: g(rw, 'cat'), match: m && m.conf >= .5 ? m.it.code : '', conf: m?.conf || 0, guess: m?.it, on: true };
  });
  const catGuess = t => { const tl = String(t || '').toLowerCase(); const c = allCats().find(c => tl && (c.n.toLowerCase().includes(tl) || tl.includes(c.n.toLowerCase().split(' ')[0]))); return c?.c || 'DCR'; };
  const rr = await dialog(`<h2>Check the matches</h2>
   <div class="scroll" style="max-height:60vh;margin-top:10px"><table><thead><tr><th></th><th>From your file</th><th>Unit</th><th class="r">Rate</th><th>Goes to</th></tr></thead><tbody>
   ${rows.map((x, i) => `<tr><td><input type="checkbox" data-on="${i}" checked aria-label="Import this row"></td><td><b>${esc(x.name)}</b>${x.spec ? `<div class="hint">${esc(x.spec)}</div>` : ''}</td><td>${esc(x.unit)}</td><td class="r">${money(x.rate)}</td>
   <td><select data-m="${i}"><option value="">New item in ${esc(catOf(catGuess(x.catText)).n)}</option>${x.guess ? `<option value="${esc(x.guess.code)}" ${x.match ? 'selected' : ''}>${esc(x.guess.name)} (${Math.round(x.conf * 100)}% sure)</option>` : ''}</select></td></tr>`).join('')}
   </tbody></table></div><div class="acts"><button class="btn" data-close="x">Cancel</button><button class="btn p" data-close="ok">Import ${rows.length} rows</button></div>`, { wide: true, onOpen: w => w.addEventListener('change', e => { const m = e.target.closest('[data-m]'); if (m) rows[m.dataset.m].match = m.value; const o = e.target.closest('[data-on]'); if (o) rows[o.dataset.on].on = o.checked; }) });
  if (!rr) return;
  let upd = 0, add = 0;
  for (const x of rows.filter(x => x.on)) {
    if (x.match) {
      const it = ownItem(x.match); let rate = x.rate, cost = x.cost;
      const conv = (it.unit === 'sqft' && x.unit === 'sqm') ? 1 / 10.7639 : (it.unit === 'rft' && x.unit === 'rmt') ? 1 / 3.2808 : 1;
      if (conv !== 1) { rate = r2(rate * conv); cost = cost == null ? null : r2(cost * conv); }
      else if (x.unit && x.unit !== it.unit && !isPriced(it)) it.unit = x.unit;
      const spec = x.spec || '';
      let v = spec ? it.vars.find(v => v.n.toLowerCase() === spec.toLowerCase()) : it.vars.find(v => v.rate == null) || it.vars[0];
      if (!v) { v = { n: spec, g: '', rate: null, cost: null }; it.vars.push(v); }
      v.rate = rate; if (cost != null) v.cost = cost; upd++;
    } else {
      const code = 'X-' + uid(); const c = catGuess(x.catText);
      ST.lib.items[code] = { code, cat: c, sub: 'Imported', name: x.name, unit: x.unit || 'nos', f: { sqft: 'MAN', rft: 'RFT', pts: 'PTS', LS: 'LS' }[x.unit] || 'NOS', basis: 'SI', hsn: '', gst: null, waste: 0, note: 'Imported', vars: [{ n: x.spec || 'Standard', g: '', rate: x.rate, cost: x.cost }], fav: false, custom: true }; add++;
    }
  }
  saveLib(); buildSearch(); toast(`${upd} prices updated, ${add} new items added`); if (location.hash === '#prices') viewPrices();
}
