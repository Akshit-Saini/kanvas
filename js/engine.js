/* engine: directory, price list, measurement (IS 1200 defaults), quote totals with studio-defined tax and fees */
const BASE_GR = ['E', 'P', 'L'];
/* grades are the studio's own: names, order and per sq ft rates live in settings.pkg */
const grades = () => { const P = ST.settings?.pkg || {}; const o = (P.order || BASE_GR).filter(g => P.names?.[g] != null); return o.length ? o : BASE_GR; };
const gname = g => ST.settings?.pkg?.names?.[g] || '';
const BASIS = { SI: 'Supply and install', S: 'Supply only', L: 'Labour only', SV: 'Service' };
const ROOM_F = ['FA', 'WAN', 'WAH', 'CA', 'CA_PERIPH', 'CPER', 'SKR', 'OPN', 'OPN_CURTAIN'];
const STAGE_DAYS = [2, 4, 7, 3, 8, 6, 6, 20, 8, 6, 7, 2];
let DIR = {}, CAT = {}, PKG = {}, TPL = {}, SEARCH = [];

function initDirectory(d) {
  D = d;
  d.cats.forEach(c => CAT[c.c] = c);
  d.items.forEach(i => DIR[i[0]] = { code: i[0], cat: i[1], sub: i[2], name: i[3], unit: i[4], f: i[5], dv: i[6], attrs: i[7], basis: i[8], hsn: i[9], waste: i[10], note: i[11] });
  d.pkg.forEach(([code, attr, e, p, l]) => (PKG[code] ||= []).push({ attr, E: e, P: p, L: l }));
  d.tpl.forEach(([room, code, rule, opt]) => (TPL[room] ||= []).push({ code, rule, opt }));
}
function allCats() { return [...D.cats, ...(ST.lib.cats || [])]; }
function catOf(code) { return CAT[code] || (ST.lib.cats || []).find(c => c.c === code) || { c: code, n: code, s: '', subs: [] }; }
function baseItem(code) {
  const d = DIR[code]; if (!d) return null;
  const vars = [];
  if (PKG[code]) for (const g of grades().filter(g => BASE_GR.includes(g))) vars.push({ n: PKG[code].map(r => r[g]).filter(x => x && x !== 'None').join(', ') || ST.settings.pkg.names[g], g, rate: null, cost: null });
  d.dv.forEach(n => vars.push({ n, g: '', rate: null, cost: null }));
  if (!vars.length) vars.push({ n: 'Standard', g: '', rate: null, cost: null });
  return { code, cat: d.cat, sub: d.sub, name: d.name, unit: d.unit, f: d.f, basis: d.basis, hsn: d.hsn, gst: null, waste: d.waste, note: d.note, attrs: d.attrs, vars, fav: false };
}
function getItem(code) { return ST.lib.items[code] || baseItem(code); }
function ownItem(code) { // copy on write into the studio's own price list
  if (!ST.lib.items[code]) ST.lib.items[code] = baseItem(code);
  return ST.lib.items[code];
}
function isPriced(it) { return it && it.vars.some(v => v.rate != null && v.rate !== ''); }
function pickVar(it, grade) {
  let i = it.vars.findIndex(v => v.g === grade && v.rate != null);
  if (i < 0) i = it.vars.findIndex(v => v.g === grade);
  if (i < 0) i = it.vars.findIndex(v => v.rate != null);
  return Math.max(0, i);
}
function seedDemo() {
  for (const [code, rates] of Object.entries(D.demo)) {
    const it = ownItem(code);
    let gv = it.vars.filter(v => v.g);
    if (!gv.length) {
      const dv = it.vars.slice(0, 3);
      if (dv.length === 3) dv.forEach((v, i) => v.g = BASE_GR[i]);
      else { it.vars.splice(0, 0, ...BASE_GR.map(g => ({ n: (it.vars[0]?.n || it.name) + ', ' + (gname(g) || g).toLowerCase(), g, rate: null, cost: null }))); }
      gv = it.vars.filter(v => v.g);
    }
    gv.forEach(v => { const i = BASE_GR.indexOf(v.g); if (i >= 0) v.rate = rates[i]; });
  }
}
function buildSearch() {
  const seen = new Set(); SEARCH = [];
  const add = it => { if (!it || seen.has(it.code) || it.hidden) return; seen.add(it.code); SEARCH.push({ code: it.code, hay: (it.name + ' ' + it.sub + ' ' + catOf(it.cat).n + ' ' + it.vars.map(v => v.n).join(' ') + ' ' + (it.syn || '')).toLowerCase() }); };
  Object.values(ST.lib.items).forEach(add);
  Object.keys(DIR).forEach(c => add(getItem(c)));
}
function searchItems(q, n = 30) {
  const w = q.toLowerCase().split(/\s+/).filter(Boolean); if (!w.length) return [];
  const out = [];
  for (const s of SEARCH) {
    let sc = 0, ok = true;
    for (const x of w) { const i = s.hay.indexOf(x); if (i < 0) { ok = false; break; } sc += i === 0 ? 3 : (s.hay[i - 1] === ' ' ? 2 : 1); }
    if (!ok) continue;
    const it = getItem(s.code); if (isPriced(it)) sc += 4; if (it.fav) sc += 3; if (it.name.toLowerCase().startsWith(w[0])) sc += 3;
    out.push([sc, it]);
  }
  return out.sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]);
}

