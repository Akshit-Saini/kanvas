/* views 4: rooms, commercials, versions, proposal, tasks, payments, notes */
function ledgerRest(t) {
  const ln = (a, b, cls = '') => `<div class="ln ${cls}"><span>${a}</span><span>${b}</span></div>`;
  return t.charges.map(c => ln(esc(c.name), money(c.amt))).join('') +
    (t.fee.mode === 'in_rates' ? ln(esc(t.fee.label), 'in rates') : t.fee.amt ? ln(esc(t.fee.label), money(t.fee.amt)) : '') +
    (t.tax.on ? t.taxLines.map(x => ln(esc(x.label) + (t.tax.inclusive ? ' (incl.)' : ''), money(x.tax))).join('') : ln('Tax', 'off')) +
    (t.roundOff ? ln('Round off', money(t.roundOff, 2)) : '') + ln('Total', money(t.grand), 'tot');
}
function payBase(p) { const av = p.versions.find(v => v.n === p.approvedV); return av ? av.t.grand : projectTotals(p).grand; }
function paidFor(p, sid) { return p.pay.rec.filter(r => r.sid === sid).reduce((s, r) => s + num(r.amt), 0); }

/* rooms */
function tabRooms(p, el) {
  const types = D.rooms.map(r => r[0]);
  el.innerHTML = `<div class="row" style="margin-bottom:12px"><span class="hint" style="flex:1">Sizes in feet</span><button class="btn p" id="nrAdd">+ Add room</button></div>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))">${p.rooms.map(r => { const m = measure(p, r); return `<div class="card"><div class="row"><input data-r="${r.id}" data-k="name" value="${esc(r.name)}" style="font-weight:600;flex:1;min-width:140px" aria-label="Room name"><select data-r="${r.id}" data-k="type" style="width:auto" aria-label="Room type">${[...new Set([...types, r.type])].map(t => `<option ${t === r.type ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>${r.est ? '<span class="tag warn">typical size</span>' : '<span class="tag ok">measured</span>'}</div>
    <div class="grid g4" style="margin-top:10px;grid-template-columns:repeat(auto-fit,minmax(90px,1fr))">${[['L', 'Length'], ['W', 'Width'], ['H', 'Slab height'], ['fc', 'False ceiling ht'], ['run', 'Counter run'], ['void', 'Voids sq ft']].map(([k, n]) => `<label class="f"><span>${n}</span><input type="number" step="any" data-r="${r.id}" data-k="${k}" value="${esc(r[k] ?? '')}" placeholder="${k === 'fc' ? qfmt(num(r.H) - M().fcDrop) : k === 'run' ? qfmt(run(r)) : ''}"></label>`).join('')}</div>
    <table style="margin-top:10px"><thead><tr><th>Opening</th><th class="r">W ft</th><th class="r">H ft</th><th class="r">Count</th><th>Outer wall</th><th></th></tr></thead><tbody>${r.op.map((o, i) => `<tr><td><select data-r="${r.id}" data-o="${i}" data-k="k">${['door', 'window', 'opening'].map(k => `<option ${k === o.k ? 'selected' : ''}>${k}</option>`).join('')}</select></td>${['w', 'h', 'n'].map(k => `<td><input type="number" step="any" style="width:70px;text-align:right" data-r="${r.id}" data-o="${i}" data-k="${k}" value="${esc(o[k])}"></td>`).join('')}<td><input type="checkbox" data-r="${r.id}" data-o="${i}" data-k="ext" ${o.ext ? 'checked' : ''} aria-label="In an outer wall"></td><td><button class="btn s g" data-opdel="${r.id}:${i}" aria-label="Remove opening">✕</button></td></tr>`).join('')}</tbody></table>
    <div class="row" style="margin-top:6px"><button class="btn s" data-opadd="${r.id}">+ Opening</button><span class="hint">Floor ${qfmt(m.FA)} · Walls net ${qfmt(m.WAN)} · Ceiling ${qfmt(m.CA)} sq ft · Skirting ${qfmt(m.SKR)} rft · Paint to ${qfmt(m.PH)} ft</span></div>
    <div class="row" style="margin-top:8px"><button class="btn s g" data-rdup="${r.id}">Duplicate</button>${TPL[r.type] ? `<button class="btn s g" data-rtpl="${r.id}">Suggestions</button>` : ''}<button class="btn s g d" data-rdel="${r.id}">Delete room</button></div></div>`; }).join('') || '<div class="empty">No rooms yet. Add one above.</div>'}</div>`;
  const re = () => keepFocus(() => { tabRooms(p, el); refreshHead(p); });
  el.onchange = e => {
    const i = e.target; const r = p.rooms.find(x => x.id === i.dataset.r); if (!r) return; const k = i.dataset.k;
    if (i.dataset.o != null) { const o = r.op[i.dataset.o]; o[k] = k === 'ext' ? i.checked : k === 'k' ? i.value : num(i.value); }
    else if (['name', 'type'].includes(k)) r[k] = i.value;
    else { r[k] = i.value === '' ? '' : num(i.value); if (['L', 'W', 'H'].includes(k)) r.est = false; }
    saveProject(p); re();
  };
  el.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'nrAdd') { if (!await newRoomDialog(p)) return; }
    else if (b.dataset.opadd) p.rooms.find(x => x.id === b.dataset.opadd).op.push({ k: 'window', w: 4, h: 4, n: 1, ext: true });
    else if (b.dataset.opdel) { const [rid, i] = b.dataset.opdel.split(':'); p.rooms.find(x => x.id === rid).op.splice(+i, 1); }
    else if (b.dataset.rdup) { const r = p.rooms.find(x => x.id === b.dataset.rdup); const c = { ...clone(r), id: uid(), name: r.name + ' copy' }; p.rooms.push(c); const gm = {}; wgOf(p, r.id).forEach(g => { const n = { ...g, id: uid(), room: c.id }; gm[g.id] = n.id; p.wg.push(n); }); p.lines.filter(l => l.room === r.id).forEach(l => p.lines.push({ ...clone(l), id: uid(), room: c.id, wg: gm[l.wg] || '' })); }
    else if (b.dataset.rtpl) { if (!await suggestDialog(p, p.rooms.find(x => x.id === b.dataset.rtpl))) return; }
    else if (b.dataset.rdel) { const r = p.rooms.find(x => x.id === b.dataset.rdel); const n = p.lines.filter(l => l.room === r.id).length; if (!await confirmBox(`Delete ${r.name} and its ${n} quote lines?`, 'Delete', true)) return; p.rooms = p.rooms.filter(x => x !== r); p.lines = p.lines.filter(l => l.room !== r.id); p.wg = p.wg.filter(g => g.room !== r.id); }
    else return;
    saveProject(p); re();
  };
}

/* client, site and commercials for this project */
function tabSetup(p, el) {
  const S = ST.settings; const T = S.tax, F = S.fee; const e = eff(p); const t = projectTotals(p);
  const ov = (o, k) => o?.[k] ?? '';
  const feeModes = [['percent', '% of project value'], ['per_sqft', 'Per sq ft'], ['fixed', 'Fixed amount'], ['per_room', 'Per room'], ['in_rates', 'Built into rates'], ['none', 'No fee']];
  el.innerHTML = `<div class="grid g2"><div class="card"><h3>Client and site</h3><div class="grid g2">
   ${[['client.name', 'Client name'], ['client.phone', 'Phone'], ['client.email', 'Email'], ['client.gstin', 'Client GSTIN (if any)'], ['client.address', 'Billing address'], ['site.address', 'Site address'], ['site.city', 'City']].map(([k, n]) => `<label class="f"><span>${n}</span><input data-p="${k}" value="${esc(getPath(p, k) ?? '')}"></label>`).join('')}
   <label class="f"><span>Site state</span><select data-p="site.state">${STATES.map(s => `<option ${s === (p.site.state || S.studio.state) ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
   <label class="f"><span>Project name</span><input data-p="name" value="${esc(p.name)}"></label>
   <label class="f"><span>Carpet area sq ft</span><input type="number" step="any" data-p="carpet" data-n value="${esc(p.carpet)}" placeholder="${qfmt(p.rooms.reduce((s, r) => s + fa(r), 0))} from rooms"></label>
   <label class="f"><span>Package rate per sq ft</span><input type="number" step="any" data-p="pkgRate" data-n value="${esc(p.pkgRate ?? '')}" placeholder="${esc(S.pkg.rates[p.grade])} (${esc(S.pkg.names[p.grade])})"></label></div></div>
  <div class="card"><h3>Tax on this project</h3><div class="grid g2" style="margin-top:8px">
   <label class="f"><span>Tax</span><select data-ov="taxOv.on"><option value="">Studio setting (${T.on ? 'on' : 'off'})</option><option value="true" ${p.taxOv.on === true ? 'selected' : ''}>Charge tax</option><option value="false" ${p.taxOv.on === false ? 'selected' : ''}>No tax on this project</option></select></label>
   <label class="f"><span>Rate on work %</span><input type="number" step="any" data-ov="taxOv.rate" data-n value="${esc(ov(p.taxOv, 'rate'))}" placeholder="${esc(T.rate)} (studio)"></label>
   <label class="f"><span>Rate on fee %</span><input type="number" step="any" data-ov="taxOv.feeRate" data-n value="${esc(ov(p.taxOv, 'feeRate'))}" placeholder="${esc(T.feeRate)} (studio)"></label>
   <label class="f"><span>Split</span><select data-ov="taxOv.split"><option value="">Studio setting</option>${[['auto', 'Auto by state'], ['intra', 'CGST + SGST'], ['inter', 'IGST'], ['single', 'One line']].map(([a, b]) => `<option value="${a}" ${p.taxOv.split === a ? 'selected' : ''}>${b}</option>`).join('')}</select></label>
   <label class="f"><span>Rates entered</span><select data-ov="taxOv.inclusive"><option value="">Studio setting (${T.inclusive ? 'incl.' : 'before'} tax)</option><option value="false" ${p.taxOv.inclusive === false ? 'selected' : ''}>Before tax</option><option value="true" ${p.taxOv.inclusive === true ? 'selected' : ''}>Including tax</option></select></label>
   <label class="f"><span>How worked out</span><select data-ov="taxOv.mode"><option value="">Studio setting</option><option value="single" ${p.taxOv.mode === 'single' ? 'selected' : ''}>One rate on work</option><option value="line" ${p.taxOv.mode === 'line' ? 'selected' : ''}>By category and line</option></select></label></div>
   <p class="hint" style="margin-top:8px">Now: ${e.tax.on ? `${esc(e.tax.name)} ${t.intra ? 'CGST + SGST' : 'IGST'}${e.tax.split === 'single' ? ' (one line)' : ''}, ${money(t.taxTotal)}` : 'no tax'}.</p></div>
  <div class="card"><h3>Design fee on this project</h3><div class="grid g2">
   <label class="f"><span>How</span><select data-ov="feeOv.mode"><option value="">Studio setting (${esc(feeModes.find(f => f[0] === F.mode)?.[1])})</option>${feeModes.map(([a, b]) => `<option value="${a}" ${p.feeOv.mode === a ? 'selected' : ''}>${b}</option>`).join('')}</select></label>
   <label class="f"><span>Value</span><input type="number" step="any" data-ov="feeOv.value" data-n value="${esc(ov(p.feeOv, 'value'))}" placeholder="${esc(F.value)} (studio)"></label>
   <label class="f"><span>Minimum</span><input type="number" step="any" data-ov="feeOv.min" data-n value="${esc(ov(p.feeOv, 'min'))}" placeholder="${esc(F.min)} (studio)"></label>
   <label class="f"><span>Label</span><input data-ov="feeOv.label" value="${esc(ov(p.feeOv, 'label'))}" placeholder="${esc(F.label)}"></label></div>
   <p class="hint" style="margin-top:8px">Now: ${e.fee.mode === 'in_rates' ? `built into rates (+${e.fee.value}%)` : e.fee.mode === 'none' ? 'no fee' : money(t.fee.amt)}.</p></div>
  <div class="card"><h3>Other charges on this project</h3><table><thead><tr><th>On</th><th>Charge</th><th class="r">Value</th><th></th></tr></thead><tbody>
   ${e.charges.map(c => `<tr><td><input type="checkbox" data-cho="${c.id}" data-k="on" ${c.on ? 'checked' : ''} aria-label="On"></td><td>${c.own ? `<input data-cho="${c.id}" data-k="name" value="${esc(c.name)}">` : esc(c.name)}<div class="hint">${{ percent: '% of work', fixed: 'fixed', per_sqft: 'per sq ft' }[c.mode]}</div></td><td class="r"><input type="number" step="any" style="width:110px;text-align:right" data-cho="${c.id}" data-k="value" value="${esc(c.value)}"></td><td>${c.own ? `<button class="btn s g d" data-chx="${c.id}">✕</button>` : ''}</td></tr>`).join('')}
   </tbody></table><button class="btn s" id="pch" style="margin-top:8px">+ Charge for this project only</button></div></div>`;
  el.onchange = ev => {
    const i = ev.target;
    if (i.dataset.p) { let v = i.value; if (i.dataset.n !== undefined) v = v === '' ? '' : num(v); setPath(p, i.dataset.p, v); if (i.dataset.p === 'pkgRate' && v === '') delete p.pkgRate; }
    else if (i.dataset.ov) { const [o, k] = i.dataset.ov.split('.'); if (i.dataset.ov === 'feeOv.mode') { delete p.feeOv.value; delete p.feeOv.min; } let v = i.value; if (v === '') delete p[o][k]; else { if (v === 'true') v = true; else if (v === 'false') v = false; else if (i.dataset.n !== undefined) v = num(v); p[o][k] = v; } }
    else if (i.dataset.cho) { const id = i.dataset.cho; const own = (p.extraCh || []).find(c => c.id === id); const v = i.type === 'checkbox' ? i.checked : i.dataset.k === 'value' ? num(i.value) : i.value; if (own) own[i.dataset.k] = v; else { p.chOv[id] ||= {}; p.chOv[id][i.dataset.k] = v; } }
    else return;
    saveProject(p); keepFocus(() => { tabSetup(p, el); refreshHead(p); });
  };
  el.onclick = ev => {
    if (ev.target.id === 'pch') { (p.extraCh ||= []).push({ id: uid(), name: 'Extra charge', mode: 'fixed', value: 0, on: true, taxable: true }); }
    else if (ev.target.dataset.chx) p.extraCh = p.extraCh.filter(c => c.id !== ev.target.dataset.chx);
    else return;
    saveProject(p); tabSetup(p, el); refreshHead(p);
  };
}

/* versions */
function tabVersions(p, el) {
  const cur = projectTotals(p);
  el.innerHTML = p.versions.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Version</th><th>Quote no.</th><th>Saved</th><th class="r">Total</th><th>Status</th><th></th></tr></thead><tbody>
   ${p.versions.slice().reverse().map(v => `<tr><td><b>v${v.n}</b> <span class="hint">${esc(v.label)}</span></td><td>${esc(v.no)}</td><td>${fmtDate(v.at.slice(0, 10))}</td><td class="r">${money(v.t.grand)}</td>
   <td>${v.approved ? `<span class="tag ok">Approved ${fmtDate(v.approved.at)} by ${esc(v.approved.by)}</span>` : v.sent ? `<span class="tag acc">Sent ${fmtDate(v.sent)}</span>` : '<span class="tag">Draft</span>'}</td>
   <td class="row" style="gap:4px"><button class="btn s" data-vdoc="${v.n}">Proposal</button><button class="btn s" data-vcmp="${v.n}">Compare</button>${!v.sent ? `<button class="btn s" data-vsent="${v.n}">Mark sent</button>` : ''}${!v.approved ? `<button class="btn s" data-vapp="${v.n}">Record approval</button>` : ''}<button class="btn s g" data-vres="${v.n}">Restore</button></td></tr>`).join('')}
   </tbody></table></div><p class="hint">Current draft ${money(cur.grand)}</p>` : '<div class="empty">No versions yet</div>';
  el.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; const v = p.versions.find(x => x.n === +(b.dataset.vdoc || b.dataset.vcmp || b.dataset.vsent || b.dataset.vapp || b.dataset.vres));
    if (b.dataset.vdoc) { UI.docV = v.n; location.hash = `#p-${p.id}-doc`; }
    if (b.dataset.vcmp) compareDialog(p, v);
    if (b.dataset.vsent) { v.sent = today(); p.follow.push({ id: uid(), due: addDays(today(), 3), t: `Follow up on quote v${v.n}`, done: false }); saveProject(p); toast('Marked sent. A follow-up is set for 3 days from now.'); tabVersions(p, el); }
    if (b.dataset.vapp) { await recordApproval(p, v); tabVersions(p, el); }
    if (b.dataset.vres) { if (!await confirmBox(`Replace the current draft with version ${v.n}?`, 'Restore')) return; p.lines = v.lines.map(l => { const c = { ...l }; delete c._q; delete c._a; delete c._rn; return c; }); p.rooms = clone(v.rooms); p.wg = clone(v.wg || []); p.grade = v.grade; p.mode = v.mode; saveProject(p); toast('Draft restored from v' + v.n); location.hash = `#p-${p.id}-quote`; }
  };
}
async function recordApproval(p, v) {
  const r = await dialog(`<form><h2>Record approval of v${v.n}</h2><div class="grid g3">${fld('Approved by', 'by', p.client.name || '', 'required')}${fld('Date', 'at', today(), 'type="date"')}${sel('How', 'how', 'Signed copy', ['Signed copy', 'WhatsApp', 'Email', 'In person'])}</div><div class="acts"><button type="button" class="btn" data-close="x">Cancel</button><button class="btn p">Record approval</button></div></form>`);
  if (!r) return;
  v.approved = { by: r.by, at: r.at, how: r.how }; if (!v.sent) v.sent = r.at; p.approvedV = v.n;
  if (ST.settings.projStatus.includes('Approved')) p.status = 'Approved';
  const lead = ST.crm.leads.find(l => l.pid === p.id); if (lead && ST.settings.stages.includes('Won')) { lead.stage = 'Won'; lead.log.push({ at: today(), t: `Approved v${v.n} for ${money(v.t.grand)}` }); saveCrm(); }
  saveProject(p); toast(`v${v.n} approved. Next: create the site tasks and send the first invoice.`);
}
function compareDialog(p, v) {
  const opts = [['cur', 'Current draft'], ...p.versions.filter(x => x.n !== v.n).map(x => ['v' + x.n, 'Version ' + x.n])];
  const prev = p.versions.find(x => x.n === v.n - 1);
  const render = other => {
    const B = other === 'cur' ? { lines: snapshotLines(p), t: projectTotals(p), name: 'Current draft' } : (() => { const o = p.versions.find(x => 'v' + x.n === other); return { lines: o.lines, t: o.t, name: 'Version ' + o.n }; })();
    const [a, b] = other !== 'cur' && +other.slice(1) < v.n ? [B, { lines: v.lines, t: v.t, name: 'Version ' + v.n }] : [{ lines: v.lines, t: v.t, name: 'Version ' + v.n }, B];
    const d = diffLines(a.lines, b.lines);
    return `<p><b>${esc(a.name)}</b> ${money(a.t.grand)} → <b>${esc(b.name)}</b> ${money(b.t.grand)} <span class="tag ${b.t.grand >= a.t.grand ? 'warn' : 'ok'}">${b.t.grand >= a.t.grand ? '+' : '−'}${money(Math.abs(b.t.grand - a.t.grand))}</span></p>
     ${d.length ? `<div class="scroll" style="max-height:50vh"><table><thead><tr><th>Change</th><th>Line</th><th>Room</th><th>Detail</th><th class="r">Work value</th></tr></thead><tbody>${d.map(x => `<tr class="diff-${x.k}"><td>${{ add: 'Added', del: 'Removed', chg: 'Changed' }[x.k]}</td><td>${esc(x.l.name)}</td><td>${esc(x.l._rn || '')}</td><td>${x.k === 'chg' ? esc(x.ch.join(', ')) : esc(x.l.spec)}</td><td class="r">${x.k === 'add' ? '+' + money(x.l._a || 0) : (x.d >= 0 ? '+' : '−') + money(Math.abs(x.d || 0))}</td></tr>`).join('')}</tbody></table></div>` : '<p class="hint">No line changes. Totals can still differ if tax, fee or charges changed.</p>'}`;
  };
  dialog(`<h2>Compare version ${v.n}</h2><label class="f" style="max-width:260px"><span>With</span><select id="cmpw">${opts.map(([a, b]) => `<option value="${a}" ${(prev ? 'v' + prev.n : 'cur') === a ? 'selected' : ''}>${b}</option>`).join('')}</select></label><div id="cmpo" style="margin-top:12px">${render(prev ? 'v' + prev.n : 'cur')}</div><div class="acts"><button class="btn" data-close="x">Close</button></div>`, { wide: true, onOpen: w => { $('#cmpw', w).onchange = e => { $('#cmpo', w).innerHTML = render(e.target.value); }; } });
}

