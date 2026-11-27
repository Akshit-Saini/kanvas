/* views 1: onboarding and studio setup */
const UI = { stab: 'studio', ptab: {}, cat: null, plq: '', pricedOnly: false, leadStage: '', qroom: '' };
function getPath(o, p) { return p.split('.').reduce((a, k) => a?.[k], o); }
function setPath(o, p, v) { const k = p.split('.'); const last = k.pop(); const t = k.reduce((a, x) => (a[x] ||= {}), o); t[last] = v; }
function inVal(el) { if (el.type === 'checkbox') return el.checked; if (el.type === 'number' || el.dataset.num !== undefined) return el.value === '' ? null : num(el.value); return el.value; }
/* inputs with data-s="path" write straight into studio settings */
function sIn(label, path, type = 'text', extra = '', hint = '') {
  const v = getPath(ST.settings, path);
  if (type === 'checkbox') return `<label class="c"><input type="checkbox" data-s="${path}" ${v ? 'checked' : ''} ${extra}> ${label}</label>${hint ? `<div class="hint">${hint}</div>` : ''}`;
  return `<label class="f"><span>${label}</span><input type="${type}" data-s="${path}" value="${esc(v ?? '')}" ${type === 'number' ? 'step="any"' : ''} ${extra}>${hint ? `<span class="hint" style="white-space:normal">${hint}</span>` : ''}</label>`;
}
function sSel(label, path, opts, extra = '', hint = '') {
  const v = getPath(ST.settings, path);
  return `<label class="f"><span>${label}</span><select data-s="${path}" ${extra}>${opts.map(o => { const [a, b] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(a)}" ${String(a) === String(v) ? 'selected' : ''}>${esc(b)}</option>`; }).join('')}</select>${hint ? `<span class="hint" style="white-space:normal">${hint}</span>` : ''}</label>`;
}
function bindSettings(root, rerender) {
  root.addEventListener('change', e => {
    const el = e.target.closest('[data-s]'); if (!el) return;
    let v = inVal(el); if (el.tagName === 'SELECT' && el.dataset.num !== undefined) v = num(v);
    setPath(ST.settings, el.dataset.s, v); saveSettings();
    if (el.dataset.s === 'studio.name') $('#brandName').textContent = v || '';
    if (el.hasAttribute('data-rr')) rerender();
    else updateTaxPreview();
  });
}

async function onboarding() {
  const S = ST.settings;
  if (ST.backend === 'cloud' && !S.studio.name) S.studio.name = Cloud.studio.name;
  const r = await dialog(`<form>
    <div class="row" style="gap:10px;margin-bottom:8px"><svg style="width:36px;height:36px" aria-hidden="true"><use href="#logo"/></svg><span class="wm">kanvas</span></div><h2>Set up your studio</h2>
    <p class="sub">Four questions, then you are in. Everything here can be changed later in Studio setup.</p>
    <div class="grid g2" style="margin-top:14px">
      ${fld('Studio name', 'name', S.studio.name, 'required placeholder="e.g. Aangan Interiors"')}
      ${sel('State you are registered in', 'state', S.studio.state, STATES)}
    </div>
    <h3 style="margin-top:18px">Tax</h3>
    <div class="grid g3">
      ${sel('Do you charge GST?', 'taxon', 'yes', [['yes', 'Yes, I am registered'], ['no', 'No, not registered']])}
      ${fld('Rate on execution work %', 'rate', S.tax.rate, 'type="number" step="any"')}
      ${fld('Rate on design fee %', 'feeRate', S.tax.feeRate, 'type="number" step="any"')}
    </div>
    <p class="hint">Turnkey work is usually billed as a works contract at 18% and design fees at 18%. Your accountant should confirm the rates that apply to you.</p>
    <h3 style="margin-top:18px">Design fee</h3>
    <div class="grid g3">
      ${sel('How do you charge it?', 'feemode', S.fee.mode, [['percent', '% of project value'], ['per_sqft', 'Per sq ft of carpet area'], ['fixed', 'Fixed amount'], ['per_room', 'Per room'], ['in_rates', 'Built into item rates'], ['none', 'No separate fee']])}
      ${fld('Value', 'feeval', S.fee.value, 'type="number" step="any"')}
    </div>
    <h3 style="margin-top:18px">Prices</h3>
    ${sel('How do you want to start?', 'demo', 'demo', [['demo', 'Load sample prices for about 130 common items, then change them'], ['empty', 'Start with an empty price list']])}
    <div class="acts"><button class="btn p" type="submit">Open my studio</button></div></form>`);
  if (!r) { S.onboarded = true; saveSettings(); return; }
  S.studio.name = r.name || S.studio.name; S.studio.state = r.state;
  S.tax.on = r.taxon === 'yes'; S.tax.rate = num(r.rate); S.tax.feeRate = num(r.feeRate);
  S.fee.mode = r.feemode; S.fee.value = num(r.feeval);
  if (r.demo === 'demo') { seedDemo(); saveLib(); buildSearch(); }
  S.onboarded = true; saveSettings();
  $('#brandName').textContent = S.studio.name || '';
}

const STABS = [['studio', 'Studio and brand'], ['tax', 'Tax'], ['fee', 'Design fee and charges'], ['margin', 'Margins and packages'], ['meas', 'Measurement rules'], ['docs', 'Quotes and invoices'], ['pay', 'Payment schedules'], ['pipe', 'Pipeline and team'], ['team', 'People and logins'], ['data', 'Backup and data']];
function viewStudio() {
  const v = $('#view'); const t = UI.stab;
  v.innerHTML = `<div class="top"><div><h1>Studio setup</h1><p class="sub">Your studio's own rules. Every quote uses these unless a project overrides them.</p></div></div>
  <div class="tabs" role="tablist">${STABS.map(([k, n]) => `<button role="tab" data-tab="${k}" class="${k === t ? 'on' : ''}">${n}</button>`).join('')}</div>
  <div id="spane">${({ studio: paneStudio, tax: paneTax, fee: paneFee, margin: paneMargin, meas: paneMeas, docs: paneDocs, pay: panePay, pipe: panePipe, team: paneTeam, data: paneData })[t]()}</div>`;
  v.querySelector('.tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { UI.stab = b.dataset.tab; viewStudio(); } };
  bindSettings($('#spane'), viewStudio);
  paneHooks[t]?.($('#spane'));
  updateTaxPreview();
}
const paneHooks = {};
function paneStudio() {
  const S = ST.settings.studio;
  return `<div class="grid g2">
  <div class="card"><h3>Studio</h3><div class="grid g2">
    ${sIn('Studio name', 'studio.name')}${sIn('Tagline', 'studio.tagline')}
    ${sIn('Phone', 'studio.phone', 'tel')}${sIn('Email', 'studio.email', 'email')}
    ${sIn('Website', 'studio.website')}${sIn('City', 'studio.city')}
    ${sSel('State of registration', 'studio.state', STATES, '', 'Used to decide CGST and SGST or IGST')}
    ${sIn('PAN', 'studio.pan')}
  </div><div style="margin-top:10px">${sIn('Address', 'studio.address')}</div></div>
  <div class="card"><h3>Brand on quotes</h3>
    <div class="row" style="align-items:flex-start;gap:16px">
      <div style="width:180px;height:90px;border:1px dashed var(--line);border-radius:10px;display:flex;align-items:center;justify-content:center;overflow:hidden" id="logoBox">${S.logo ? `<img src="${esc(S.logo)}" alt="Logo" style="max-width:100%;max-height:100%">` : '<span class="hint">No logo yet</span>'}</div>
      <div class="grid" style="flex:1"><label class="f"><span>Logo (PNG or JPG)</span><input type="file" accept="image/*" id="logoIn"></label>${S.logo ? '<button class="btn s g d" id="logoDel">Remove logo</button>' : ''}</div>
    </div>
    <div class="grid g2" style="margin-top:12px">${sIn('Accent colour', 'studio.accent', 'color', 'style="height:44px;padding:4px"')}${sIn('Signatory name', 'studio.signName')}</div>
    <h3 style="margin-top:16px">Bank details for invoices</h3>
    <div class="grid g2">${sIn('Account name', 'studio.bank.name')}${sIn('Account number', 'studio.bank.acc')}${sIn('IFSC', 'studio.bank.ifsc')}${sIn('Branch', 'studio.bank.branch')}${sIn('UPI ID', 'studio.bank.upi')}</div>
  </div></div>`;
}
paneHooks.studio = el => {
  $('#logoIn', el).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const img = new Image(); img.src = URL.createObjectURL(f); await img.decode();
    const sc = Math.min(1, 360 / img.width, 160 / img.height); const c = document.createElement('canvas'); c.width = img.width * sc; c.height = img.height * sc;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    ST.settings.studio.logo = c.toDataURL('image/png'); saveSettings(); viewStudio();
  };
  const d = $('#logoDel', el); if (d) d.onclick = () => { ST.settings.studio.logo = ''; saveSettings(); viewStudio(); };
};
function paneTax() {
  const T = ST.settings.tax;
  return `<div class="grid g2">
  <div class="card"><h3>Your tax rules</h3>
    ${sIn('Charge tax on quotes and invoices', 'tax.on', 'checkbox', 'data-rr', 'Switch off if you are not registered, or for a project billed outside the tax system. Each project can also override this.')}
    <div class="grid g2" style="margin-top:12px">
      ${sIn('Tax name', 'tax.name', 'text', 'list="taxnames"', 'GST, VAT, Sales tax… Anything other than GST shows as one line.')}
      ${sIn('Registration label', 'tax.regLabel')}
      ${sIn('Registration number', 'studio.gstin')}
      ${sSel('Prices you enter are', 'tax.inclusive', [['false', 'Before tax (tax added on top)'], ['true', 'Including tax']], 'data-rr')}
    </div>
    <datalist id="taxnames"><option>GST</option><option>VAT</option><option>Sales tax</option></datalist>
    <div class="grid g2" style="margin-top:12px">
      ${sSel('How tax is worked out', 'tax.mode', [['single', 'One rate on all execution work'], ['line', 'Rate per category, with item overrides']], 'data-rr', 'One rate suits a turnkey works contract. Per category suits supply-only or mixed billing.')}
      ${sSel('Split', 'tax.split', [['auto', 'Auto: CGST + SGST in your state, IGST outside'], ['intra', 'Always CGST + SGST'], ['inter', 'Always IGST'], ['single', 'One line, no split']], 'data-rr')}
      ${sIn('Rate on execution work %', 'tax.rate', 'number', 'data-rr')}
      ${sIn('Rate on design fee %', 'tax.feeRate', 'number')}
      ${sIn('SAC for execution', 'tax.sac')}${sIn('SAC for design fee', 'tax.feeSac')}
    </div>
    <div style="margin-top:12px" class="grid">${sIn('Show the tax breakup on quotes', 'tax.showBreakup', 'checkbox')}${sIn('Show HSN or SAC per line on quotes', 'tax.showHsn', 'checkbox')}</div>
  </div>
  <div class="grid" style="align-content:start">
    <div class="card soft"><h3>Live example</h3><p class="hint">A project of ${money(100000)} of work in Kitchen and Paint, with your current fee and charges.</p><div id="taxPrev"></div></div>
    <div class="note i">GST rates changed under GST 2.0 from 22 September 2025, and the right rate depends on how you bill (works contract or separate supply). Have your accountant confirm the rates you set here.</div>
  </div></div>
  ${T.mode === 'line' ? `<div class="card" style="margin-top:14px"><h3>Rate per category</h3><p class="hint">Leave blank to use ${esc(T.rate)}%. Single items can override these in the price list.</p>
    <div class="grid g3" style="margin-top:8px">${allCats().map(c => `<label class="f"><span>${esc(c.n)}</span><input type="number" step="any" data-cr="${esc(c.c)}" value="${esc(T.catRates?.[c.c] ?? '')}" placeholder="${esc(T.rate)}"></label>`).join('')}</div></div>` : ''}`;
}
paneHooks.tax = el => {
  el.addEventListener('change', e => { const i = e.target.closest('[data-cr]'); if (!i) return; const T = ST.settings.tax; T.catRates ||= {}; if (i.value === '') delete T.catRates[i.dataset.cr]; else T.catRates[i.dataset.cr] = num(i.value); saveSettings(); updateTaxPreview(); });
  const s = $('[data-s="tax.inclusive"]', el); if (s) s.onchange = e => { e.stopPropagation(); ST.settings.tax.inclusive = s.value === 'true'; saveSettings(); viewStudio(); };
};
function samplePreview() {
  const p = { id: 'x', rooms: [], lines: [{ id: 'a', code: 'KIT-02-01', sec: 'KIT', on: true, auto: false, qty: 50, rate: 1200, waste: 0 }, { id: 'b', code: 'WLP-02-02', sec: 'WLP', on: true, auto: false, qty: 1000, rate: 40, waste: 0 }], carpet: 1000, grade: 'P', mode: 'item', site: { state: ST.settings.studio.state } };
  return p;
}
function updateTaxPreview() {
  const el = $('#taxPrev'); if (!el) return;
  const t = projectTotals(samplePreview());
  el.innerHTML = ledgerHtml(t, true);
}
function ledgerHtml(t, compact) {
  const ln = (a, b, cls = '') => `<div class="ln ${cls}"><span>${a}</span><span>${b}</span></div>`;
  return ln('Work (itemised)', money(t.sub)) + (t.disc ? ln('Discount', '−' + money(t.disc)) : '') +
    t.charges.map(c => ln(esc(c.name), money(c.amt))).join('') +
    (t.fee.mode === 'in_rates' ? ln(esc(t.fee.label), 'in rates') : t.fee.amt ? ln(esc(t.fee.label), money(t.fee.amt)) : '') +
    (t.tax.on ? t.taxLines.map(x => ln(esc(x.label) + (t.tax.inclusive ? ' (included)' : ''), money(x.tax))).join('') : ln('Tax', 'off')) +
    (t.roundOff ? ln('Round off', money(t.roundOff, 2)) : '') + ln('Total', money(t.grand), 'tot');
}
function paneFee() {
  const F = ST.settings.fee;
  const modes = [['percent', '% of project value', 'A percentage of the work value after discount'], ['per_sqft', 'Per sq ft of carpet area', 'Rate × carpet area of the project'], ['fixed', 'Fixed amount', 'One amount per project'], ['per_room', 'Per room', 'Rate × number of rooms in the project'], ['in_rates', 'Built into item rates', 'Every line rate is raised by this % and no fee line is shown'], ['none', 'No design fee', 'Nothing is added']];
  const unit = { percent: '%', per_sqft: money(0).replace(/[0.,]/g, '') + ' per sq ft', fixed: money(0).replace(/[0.,]/g, ''), per_room: money(0).replace(/[0.,]/g, '') + ' per room', in_rates: '% uplift', none: '' }[F.mode];
  return `<div class="grid g2">
  <div class="card"><h3>Design fee</h3><div class="grid" style="gap:6px">${modes.map(([k, n, h]) => `<label class="c" style="align-items:flex-start;padding:6px 0"><input type="radio" name="feemode" value="${k}" ${F.mode === k ? 'checked' : ''} style="margin-top:3px"><span><b>${n}</b><br><span class="hint">${h}</span></span></label>`).join('')}</div>
   ${F.mode !== 'none' ? `<div class="grid g2" style="margin-top:12px">${sIn('Value (' + unit + ')', 'fee.value', 'number')}${['percent', 'per_sqft', 'fixed', 'per_room'].includes(F.mode) ? sIn('Minimum fee', 'fee.min', 'number') : ''}${sIn('Label on quote', 'fee.label')}
   ${F.mode === 'percent' ? sSel('Percentage of', 'fee.base', [['all', 'All work after discount'], ['cats', 'Selected categories only']], 'data-rr') : ''}</div>
   <div class="grid" style="margin-top:10px">${sIn('Fee is taxable', 'fee.taxable', 'checkbox')}</div>` : ''}
   ${F.mode === 'percent' && F.base === 'cats' ? `<div style="margin-top:12px"><span class="hint">Categories the fee applies to</span><div class="chips" style="margin-top:6px">${allCats().map(c => `<button class="chip ${F.baseCats.includes(c.c) ? 'on' : ''}" data-fc="${esc(c.c)}">${esc(c.n)}</button>`).join('')}</div></div>` : ''}
  </div>
  <div class="grid" style="align-content:start">
  <div class="card"><h3>Other charges</h3><p class="hint">Supervision, transport, contingency or anything you add to quotes. Switch on the ones you use by default; each project can switch them on or off.</p>
   <div class="scroll"><table><thead><tr><th>On</th><th>Name</th><th>How</th><th class="r">Value</th><th>Taxed</th><th></th></tr></thead><tbody>
   ${ST.settings.charges.map((c, i) => `<tr><td><input type="checkbox" data-ch="${i}" data-k="on" ${c.on ? 'checked' : ''} aria-label="On by default"></td><td><input data-ch="${i}" data-k="name" value="${esc(c.name)}"></td>
   <td><select data-ch="${i}" data-k="mode">${[['percent', '% of work'], ['fixed', 'Fixed'], ['per_sqft', 'Per sq ft']].map(([a, b]) => `<option value="${a}" ${c.mode === a ? 'selected' : ''}>${b}</option>`).join('')}</select></td>
   <td><input type="number" step="any" style="width:100px;text-align:right" data-ch="${i}" data-k="value" value="${esc(c.value)}"></td><td><input type="checkbox" data-ch="${i}" data-k="taxable" ${c.taxable ? 'checked' : ''} aria-label="Taxable"></td><td><button class="btn s g d" data-chdel="${i}" aria-label="Remove">✕</button></td></tr>`).join('')}
   </tbody></table></div><button class="btn s" id="chAdd" style="margin-top:8px">+ Add a charge</button></div>
  <div class="card soft"><h3>Live example</h3><div id="taxPrev"></div></div></div></div>`;
}
paneHooks.fee = el => {
  el.addEventListener('change', e => {
    const r = e.target.closest('[name=feemode]'); if (r) { ST.settings.fee.mode = r.value; saveSettings(); viewStudio(); return; }
    const c = e.target.closest('[data-ch]'); if (c) { const ch = ST.settings.charges[c.dataset.ch]; ch[c.dataset.k] = c.type === 'checkbox' ? c.checked : c.type === 'number' ? num(c.value) : c.value; saveSettings(); updateTaxPreview(); }
  });
  el.addEventListener('click', e => {
    const fc = e.target.closest('[data-fc]'); if (fc) { const a = ST.settings.fee.baseCats; const i = a.indexOf(fc.dataset.fc); i < 0 ? a.push(fc.dataset.fc) : a.splice(i, 1); saveSettings(); viewStudio(); }
    const d = e.target.closest('[data-chdel]'); if (d) { ST.settings.charges.splice(+d.dataset.chdel, 1); saveSettings(); viewStudio(); }
    if (e.target.id === 'chAdd') { ST.settings.charges.push({ id: uid(), name: 'New charge', mode: 'fixed', value: 0, on: false, taxable: true }); saveSettings(); viewStudio(); }
  });
};
function paneMargin() {
  const P = ST.settings.pkg;
  return `<div class="grid g2"><div class="card"><h3>Margins</h3><div class="grid g2">
    ${sIn('Cost as % of rate, when no cost is entered', 'margin.costPct', 'number', '', 'Used to estimate margin until you enter real costs on items')}
    ${sIn('Target margin %', 'margin.target', 'number', '', 'Quotes under this show a warning to you, never to the client')}</div>
    <div style="margin-top:10px">${sIn('Warn me when a quote is under target', 'margin.warn', 'checkbox')}</div></div>
  <div class="card"><h3>Packages</h3><p class="hint">Grades switch every line's specification and rate in one click. Per sq ft rates are used when a project is priced by carpet area.</p>
   <div class="scroll"><table><thead><tr><th>Grade</th><th>Name</th><th class="r">Rate per sq ft</th></tr></thead><tbody>${GR.map(g => `<tr><td>${g}</td><td>${sIn('', 'pkg.names.' + g).replace('<span></span>', '')}</td><td>${sIn('', 'pkg.rates.' + g, 'number').replace('<span></span>', '')}</td></tr>`).join('')}</tbody></table></div>
   <div style="margin-top:10px">${sSel('Default grade for new projects', 'pkg.defaultGrade', GR.map(g => [g, P.names[g]]))}</div></div></div>`;
}
function paneMeas() {
  return `<p class="sub" style="margin-bottom:14px">Defaults follow the Indian Standard method of measurement (IS 1200) and common studio practice. Change any of them to match how you measure.</p>
  <div class="grid g2"><div class="card"><h3>Walls and paint</h3><div class="grid g2">
   ${sSel('Openings in walls', 'meas.opening', [['is1200', 'IS 1200: by size of opening'], ['all', 'Deduct every opening'], ['none', 'Deduct nothing']])}
   ${sIn('No deduction up to (sq ft)', 'meas.small', 'number', '', 'IS 1200 Pt 13: 0.5 sq m = 5.38 sq ft')}
   ${sIn('Full deduction above (sq ft)', 'meas.large', 'number', '', 'IS 1200: 3 sq m = 32.29 sq ft; between the two, half for internal doors, full for outer walls')}
   ${sIn('Reveal depth added for large openings (ft)', 'meas.reveal', 'number')}
   ${sIn('Paint above false ceiling (ft)', 'meas.paintAboveFC', 'number', '', 'Walls are painted to the false ceiling plus this margin (studio practice, 6 in)')}
   ${sIn('False ceiling drop when not entered (ft)', 'meas.fcDrop', 'number')}</div></div>
  <div class="card"><h3>Floors and ceilings</h3><div class="grid g2">
   ${sIn('Floor voids ignored up to (sq ft)', 'meas.voidMin', 'number', '', 'IS 1200 Pt 11: 0.2 sq m = 2.15 sq ft')}
   ${sIn('Ceiling openings deducted above (sq ft)', 'meas.ceilOpen', 'number', '', 'IS 1200 Pt 10: 0.4 sq m')}
   ${sSel('Wastage on the client quote', 'meas.waste', [['net', 'Bill net quantity (IS 1200), wastage in cost only'], ['gross', 'Bill quantity plus wastage']])}
   <div>${sIn('Skirting: subtract door widths', 'meas.skrDoors', 'checkbox')}</div></div></div>
  <div class="card"><h3>Carpentry, curtains, points</h3><div class="grid g2">
   ${sIn('Minimum chargeable area per unit (sq ft)', 'meas.minCarp', 'number')}
   ${sIn('Curtain fullness', 'meas.fullness', 'number', '', '2 to 2.5 times the width')}
   ${sIn('Curtain overlap each side (ft)', 'meas.overlap', 'number')}
   ${sIn('Wiring run included in a point (m)', 'meas.pointRun', 'number')}</div></div></div>`;
}
function paneDocs() {
  return `<div class="grid g2"><div class="card"><h3>Quotes</h3><div class="grid g2">
   ${sIn('Quote number prefix', 'quote.prefix')}${sIn('Next number', 'quote.next', 'number')}
   ${sIn('Valid for (days)', 'quote.validity', 'number')}${sSel('Group lines by', 'quote.groupBy', [['room', 'Room'], ['section', 'Category']])}
   ${sIn('Currency symbol', 'money.cur')}${sSel('Round totals to nearest', 'money.round', [[1, '1'], [10, '10'], [100, '100'], [1000, '1,000']], 'data-num')}</div>
   <div class="grid" style="margin-top:10px">${sIn('Show quantities', 'quote.showQty', 'checkbox')}${sIn('Show rates', 'quote.showRates', 'checkbox')}${sIn('Show specifications', 'quote.showSpecs', 'checkbox')}${sIn('Show a summary page by room or category', 'quote.showSummary', 'checkbox')}</div></div>
  <div class="card"><h3>Words on the quote</h3><div class="grid">
   <label class="f"><span>Opening note</span><textarea data-s="quote.intro">${esc(ST.settings.quote.intro)}</textarea></label>
   <label class="f"><span>Terms and conditions (one per line)</span><textarea data-s="quote.terms" style="min-height:150px">${esc(ST.settings.quote.terms)}</textarea></label>
   <label class="f"><span>Exclusions (one per line)</span><textarea data-s="quote.exclusions">${esc(ST.settings.quote.exclusions)}</textarea></label>
   <label class="f"><span>Closing note</span><textarea data-s="quote.closing">${esc(ST.settings.quote.closing)}</textarea></label></div></div>
  <div class="card"><h3>Invoices</h3><div class="grid g2">${sIn('Invoice number prefix', 'invoice.prefix')}${sIn('Next number', 'invoice.next', 'number')}</div>
   <div style="margin-top:10px">${sIn('Note on invoices', 'invoice.note')}</div></div></div>`;
}
function panePay() {
  return `<p class="sub" style="margin-bottom:12px">Templates for how clients pay. Projects copy a template and can change it.</p><div class="grid g2">${ST.settings.payTpl.map((t, ti) => {
    const sum = t.stages.reduce((s, x) => s + num(x.p), 0);
    return `<div class="card"><div class="row"><input data-pt="${ti}" data-k="name" value="${esc(t.name)}" style="font-weight:600;flex:1"><button class="btn s g d" data-ptdel="${ti}">Delete</button></div>
    <table style="margin-top:8px"><thead><tr><th>Stage</th><th class="r">%</th><th></th></tr></thead><tbody>${t.stages.map((s, si) => `<tr><td><input data-pt="${ti}" data-si="${si}" data-k="n" value="${esc(s.n)}"></td><td><input type="number" step="any" style="width:80px;text-align:right" data-pt="${ti}" data-si="${si}" data-k="p" value="${esc(s.p)}"></td><td><button class="btn s g" data-ptsd="${ti}:${si}" aria-label="Remove stage">✕</button></td></tr>`).join('')}</tbody></table>
    <div class="row" style="margin-top:8px"><button class="btn s" data-ptadd="${ti}">+ Stage</button><span class="tag ${sum === 100 ? 'ok' : 'warn'}">Total ${sum}%</span></div></div>`;
  }).join('')}</div><button class="btn" id="ptNew" style="margin-top:12px">+ New schedule</button>`;
}
paneHooks.pay = el => {
  el.addEventListener('change', e => { const i = e.target.closest('[data-pt]'); if (!i) return; const t = ST.settings.payTpl[i.dataset.pt]; if (i.dataset.si != null) t.stages[i.dataset.si][i.dataset.k] = i.dataset.k === 'p' ? num(i.value) : i.value; else t.name = i.value; saveSettings(); if (i.dataset.k === 'p') viewStudio(); });
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const P = ST.settings.payTpl;
    if (b.dataset.ptadd) P[b.dataset.ptadd].stages.push({ n: 'New stage', p: 0 });
    else if (b.dataset.ptsd) { const [a, c] = b.dataset.ptsd.split(':'); P[a].stages.splice(c, 1); }
    else if (b.dataset.ptdel) P.splice(b.dataset.ptdel, 1);
    else if (b.id === 'ptNew') P.push({ id: uid(), name: 'New schedule', stages: [{ n: 'Advance', p: 50 }, { n: 'Completion', p: 50 }] });
    else return;
    saveSettings(); viewStudio();
  });
};
function panePipe() {
  const ta = (label, key, hint) => `<label class="f"><span>${label}</span><textarea data-list="${key}" style="min-height:170px">${esc(ST.settings[key].join('\n'))}</textarea><span class="hint">${hint}</span></label>`;
  return `<div class="grid g4">${ta('Lead stages', 'stages', 'One per line, in order')}${ta('Lead sources', 'sources', 'Where leads come from')}${ta('Project statuses', 'projStatus', 'One per line, in order')}${ta('Team', 'team', 'Names you assign tasks to')}</div>`;
}
paneHooks.pipe = el => el.addEventListener('change', e => { const t = e.target.closest('[data-list]'); if (!t) return; ST.settings[t.dataset.list] = t.value.split('\n').map(s => s.trim()).filter(Boolean); saveSettings(); toast('Saved'); });
function paneData() {
  const priced = Object.values(ST.lib.items).filter(isPriced).length;
  return `<div class="grid g2"><div class="card"><h3>Backup</h3><p class="hint">Download everything (settings, price list, leads and projects) as one file, and restore it here or on another account.</p>
   <div class="row" style="margin-top:10px"><button class="btn p" id="bkDown">Download backup</button><label class="btn" style="position:relative">Restore from backup<input type="file" accept=".json,application/json" id="bkUp" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label></div></div>
  <div class="card"><h3>Where your data lives</h3><p>${ST.backend === 'db' ? 'Saved to your Claude account, private to you, and available on any device you sign in from.' : 'Saved in this browser only, because account storage is not available in this view. Download a backup to keep it safe.'}</p>
   <p class="hint">${priced} items priced · ${ST.crm.leads.length} leads · ${ST.idx.length} projects</p></div>
  <div class="card"><h3>Sample prices</h3><p class="hint">Adds sample rates for about 130 common items. Items you have already priced are overwritten.</p><button class="btn" id="demoLoad" style="margin-top:8px">Load sample prices</button></div>
  <div class="card"><h3>Start over</h3><p class="hint">Deletes every setting, price, lead and project.</p><button class="btn d" id="wipe" style="margin-top:8px">Delete everything</button></div></div>`;
}
paneHooks.data = el => {
  $('#bkDown', el).onclick = async () => {
    const all = { app: 'quote-studio', v: 1, at: new Date().toISOString(), settings: ST.settings, lib: ST.lib, crm: ST.crm, idx: ST.idx, projects: [] };
    for (const s of ST.idx) { const p = await loadProject(s.id); if (p) all.projects.push(p); }
    if (await download(`quote-studio-backup-${today()}.json`, JSON.stringify(all), 'application/json')) toast('Backup ready');
  };
  $('#bkUp', el).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const b = JSON.parse(await f.text()); if (b.app !== 'quote-studio') throw 0;
      if (!await confirmBox(`Restore ${b.projects.length} projects and ${b.crm.leads.length} leads? This replaces what is here now.`, 'Restore')) return;
      ST.settings = deepMerge(DEFAULTS(), b.settings); ST.lib = b.lib; ST.crm = b.crm; ST.idx = []; ST.P = {};
      saveSettings(); saveLib(); saveCrm();
      for (const p of b.projects) { migrateProject(p); ST.P[p.id] = p; saveProject(p); }
      buildSearch(); toast('Backup restored'); viewStudio();
    } catch { toast('That file is not a Kanvas backup'); }
  };
  $('#demoLoad', el).onclick = async () => { if (!await confirmBox('Load sample prices?', 'Load')) return; seedDemo(); saveLib(); buildSearch(); toast('Sample prices loaded'); viewStudio(); };
  $('#wipe', el).onclick = async () => {
    if (!await confirmBox('Delete every setting, price, lead and project? This cannot be undone.', 'Delete everything', true)) return;
    for (const s of ST.idx) Store.del('p_' + s.id);
    ST.settings = DEFAULTS(); ST.lib = { items: {}, cats: [] }; ST.crm = { leads: [] }; ST.idx = []; ST.P = {};
    saveSettings(); saveLib(); saveCrm(); saveIdx(); buildSearch(); location.hash = '#today'; await onboarding(); route();
  };
};