/* measurement */
function M() { return ST.settings.meas; }
function fa(r) { const a = r.L * r.W; return a - ((r.void || 0) > M().voidMin ? r.void : 0); }
function per(r) { return 2 * (num(r.L) + num(r.W)); }
function fcInScope(p, r) { return p.lines.some(l => l.room === r.id && l.on && l.sec === 'CLG'); }
function paintH(p, r) { return fcInScope(p, r) ? (num(r.fc) || (num(r.H) - M().fcDrop)) + M().paintAboveFC : num(r.H); }
function opDeduct(o, capH) {
  const m = M(); const h = capH ? Math.min(num(o.h), capH) : num(o.h); const w = num(o.w); const n = num(o.n) || 1; const a = w * h;
  if (m.opening === 'none') return 0;
  if (m.opening === 'all') return a * n;
  if (a <= m.small) return 0;
  if (a <= m.large) return (o.ext ? a : a / 2) * n;
  return (a - m.reveal * (2 * h + w)) * n;
}
function wallNet(p, r, h) { return Math.max(0, per(r) * h - (r.op || []).reduce((s, o) => s + opDeduct(o, h), 0)); }
function run(r) { return num(r.run) || Math.max(0, num(r.L) + num(r.W) - 2); }
function wins(r) { return (r.op || []).filter(o => o.k === 'window'); }
function measure(p, r) {
  return { FA: fa(r), PER: per(r), PH: paintH(p, r), WAN: wallNet(p, r, paintH(p, r)), CA: fa(r), SKR: Math.max(0, per(r) - (M().skrDoors ? (r.op || []).filter(o => o.k === 'door').reduce((s, o) => s + num(o.w) * (num(o.n) || 1), 0) : 0)) };
}
/* returns {q, how} for a quantity rule such as "FA", "8 nos", "EA (8 ft x 1.5 ft)" */
function ruleQty(rule, r, p) {
  rule = String(rule || '').trim(); const m = M();
  const fixed = rule.match(/^(\d+(?:\.\d+)?)\s*([a-z]+)?/i);
  if (fixed) return { q: num(fixed[1]), how: 'Fixed count from the room template' };
  const code = (rule.match(/^[A-Z_]+/) || [''])[0]; const par = (rule.match(/\(([^)]*)\)/) || [, ''])[1];
  const proj = () => num(p.carpet) || p.rooms.reduce((s, x) => s + fa(x), 0);
  if (code === 'FA_TOTAL') return { q: proj(), how: 'Carpet area of the project' };
  if (code === 'LS' || code === 'PCT_PROJECT') return { q: 1, how: 'Lump sum' };
  if (!r) {
    if (code === 'FA' || code === 'MAN') return { q: proj(), how: 'Carpet area (no room picked)' };
    return { q: 1, how: 'Enter quantity' };
  }
  const ms = measure(p, r);
  switch (code) {
    case 'FA': if (/wall/.test(par) || /wall/.test(rule)) return { q: ms.FA + ms.PER * 1, how: 'Floor area + 1 ft upturn on walls' };
      return { q: ms.FA, how: `Floor ${qfmt(r.L)} × ${qfmt(r.W)} ft, voids up to ${m.voidMin} sq ft not deducted (IS 1200 Pt 11)` };
    case 'CA': return { q: ms.CA, how: 'Ceiling area = floor area; light cut-outs not deducted (IS 1200 Pt 10)' };
    case 'CA_PERIPH': { const b = num(par) || 2; return { q: Math.max(0, ms.FA - Math.max(0, r.L - 2 * b) * Math.max(0, r.W - 2 * b)), how: `Peripheral band ${b} ft wide` }; }
    case 'CPER': return { q: ms.PER, how: 'Room perimeter' };
    case 'SKR': return { q: ms.SKR, how: m.skrDoors ? 'Perimeter less door widths' : 'Perimeter' };
    case 'WAN': {
      if (/backsplash/.test(par)) return { q: Math.max(0, ms.WAN - run(r) * 2), how: 'Wall paint area less 2 ft backsplash zone' };
      return { q: ms.WAN, how: `Walls ${qfmt(ms.PER)} ft × ${qfmt(ms.PH)} ft${fcInScope(p, r) ? ' (to false ceiling + margin)' : ''}, openings per ${m.opening === 'is1200' ? 'IS 1200 Pt 13' : 'studio rule'}` };
    }
    case 'WAH': {
      if (/feature/.test(par)) return { q: Math.max(r.L, r.W) * r.H, how: 'One feature wall, full height' };
      const h = num(par) || 7; const hh = Math.min(h, num(r.H));
      return { q: wallNet(p, r, hh), how: `Walls to ${qfmt(hh)} ft height less openings` };
    }
    case 'OPN': return { q: wins(r).reduce((s, o) => s + o.w * o.h * (o.n || 1), 0), how: 'Window openings area' };
    case 'OPN_CURTAIN': return { q: wins(r).reduce((s, o) => s + (num(o.w) + 2 * m.overlap) * (num(o.h) + 1) * m.fullness * (o.n || 1), 0), how: `(Window + ${m.overlap} ft overlap each side) × drop × fullness ${m.fullness}` };
    case 'RFT':
      if (/window/.test(par)) return { q: wins(r).reduce((s, o) => s + (num(o.w) + 1) * (o.n || 1), 0), how: 'Window widths + 1 ft each' };
      if (/run/.test(par)) return { q: run(r), how: 'Counter run of the room' };
      return { q: 1, how: 'Enter running length' };
    case 'TOP': return { q: run(r) * 2, how: 'Counter run × 2 ft depth' };
    case 'MAN': return { q: 20, how: 'Allowance, adjust on site' };
    case 'EA': {
      const d = par.match(/(\d+(?:\.\d+)?)\s*ft\s*x\s*(\d+(?:\.\d+)?)/);
      if (d) return { q: Math.max(m.minCarp, num(d[1]) * num(d[2])), how: `Front elevation ${d[1]} × ${d[2]} ft (min ${m.minCarp} sq ft)` };
      if (/running length x (\d+(?:\.\d+)?)/.test(par)) { const h = num(par.match(/x (\d+(?:\.\d+)?)/)[1]); return { q: run(r) * h, how: `Counter run × ${h} ft` }; }
      if (/wall width x (\d+(?:\.\d+)?)/.test(par)) { const h = num(par.match(/x (\d+(?:\.\d+)?)/)[1]); return { q: num(r.W) * h, how: `Wall width ${qfmt(r.W)} ft × ${h} ft` }; }
      if (/bed width/.test(par)) return { q: 8 * 4, how: 'Bed width 6 ft + 2 ft, 4 ft high panel' };
      if (/feature|one wall/.test(par)) return { q: Math.max(r.L, r.W) * paintH(p, r), how: 'One full wall' };
      if (/hinged/.test(par)) return { q: 42, how: '6 × 7 ft, adjust to drawing' };
      return { q: 28, how: '4 × 7 ft, adjust to drawing' };
    }
    default: return { q: 1, how: 'Enter quantity' };
  }
}
const DEFAULT_RULE = { FA: 'FA', WAN: 'WAN', WAH: 'WAH (7 ft)', CA: 'CA', CA_PERIPH: 'CA_PERIPH (2 ft band)', CPER: 'CPER', SKR: 'SKR', OPN: 'OPN', OPN_CURTAIN: 'OPN_CURTAIN', FA_TOTAL: 'FA_TOTAL', EA: 'EA (4 ft x 7 ft)', TOP: 'TOP (run x 2 ft)' };