/* proposal */
function inWords(n) {
  n = Math.round(n); if (!n) return 'Zero';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = x => x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : '');
  const three = x => (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '');
  const parts = []; const cr = Math.floor(n / 1e7); n %= 1e7; const lk = Math.floor(n / 1e5); n %= 1e5; const th = Math.floor(n / 1e3); n %= 1e3;
  if (cr) parts.push((cr > 999 ? inWords(cr) : three(cr)) + ' Crore'); if (lk) parts.push(two(lk) + ' Lakh'); if (th) parts.push(two(th) + ' Thousand'); if (n) parts.push(three(n));
  return parts.join(' ');
}
const DOC_CSS = `body{margin:0;background:#f3f3f1;font:14px/1.55 'Hanken Grotesk',Arial,sans-serif;color:#1b1d1c}.docv{background:#fff;max-width:900px;margin:24px auto;padding:48px 56px}h1,h2{font-family:'Hanken Grotesk',Arial,sans-serif;font-weight:700;margin:0 0 6px}table{border-collapse:collapse;width:100%}th{text-align:left;font-size:12px;color:#666;padding:7px 6px;border-bottom:1px solid #ddd}td{padding:7px 6px;border-bottom:1px solid #eee;vertical-align:top}.r{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.hd{display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;border-bottom:3px solid var(--dacc);padding-bottom:18px;margin-bottom:22px}.lg{max-height:56px;max-width:180px}.sec{margin-top:22px;font-family:'Hanken Grotesk',Arial,sans-serif;font-weight:700;font-size:19px;border-bottom:1px solid #ccc;padding-bottom:4px;display:flex;justify-content:space-between}.sum{margin-left:auto;max-width:380px;margin-top:18px}.sum div{display:flex;justify-content:space-between;padding:4px 0}.gt{border-top:2px solid #1b1a19;font-weight:700;font-size:17px;padding-top:8px!important;margin-top:4px}.mut{color:#6b6b6b;font-size:12.5px}.subh td{background:#f6f6f4;padding-top:9px}@media print{body{background:#fff}.docv{margin:0;padding:0;max-width:none}.pb{page-break-before:always}}`;
function docBody(p, v, o) {
  const S = ST.settings, st = S.studio, Q = S.quote;
  const lines = (v ? v.lines : snapshotLines(p)).filter(l => l.on);
  const t = v ? v.t : projectTotals(p); const rooms = v ? v.rooms : p.rooms;
  const date = v ? v.at.slice(0, 10) : today(); const no = v ? v.no : 'Draft';
  const gb = o.gb || Q.groupBy; const showRates = o.rates ?? Q.showRates; const showQty = o.qty ?? Q.showQty;
  const pkg = (v ? v.mode : p.mode) === 'sqft';
  const wgs = (v ? v.wg : p.wg) || [];
  const groups = []; if (gb === 'room') { for (const r of [{ id: '', name: 'Whole home' }, ...rooms]) {
    const all = lines.filter(l => (l.room || '') === r.id); if (!all.length) continue;
    const gs = wgs.filter(g => (g.room || '') === r.id); const loose = all.filter(l => !gs.some(g => g.id === l.wg));
    const parts = []; // sub-headings: whole home by category, rooms by their own groups
    if (!r.id) { const m = {}; loose.forEach(l => (m[l.sec] ||= []).push(l)); const ks = Object.keys(m).sort((a, b) => catOf(a).s.localeCompare(catOf(b).s, undefined, { numeric: true })); ks.forEach(k => parts.push({ name: ks.length > 1 || gs.length ? catOf(k).n : '', ls: m[k] })); }
    else if (loose.length) parts.push({ name: '', ls: loose });
    gs.forEach(g => { const ls = all.filter(l => l.wg === g.id); if (ls.length) parts.push({ name: g.name, ls }); });
    groups.push({ name: r.name, ls: parts.flatMap(x => x.ls), parts });
  } }
  else { const m = {}; lines.forEach(l => (m[l.sec] ||= []).push(l)); Object.keys(m).forEach(k => groups.push({ name: catOf(k).n, ls: m[k] })); }
  const T = t.tax; const showHsn = T.on && S.tax.showHsn;
  const amtOf = l => l._a || 0;
  let i = 0;
  const sched = p.pay.stages.map(s => `<tr><td>${esc(s.n)}</td><td class="r">${qfmt(s.p)}%</td><td class="r">${money(t.grand * num(s.p) / 100)}</td></tr>`).join('');
  const bank = st.bank || {};
  return `<div class="hd"><div>${st.logo ? `<img class="lg" src="${esc(st.logo)}" alt="">` : `<h2 style="font-size:26px">${esc(st.name || 'Your studio')}</h2>`}<div class="mut">${esc(st.tagline)}</div><div class="mut">${esc([st.address, st.city].filter(Boolean).join(', '))}</div><div class="mut">${esc([st.phone, st.email, st.website].filter(Boolean).join(' · '))}</div>${T.on && st.gstin ? `<div class="mut">${esc(S.tax.regLabel)}: ${esc(st.gstin)}</div>` : ''}</div>
   <div style="text-align:right"><h1 style="font-size:30px">Quotation</h1><div class="mut">No. ${esc(no)}${v ? ` · v${v.n}` : ''}</div><div class="mut">Date ${fmtDate(date)}</div><div class="mut">Valid until ${fmtDate(addDays(date, num(Q.validity)))}</div></div></div>
  <div style="display:flex;gap:30px;flex-wrap:wrap;justify-content:space-between"><div><div class="mut">Prepared for</div><b style="font-size:16px">${esc(p.client.name || '')}</b><div class="mut">${esc(p.client.address || '')}</div><div class="mut">${esc([p.client.phone, p.client.email].filter(Boolean).join(' · '))}</div></div>
   <div><div class="mut">Project</div><b>${esc(p.name)}</b><div class="mut">${esc([p.site.address, p.site.city, p.site.state].filter(Boolean).join(', '))}</div><div class="mut">${qfmt(t.carpet)} sq ft carpet · ${esc(S.pkg.names[v ? v.grade : p.grade])} specification</div></div></div>
  ${Q.intro ? `<p style="margin-top:22px">${esc(Q.intro)}</p>` : ''}
  ${(Q.showSummary && !pkg) ? `<div class="sec"><span>Summary</span></div><table><tbody>${groups.filter(g => g.ls.some(l => amtOf(l))).map(g => `<tr><td>${esc(g.name)}</td><td class="r">${money(g.ls.reduce((s, l) => s + amtOf(l), 0))}</td></tr>`).join('')}</tbody></table>` : ''}
  ${groups.map(g => `<div class="sec"><span>${esc(g.name)}</span>${pkg ? '' : `<span>${money(g.ls.reduce((s, l) => s + amtOf(l), 0))}</span>`}</div><table><thead><tr><th style="width:30px">#</th><th>Item and specification</th>${showHsn ? '<th>HSN/SAC</th>' : ''}${showQty ? '<th class="r">Qty</th>' : ''}${showRates && !pkg ? '<th class="r">Rate</th>' : ''}${pkg ? '' : '<th class="r">Amount</th>'}</tr></thead><tbody>
   ${(g.parts || [{ name: '', ls: g.ls }]).map(pt => (pt.name ? `<tr class="subh"><td></td><td colspan="${1 + (showHsn ? 1 : 0) + (showQty ? 1 : 0) + (showRates && !pkg ? 1 : 0)}"><b>${esc(pt.name)}</b></td>${pkg ? '' : `<td class="r"><b>${money(pt.ls.reduce((s, l) => s + amtOf(l), 0))}</b></td>`}</tr>` : '') + pt.ls.map(l => `<tr><td class="mut">${++i}</td><td><b style="font-weight:600">${esc(l.name)}</b>${(o.specs ?? Q.showSpecs) && l.spec ? `<div class="mut">${esc(l.spec)}</div>` : ''}${l.note ? `<div class="mut">${esc(l.note)}</div>` : ''}${gb === 'section' && l._rn ? `<div class="mut">${esc(l._rn + (l._wn ? ' › ' + l._wn : ''))}</div>` : ''}</td>${showHsn ? `<td class="mut">${esc(getItem(l.code)?.hsn || '')}</td>` : ''}${showQty ? `<td class="r">${qfmt(l._q)} ${esc(l.unit)}</td>` : ''}${showRates && !pkg ? `<td class="r">${l.rate != null ? money(num(l.rate) * (t.fee.mode === 'in_rates' ? 1 + num(t.fee.value) / 100 : 1)) : ''}</td>` : ''}${pkg ? '' : `<td class="r">${l.rate == null ? '<span class="mut">To be confirmed</span>' : money(amtOf(l))}</td>`}</tr>`).join('')).join('')}</tbody></table>`).join('')}
  <div class="sum">${pkg ? `<div><span>${esc(S.pkg.names[v ? v.grade : p.grade])} package, ${qfmt(t.carpet)} sq ft × ${money(t.pkgRate)}</span><span>${money(t.sub)}</span></div>` : `<div><span>Total work</span><span>${money(t.sub)}</span></div>`}
   ${t.disc ? `<div><span>Discount</span><span>−${money(t.disc)}</span></div>` : ''}${t.charges.map(c => `<div><span>${esc(c.name)}</span><span>${money(c.amt)}</span></div>`).join('')}
   ${t.fee.amt && t.fee.mode !== 'in_rates' ? `<div><span>${esc(t.fee.label)}</span><span>${money(t.fee.amt)}</span></div>` : ''}
   ${T.on ? (S.tax.showBreakup ? t.taxLines.map(x => `<div><span>${esc(x.label)}${T.inclusive ? ' (included)' : ''}</span><span>${money(x.tax)}</span></div>`).join('') : `<div><span>${esc(T.name)}${T.inclusive ? ' (included)' : ''}</span><span>${money(t.taxTotal)}</span></div>`) : ''}
   ${t.roundOff ? `<div><span>Round off</span><span>${money(t.roundOff, 2)}</span></div>` : ''}<div class="gt"><span>Grand total</span><span>${money(t.grand)}</span></div><div class="mut" style="justify-content:flex-end">${S.money.cur === '₹' ? 'Rupees ' + inWords(t.grand) + ' only' : ''}</div></div>
  ${sched ? `<div class="sec"><span>Payment schedule</span></div><table><tbody>${sched}</tbody></table>` : ''}
  ${Q.terms ? `<div class="sec"><span>Terms</span></div><ol style="padding-left:18px">${Q.terms.split('\n').filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
  ${Q.exclusions ? `<div class="sec"><span>Not included</span></div><ul style="padding-left:18px">${Q.exclusions.split('\n').filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
  ${bank.acc ? `<div class="sec"><span>Bank details</span></div><div class="mut">${esc(bank.name)} · A/c ${esc(bank.acc)} · IFSC ${esc(bank.ifsc)} ${esc(bank.branch)}${bank.upi ? ' · UPI ' + esc(bank.upi) : ''}</div>` : ''}
  ${Q.closing ? `<p style="margin-top:22px">${esc(Q.closing)}</p>` : ''}
  <div style="display:flex;justify-content:space-between;gap:30px;margin-top:50px;flex-wrap:wrap"><div><div style="border-top:1px solid #999;width:220px;padding-top:6px">For ${esc(st.name)}</div><div class="mut">${esc(st.signName)}</div></div><div><div style="border-top:1px solid #999;width:220px;padding-top:6px">Accepted by client</div><div class="mut">${v?.approved ? esc(v.approved.by) + ', ' + fmtDate(v.approved.at) : 'Name, date and signature'}</div></div></div>`;
}
function fullDoc(title, body) {
  const acc = ST.settings.studio.accent || '#17171A';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;600;700&display=swap" rel="stylesheet"><style>:root{--dacc:${esc(acc)}}${DOC_CSS}</style></head><body><div class="docv">${body}</div><script>setTimeout(function(){try{window.print()}catch(e){}},600)<\/script></body></html>`;
}
function tabDoc(p, el) {
  const Q = ST.settings.quote; UI.doc ||= {};
  const vn = UI.docV ?? (p.versions.length ? p.versions[p.versions.length - 1].n : 0); const v = p.versions.find(x => x.n === vn) || null;
  const o = UI.doc;
  el.innerHTML = `<div class="row" style="margin-bottom:14px"><select id="dver" style="width:auto"><option value="0">Current draft</option>${p.versions.map(x => `<option value="${x.n}" ${v && x.n === v.n ? 'selected' : ''}>Version ${x.n} · ${esc(x.no)}${x.approved ? ' · approved' : ''}</option>`).join('')}</select>
   <div class="chips">${[['room', 'By room'], ['section', 'By category']].map(([k, n]) => `<button class="chip ${(o.gb || Q.groupBy) === k ? 'on' : ''}" data-dgb="${k}">${n}</button>`).join('')}</div>
   <label class="c"><input type="checkbox" id="drates" ${(o.rates ?? Q.showRates) ? 'checked' : ''}> Rates</label><label class="c"><input type="checkbox" id="dqty" ${(o.qty ?? Q.showQty) ? 'checked' : ''}> Quantities</label><label class="c"><input type="checkbox" id="dspecs" ${(o.specs ?? Q.showSpecs) ? 'checked' : ''}> Specs</label><span class="sp" style="flex:1"></span>
   <button class="btn" id="dcopy">Copy WhatsApp message</button><button class="btn p" id="ddl">Download to print or save as PDF</button></div>
   ${!v ? "" : v.approved ? `<div class="note ok" style="margin-bottom:12px">Approved by ${esc(v.approved.by)} on ${fmtDate(v.approved.at)} (${esc(v.approved.how)}).</div>` : `<div class="row" style="margin-bottom:12px">${!v.sent ? '<button class="btn s" id="dsent">Mark as sent</button>' : `<span class="tag acc">Sent ${fmtDate(v.sent)}</span>`}<button class="btn s" id="dapp">Record client approval</button></div>`}
  <div class="docv" style="--dacc:${esc(ST.settings.studio.accent)}">${docBody(p, v, o)}</div>`;
  const re = () => tabDoc(p, el);
  $('#dver').onchange = e => { UI.docV = +e.target.value; re(); };
  el.querySelectorAll('[data-dgb]').forEach(b => b.onclick = () => { o.gb = b.dataset.dgb; re(); });
  $('#drates').onchange = e => { o.rates = e.target.checked; re(); }; $('#dqty').onchange = e => { o.qty = e.target.checked; re(); }; $('#dspecs').onchange = e => { o.specs = e.target.checked; re(); };
  $('#ddl').onclick = async () => { const name = `${(v ? v.no : 'Draft')}-${p.name}`.replace(/[^\w\- ]+/g, '').trim(); if (await download(name + '.html', fullDoc(name, docBody(p, v, o)))) toast('Saved. Open the file and it offers to print or save as PDF.'); };
  $('#dcopy').onclick = () => { const t = v ? v.t : projectTotals(p); copyText(`Hello ${p.client.name || ''},\n\nPlease find the quotation for ${p.name}${v ? ' (' + v.no + ')' : ''}.\n\nTotal: ${money(t.grand)}${t.tax.on ? (t.tax.inclusive ? ' including ' : ' including ') + t.tax.name : ''}\nCarpet area: ${qfmt(t.carpet)} sq ft\nValid until: ${fmtDate(addDays(v ? v.at.slice(0, 10) : today(), num(Q.validity)))}\n\nI have attached the detailed PDF. Happy to walk you through it.\n\n${ST.settings.studio.signName || ST.settings.studio.name}`); };
  const ds = $('#dsent'); if (ds) ds.onclick = () => { v.sent = today(); p.follow.push({ id: uid(), due: addDays(today(), 3), t: `Follow up on quote v${v.n}`, done: false }); saveProject(p); toast('Marked sent. Follow-up set for 3 days from now.'); re(); };
  const da = $('#dapp'); if (da) da.onclick = async () => { await recordApproval(p, v); re(); };
}

/* tasks */
function tabTasks(p, el) {
  const T = p.tasks; const team = ST.settings.team;
  const dates = T.flatMap(x => [x.start, x.due]).filter(Boolean).sort(); const a = dates[0], z = dates[dates.length - 1];
  const span = a && z ? Math.max(1, (new Date(z) - new Date(a)) / 864e5) : 1;
  const pos = d => d && a ? ((new Date(d) - new Date(a)) / 864e5) / span * 100 : 0;
  const done = T.filter(x => x.done).length;
  el.innerHTML = `<div class="row" style="margin-bottom:12px"><p class="sub" style="flex:1">${T.length ? `${done} of ${T.length} done${z ? ' · finishes ' + fmtDate(z) : ''}` : 'Create the site plan from the approved scope: one task per site stage, in the right order.'}</p>
   <label class="f" style="flex-direction:row;align-items:center"><span>Start</span><input type="date" id="tstart" value="${today()}" style="width:auto"></label><button class="btn" id="tgen">${T.length ? 'Add stages again' : 'Create tasks from the scope'}</button><button class="btn p" id="tadd">+ Task</button></div>
  ${T.length ? `<div class="scroll"><table class="stack"><thead><tr><th></th><th>Task</th><th>Who</th><th>Start</th><th>Due</th><th style="min-width:160px">Timeline</th><th></th></tr></thead><tbody>${T.map(x => `<tr class="${x.done ? 'off' : ''}"><td><input type="checkbox" data-t="${x.id}" data-k="done" ${x.done ? 'checked' : ''} aria-label="Done"></td><td><input data-t="${x.id}" data-k="t" value="${esc(x.t)}"></td>
   <td><select data-t="${x.id}" data-k="who">${team.map(m => `<option ${m === x.who ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></td><td><input type="date" data-t="${x.id}" data-k="start" value="${esc(x.start || '')}"></td><td><input type="date" data-t="${x.id}" data-k="due" value="${esc(x.due || '')}" style="${!x.done && x.due && x.due < today() ? 'border-color:var(--bad)' : ''}"></td>
   <td><div class="bar" style="position:relative;height:10px"><i style="position:absolute;left:${pos(x.start)}%;width:${Math.max(2, pos(x.due) - pos(x.start))}%;background:${x.done ? 'var(--ok)' : 'var(--acc)'}"></i></div></td><td><button class="btn s g d" data-tdel="${x.id}" aria-label="Delete task">✕</button></td></tr>`).join('')}</tbody></table></div>` : ''}`;
  el.onchange = e => { const i = e.target; const x = T.find(y => y.id === i.dataset.t); if (!x) return; x[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.value; saveProject(p); keepFocus(() => tabTasks(p, el)); };
  el.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'tgen') { p.tasks.push(...genTasks(p, $('#tstart').value)); if (ST.settings.projStatus.includes('Execution') && p.approvedV) p.status = 'Execution'; }
    else if (b.id === 'tadd') p.tasks.push({ id: uid(), t: 'New task', start: today(), due: addDays(today(), 3), who: team[0] || '', done: false });
    else if (b.dataset.tdel) p.tasks = p.tasks.filter(x => x.id !== b.dataset.tdel);
    else return;
    saveProject(p); tabTasks(p, el);
  };
}

/* payments and invoices */
function tabPay(p, el) {
  const S = ST.settings; const base = payBase(p); const av = p.versions.find(v => v.n === p.approvedV);
  const st = p.pay.stages; const rec = p.pay.rec; const got = rec.reduce((s, r) => s + num(r.amt), 0);
  const sum = st.reduce((s, x) => s + num(x.p), 0);
  el.innerHTML = `<div class="grid g4" style="margin-bottom:14px">${[['Contract value', money(base)], ['Received', money(got)], ['Outstanding', money(base - got)], ['Based on', av ? 'Approved v' + av.n : 'Current draft']].map(([l, v]) => `<div class="card soft stat"><div class="l">${l}</div><div class="v" style="font-size:20px">${v}</div></div>`).join('')}</div>
  
  <div class="card"><div class="row"><h3 style="margin:0;flex:1">Schedule</h3><select id="ptpl" style="width:auto"><option value="">Replace with a template…</option>${S.payTpl.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select><button class="btn s" id="pstAdd">+ Stage</button></div>
   <div class="scroll"><table class="stack" style="margin-top:8px"><thead><tr><th>Stage</th><th class="r">%</th><th class="r">Amount</th><th>Due date</th><th class="r">Received</th><th>Invoice</th><th></th></tr></thead><tbody>
   ${st.map(s => { const due = base * num(s.p) / 100; const g = paidFor(p, s.id); return `<tr><td><input data-st="${s.id}" data-k="n" value="${esc(s.n)}"></td><td class="r"><input type="number" step="any" data-st="${s.id}" data-k="p" value="${esc(s.p)}" style="width:70px;text-align:right"></td><td class="r">${money(due)}</td><td><input type="date" data-st="${s.id}" data-k="due" value="${esc(s.due || '')}"></td>
    <td class="r">${g ? money(g) : ''} ${g >= due - 1 && due ? '<span class="tag ok">Paid</span>' : g ? '<span class="tag warn">Part</span>' : ''}</td>
    <td>${s.inv ? `<button class="btn s" data-inv="${s.id}">${esc(s.inv.no)}</button>` : `<button class="btn s" data-mkinv="${s.id}">Raise invoice</button>`}</td><td class="row" style="gap:4px"><button class="btn s" data-rec="${s.id}">Record payment</button><button class="btn s g d" data-stdel="${s.id}" aria-label="Remove stage">✕</button></td></tr>`; }).join('')}
   </tbody></table></div><p class="hint">Stages add up to <span class="tag ${sum === 100 ? 'ok' : 'warn'}">${qfmt(sum)}%</span></p></div>
  <div class="card" style="margin-top:14px"><h3>Payments received</h3>${rec.length ? `<table class="stack"><thead><tr><th>Date</th><th>Stage</th><th>Mode</th><th>Reference</th><th class="r">Amount</th><th></th></tr></thead><tbody>${rec.map(r => `<tr><td>${fmtDate(r.at)}</td><td>${esc(st.find(s => s.id === r.sid)?.n || '')}</td><td>${esc(r.mode)}</td><td>${esc(r.ref)}</td><td class="r">${money(num(r.amt))}</td><td><button class="btn s g d" data-recdel="${r.id}" aria-label="Delete payment">✕</button></td></tr>`).join('')}</tbody></table>` : '<p class="hint">Nothing received yet.</p>'}</div>`;
  const re = () => keepFocus(() => tabPay(p, el));
  el.onchange = e => { const i = e.target;
    if (i.id === 'ptpl' && i.value) { const t = S.payTpl.find(x => x.id === i.value); p.pay.stages = t.stages.map(s => ({ id: uid(), n: s.n, p: s.p, due: '' })); saveProject(p); return re(); }
    const s = st.find(x => x.id === i.dataset.st); if (!s) return; s[i.dataset.k] = i.dataset.k === 'p' ? num(i.value) : i.value; saveProject(p); re(); };
  el.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'pstAdd') { st.push({ id: uid(), n: 'New stage', p: 0, due: '' }); saveProject(p); return re(); }
    if (b.dataset.stdel) { p.pay.stages = st.filter(s => s.id !== b.dataset.stdel); saveProject(p); return re(); }
    if (b.dataset.recdel) { if (!await confirmBox('Delete this payment record?', 'Delete', true)) return; p.pay.rec = rec.filter(r => r.id !== b.dataset.recdel); saveProject(p); return re(); }
    if (b.dataset.rec) { const s = st.find(x => x.id === b.dataset.rec); const left = Math.max(0, base * num(s.p) / 100 - paidFor(p, s.id));
      const r = await dialog(`<form><h2>Payment for ${esc(s.n)}</h2><div class="grid g2">${fld('Amount', 'amt', Math.round(left), 'type="number" step="any" required')}${fld('Date', 'at', today(), 'type="date"')}${sel('Mode', 'mode', 'Bank transfer', ['Bank transfer', 'UPI', 'Cheque', 'Cash', 'Card'])}${fld('Reference', 'ref', '')}</div><div class="acts"><button type="button" class="btn" data-close="x">Cancel</button><button class="btn p">Save payment</button></div></form>`);
      if (!r) return; rec.push({ id: uid(), sid: s.id, amt: num(r.amt), at: r.at, mode: r.mode, ref: r.ref }); saveProject(p); toast('Payment recorded'); return re(); }
    if (b.dataset.mkinv) { const s = st.find(x => x.id === b.dataset.mkinv); s.inv = { no: nextNo('invoice'), at: today() }; saveProject(p); re(); return invoiceDialog(p, s); }
    if (b.dataset.inv) invoiceDialog(p, st.find(x => x.id === b.dataset.inv));
  };
}
function invoiceBody(p, s) {
  const S = ST.settings, st = S.studio; const av = p.versions.find(v => v.n === p.approvedV); const t = av ? av.t : projectTotals(p);
  const share = num(s.p) / 100; const T = t.tax; const taxable = (T.inclusive ? t.grand - t.taxTotal : t.grand - t.taxTotal - t.roundOff) * share;
  const taxL = T.on ? t.taxLines.map(x => ({ label: x.label, amt: x.tax * share })) : [];
  const total = Math.round((taxable + taxL.reduce((a, x) => a + x.amt, 0)) / (num(S.money.round) || 1)) * (num(S.money.round) || 1);
  return `<div class="hd"><div>${st.logo ? `<img class="lg" src="${esc(st.logo)}" alt="">` : `<h2>${esc(st.name)}</h2>`}<div class="mut">${esc([st.address, st.city, st.state].filter(Boolean).join(', '))}</div>${T.on ? `<div class="mut">${esc(S.tax.regLabel)}: ${esc(st.gstin || 'not entered')}</div>` : ''}${st.pan ? `<div class="mut">PAN ${esc(st.pan)}</div>` : ''}</div>
   <div style="text-align:right"><h1>${T.on ? 'Tax invoice' : 'Invoice'}</h1><div class="mut">No. ${esc(s.inv.no)}</div><div class="mut">Date ${fmtDate(s.inv.at)}</div></div></div>
  <div style="display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap"><div><div class="mut">Bill to</div><b>${esc(p.client.name)}</b><div class="mut">${esc(p.client.address || p.site.address || '')}</div>${p.client.gstin ? `<div class="mut">${esc(S.tax.regLabel)}: ${esc(p.client.gstin)}</div>` : ''}</div><div><div class="mut">Place of supply</div><b>${esc(p.site.state || st.state)}</b><div class="mut">${esc(p.name)}</div></div></div>
  <table style="margin-top:20px"><thead><tr><th>Description</th>${T.on ? '<th>SAC</th>' : ''}<th class="r">Taxable value</th></tr></thead><tbody><tr><td>${esc(s.n)}: ${qfmt(s.p)}% of contract value ${money(t.grand)}${av ? ` as per quotation ${esc(av.no)}` : ''}</td>${T.on ? `<td>${esc(S.tax.sac)}</td>` : ''}<td class="r">${money(taxable)}</td></tr></tbody></table>
  <div class="sum"><div><span>Taxable value</span><span>${money(taxable)}</span></div>${taxL.map(x => `<div><span>${esc(x.label)}</span><span>${money(x.amt)}</span></div>`).join('')}<div class="gt"><span>Amount due</span><span>${money(total)}</span></div><div class="mut">${S.money.cur === '₹' ? 'Rupees ' + inWords(total) + ' only' : ''}</div></div>
  ${st.bank?.acc ? `<div class="sec"><span>Pay to</span></div><div class="mut">${esc(st.bank.name)} · A/c ${esc(st.bank.acc)} · IFSC ${esc(st.bank.ifsc)} ${esc(st.bank.branch)}${st.bank.upi ? ' · UPI ' + esc(st.bank.upi) : ''}</div>` : ''}
  <p class="mut" style="margin-top:20px">${esc(S.invoice.note)}</p><div style="margin-top:40px;border-top:1px solid #999;width:220px;padding-top:6px">For ${esc(st.name)}</div>`;
}
function invoiceDialog(p, s) {
  dialog(`<div class="row"><h2 style="flex:1;margin:0">Invoice ${esc(s.inv.no)}</h2><button class="btn p" id="invdl">Download to print or save as PDF</button></div><div class="docv" style="margin-top:12px;--dacc:${esc(ST.settings.studio.accent)}">${invoiceBody(p, s)}</div><div class="acts"><button class="btn" data-close="x">Close</button></div>`, { wide: true, onOpen: w => { $('#invdl', w).onclick = async () => { if (await download(`${s.inv.no}-${p.name}.html`.replace(/[^\w\-. ]+/g, ''), fullDoc(s.inv.no, invoiceBody(p, s)))) toast('Invoice saved'); }; } });
}

/* notes, meeting minutes and follow-ups */
function tabNotes(p, el) {
  el.innerHTML = `<div class="grid g2"><div class="card"><h3>Notes and meeting minutes</h3><form id="nf" class="grid"><div class="row"><select name="kind" style="width:auto">${['Meeting minutes', 'Site visit', 'Call', 'Note', 'Client decision'].map(k => `<option>${k}</option>`).join('')}</select><input type="date" name="at" value="${today()}" style="width:auto"></div><textarea name="t" placeholder="What was discussed, decided, and who does what next" required></textarea><button class="btn p" style="justify-self:start">Add note</button></form>
   <div style="margin-top:12px">${p.notes.slice().reverse().map(n => `<div style="border-top:1px solid var(--line);padding:10px 0"><div class="row"><span class="tag acc">${esc(n.kind)}</span><span class="hint">${fmtDate(n.at)}</span><button class="btn s g d" data-ndel="${n.id}" style="margin-left:auto" aria-label="Delete note">✕</button></div><div style="white-space:pre-wrap;margin-top:4px">${esc(n.t)}</div></div>`).join('') || '<p class="hint">No notes yet.</p>'}</div></div>
  <div class="card"><h3>Follow-ups</h3><form id="ff" class="row"><input name="t" placeholder="e.g. Confirm laminate shade" required style="flex:1;min-width:180px"><input type="date" name="due" value="${addDays(today(), 2)}" style="width:auto"><button class="btn p">Add</button></form>
   <table style="margin-top:10px"><tbody>${p.follow.slice().sort((a, b) => a.done - b.done || a.due.localeCompare(b.due)).map(f => `<tr class="${f.done ? 'off' : ''}"><td style="width:30px"><input type="checkbox" data-f="${f.id}" ${f.done ? 'checked' : ''} aria-label="Done"></td><td>${esc(f.t)}</td><td class="num">${!f.done && f.due <= today() ? `<span class="tag bad">${fmtDate(f.due)}</span>` : fmtDate(f.due)}</td><td><button class="btn s g d" data-fdel="${f.id}" aria-label="Delete">✕</button></td></tr>`).join('') || '<tr><td class="hint">None.</td></tr>'}</tbody></table></div></div>`;
  $('#nf', el).onsubmit = e => { e.preventDefault(); const r = collect(e.target); p.notes.push({ id: uid(), kind: r.kind, at: r.at, t: r.t }); saveProject(p); tabNotes(p, el); };
  $('#ff', el).onsubmit = e => { e.preventDefault(); const r = collect(e.target); p.follow.push({ id: uid(), t: r.t, due: r.due, done: false }); saveProject(p); tabNotes(p, el); };
  el.onchange = e => { const f = p.follow.find(x => x.id === e.target.dataset.f); if (f) { f.done = e.target.checked; saveProject(p); tabNotes(p, el); } };
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.ndel) p.notes = p.notes.filter(n => n.id !== b.dataset.ndel); else if (b.dataset.fdel) p.follow = p.follow.filter(f => f.id !== b.dataset.fdel); else return; saveProject(p); tabNotes(p, el); };
}