function makeLine(it, room, p, rule, on = true) {
  const vi = pickVar(it, p.grade);
  const v = it.vars[vi] || {};
  return { id: uid(), code: it.code, room: room || '', name: it.name, vi, spec: v.n || '', unit: it.unit, rule: rule || DEFAULT_RULE[it.f] || '', auto: !!(rule || DEFAULT_RULE[it.f]), qty: 1, rate: v.rate ?? null, cost: v.cost ?? null, sec: it.cat, on, gst: null, waste: it.waste || 0, note: '', lock: false };
}
function applyTemplate(p, room) {
  for (const t of TPL[room.type] || []) { // core items only; the rest are offered as suggestions
    if (t.opt) continue;
    const it = getItem(t.code); if (!it) continue;
    p.lines.push(makeLine(it, room.id, p, t.rule, true));
  }
}
function setGrade(p, g) {
  p.grade = g;
  for (const l of p.lines) {
    if (l.lock) continue;
    const it = getItem(l.code); if (!it) continue;
    const vi = it.vars.findIndex(v => v.g === g); if (vi < 0) continue;
    const v = it.vars[vi]; l.vi = vi; l.spec = v.n; if (v.rate != null) { l.rate = v.rate; l.cost = v.cost ?? null; }
  }
}

/* settings for one project: studio defaults with any project overrides on top */
function eff(p) {
  const S = ST.settings; const pick = (a, b) => { const o = { ...a }; for (const k in b) if (b[k] !== null && b[k] !== undefined && b[k] !== '') o[k] = b[k]; return o; };
  const tax = pick(S.tax, p.taxOv || {}); const fee = pick(S.fee, p.feeOv || {});
  const charges = S.charges.map(c => ({ ...c, ...(p.chOv?.[c.id] || {}) })).concat((p.extraCh || []).map(c => ({ ...c, own: true })));
  return { tax, fee, charges, S };
}
function lineCalc(l, p, e) {
  e ||= eff(p);
  const r = p.rooms.find(x => x.id === l.room);
  const q = l.auto ? ruleQty(l.rule, r, p) : { q: num(l.qty), how: 'Entered by hand' };
  const qty = r2(q.q);
  const w = num(l.waste) / 100; const S = e.S;
  const bill = S.meas.waste === 'gross' ? r2(qty * (1 + w)) : qty;
  const up = e.fee.mode === 'in_rates' ? 1 + num(e.fee.value) / 100 : 1;
  const rate = l.rate == null || l.rate === '' ? null : num(l.rate) * up;
  const amt = rate == null ? 0 : bill * rate;
  const unitCost = l.cost != null && l.cost !== '' ? num(l.cost) : (l.rate == null ? 0 : num(l.rate) * S.margin.costPct / 100);
  const cost = qty * (1 + w) * unitCost;
  return { qty, bill, rate, amt, cost, how: q.how, priced: rate != null };
}
function projectTotals(p, opts = {}) {
  migrateProject(p);
  const e = eff(p); const { tax, fee, S } = e;
  const lines = opts.lines || p.lines;
  const calc = {}; const secs = {}; let itemSub = 0, cost = 0, unpriced = 0;
  for (const l of lines) {
    const c = lineCalc(l, p, e); calc[l.id] = c;
    if (!l.on) continue;
    if (!c.priced) unpriced++;
    secs[l.sec] ||= { key: l.sec, name: catOf(l.sec).n, item: 0, amt: 0, cost: 0 };
    secs[l.sec].item += c.amt; secs[l.sec].cost += c.cost; itemSub += c.amt; cost += c.cost;
  }
  let sub = 0;
  for (const s of Object.values(secs)) { const lump = p.secLump?.[s.key]; s.amt = lump != null && lump !== '' ? num(lump) : s.item; sub += s.amt; }
  const carpet = num(p.carpet) || p.rooms.reduce((s, r) => s + fa(r), 0);
  const pkgRate = num(p.pkgRate) || S.pkg.rates[p.grade] || 0;
  if (p.mode === 'sqft') sub = carpet * pkgRate;
  const disc = p.disc?.type === 'amt' ? num(p.disc.v) : sub * num(p.disc?.v) / 100;
  const after = sub - disc; const f = sub ? after / sub : 1;
  // charges
  const charges = e.charges.filter(c => c.on).map(c => ({ ...c, amt: c.mode === 'percent' ? after * num(c.value) / 100 : c.mode === 'per_sqft' ? carpet * num(c.value) : num(c.value) }));
  // design fee
  let feeAmt = 0;
  const base = fee.base === 'cats' ? Object.values(secs).filter(s => (fee.baseCats || []).includes(s.key)).reduce((a, s) => a + s.amt, 0) * f : after;
  if (fee.mode === 'percent') feeAmt = base * num(fee.value) / 100;
  else if (fee.mode === 'per_sqft') feeAmt = carpet * num(fee.value);
  else if (fee.mode === 'fixed') feeAmt = num(fee.value);
  else if (fee.mode === 'per_room') feeAmt = p.rooms.length * num(fee.value);
  if (['percent', 'per_sqft', 'fixed', 'per_room'].includes(fee.mode) && num(fee.min) > feeAmt) feeAmt = num(fee.min);
  // tax: works on components, each with its own rate
  const comps = [];
  const rateOf = l => tax.mode === 'line' ? num(l.gst ?? getItem(l.code)?.gst ?? tax.catRates?.[l.sec] ?? tax.rate) : num(tax.rate);
  if (p.mode === 'sqft') {
    const byRate = {}; let tot = 0;
    for (const l of lines) if (l.on) { const a = calc[l.id].amt; if (!a) continue; byRate[rateOf(l)] = (byRate[rateOf(l)] || 0) + a; tot += a; }
    if (!tot) comps.push({ amt: after, rate: num(tax.rate) });
    else for (const [rt, a] of Object.entries(byRate)) comps.push({ amt: after * a / tot, rate: num(rt) });
  } else {
    for (const s of Object.values(secs)) {
      const share = s.item ? s.amt / s.item : 0;
      for (const l of lines) if (l.on && l.sec === s.key) comps.push({ amt: calc[l.id].amt * share * f, rate: rateOf(l) });
      if (!s.item && s.amt) comps.push({ amt: s.amt * f, rate: num(tax.catRates?.[s.key] ?? tax.rate) });
    }
  }
  charges.forEach(c => comps.push({ amt: c.amt, rate: c.taxable ? num(c.rate ?? tax.rate) : 0 }));
  if (feeAmt) comps.push({ amt: feeAmt, rate: fee.taxable ? num(tax.feeRate) : 0 });
  const groups = {}; let taxTotal = 0, base0 = 0;
  for (const c of comps) {
    const rt = tax.on ? c.rate : 0;
    const t = tax.inclusive ? c.amt * rt / (100 + rt) : c.amt * rt / 100;
    const taxable = tax.inclusive ? c.amt - t : c.amt;
    groups[rt] ||= { rate: rt, taxable: 0, tax: 0 }; groups[rt].taxable += taxable; groups[rt].tax += t; taxTotal += t; base0 += c.amt;
  }
  const intra = tax.split === 'intra' || (tax.split === 'auto' && (p.site?.state || S.studio.state) === S.studio.state);
  const taxLines = [];
  for (const g of Object.values(groups).sort((a, b) => a.rate - b.rate)) {
    if (!g.rate) continue;
    if (tax.split === 'single' || !/gst/i.test(tax.name)) taxLines.push({ label: `${tax.name} ${g.rate}%`, rate: g.rate, taxable: g.taxable, tax: g.tax });
    else if (intra) { taxLines.push({ label: `CGST ${g.rate / 2}%`, rate: g.rate / 2, taxable: g.taxable, tax: g.tax / 2 }); taxLines.push({ label: `SGST ${g.rate / 2}%`, rate: g.rate / 2, taxable: g.taxable, tax: g.tax / 2 }); }
    else taxLines.push({ label: `IGST ${g.rate}%`, rate: g.rate, taxable: g.taxable, tax: g.tax });
  }
  const raw = tax.inclusive ? base0 : base0 + taxTotal;
  const rd = num(S.money.round) || 1; const grand = Math.round(raw / rd) * rd;
  const rev = tax.inclusive ? after - comps.slice(0, comps.length - charges.length - (feeAmt ? 1 : 0)).reduce((s, c) => s + c.amt * (tax.on ? c.rate : 0) / (100 + (tax.on ? c.rate : 0)), 0) : after;
  const margin = rev ? (rev - cost) / rev : 0;
  const itemPrice = itemSub;
  return { rev, calc, secs: Object.values(secs), itemSub, sub, disc, after, f, charges, fee: { amt: feeAmt, label: fee.label, mode: fee.mode, value: fee.value, show: fee.show }, taxLines, taxTotal, taxable: base0 - (tax.inclusive ? taxTotal : 0), raw, roundOff: grand - raw, grand, cost, margin, unpriced, carpet, pkgRate, intra, tax, itemPrice, perSqft: carpet ? grand / carpet : 0 };
}
function marginState(t) {
  const tgt = ST.settings.margin.target / 100;
  if (!t.after) return { cls: '', msg: '' };
  if (t.margin < 0) return { cls: 'bad', msg: 'This quote loses money at the costs on file.' };
  if (t.margin < tgt) return { cls: 'warn', msg: `Margin ${(t.margin * 100).toFixed(1)}% is under your ${ST.settings.margin.target}% target.` };
  return { cls: 'ok', msg: `Margin ${(t.margin * 100).toFixed(1)}% meets your ${ST.settings.margin.target}% target.` };
}
function diffLines(a, b) {
  const A = Object.fromEntries(a.map(l => [l.id, l])), B = Object.fromEntries(b.map(l => [l.id, l])); const out = [];
  for (const l of b) { const o = A[l.id]; if (!o) out.push({ k: 'add', l }); else { const ch = []; if (o.on !== l.on) ch.push(l.on ? 'switched on' : 'switched off'); if (r2(o._q) !== r2(l._q)) ch.push(`qty ${qfmt(o._q)} → ${qfmt(l._q)}`); if (num(o.rate) !== num(l.rate)) ch.push(`rate ${money(num(o.rate))} → ${money(num(l.rate))}`); if (o.spec !== l.spec) ch.push(`spec changed to ${l.spec}`); if (ch.length) out.push({ k: 'chg', l, o, ch, d: (l._a || 0) - (o._a || 0) }); } }
  for (const l of a) if (!B[l.id]) out.push({ k: 'del', l, d: -(l._a || 0) });
  return out;
}
function snapshotLines(p) {
  const t = projectTotals(p);
  return p.lines.map(l => ({ ...l, _q: t.calc[l.id].qty, _a: l.on ? t.calc[l.id].amt : 0, _rn: p.rooms.find(r => r.id === l.room)?.name || 'Whole home', _wn: (p.wg || []).find(g => g.id === l.wg && (g.room || '') === (l.room || ''))?.name || '' }));
}
function genTasks(p, start) {
  const stages = new Set(p.lines.filter(l => l.on).map(l => catOf(l.sec).s).filter(Boolean));
  let d = start || today(); const out = [];
  D.seq.forEach(([st, what], i) => {
    if (!stages.has(st)) return;
    const cats = [...new Set(p.lines.filter(l => l.on && catOf(l.sec).s === st).map(l => catOf(l.sec).n))];
    const due = addDays(d, STAGE_DAYS[i] || 5);
    out.push({ id: uid(), t: st.replace(/^\d+\s/, '') + ': ' + cats.join(', '), stage: st, start: d, due, who: ST.settings.team[0] || '', done: false });
    d = due;
  });
  return out;
}
function nextNo(kind) { const s = ST.settings[kind]; const n = s.next; s.next = n + 1; saveSettings(); return s.prefix + String(n).padStart(4, '0'); }
