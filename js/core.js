/* core: helpers, defaults, storage */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
const num = v => { const n = parseFloat(String(v ?? '').replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; };
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const clone = o => JSON.parse(JSON.stringify(o));
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d, n) => { const x = new Date(d || today()); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const fmtDate = d => d ? new Date(d + (d.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const money = (n, dec) => {
  const s = ST.settings?.money || {};
  const d = dec ?? (Math.abs(n) < 1000 && n % 1 ? 2 : 0);
  try { return (n < 0 ? '−' : '') + (s.cur ?? '₹') + Math.abs(Number(n || 0)).toLocaleString(s.locale || 'en-IN', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  catch { return (s.cur ?? '₹') + Number(n || 0).toFixed(d); }
};
const qfmt = n => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const STATES = ['Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal','Andaman and Nicobar Islands','Chandigarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Jammu and Kashmir','Ladakh','Lakshadweep','Puducherry','Outside India'];

const DEFAULTS = () => ({
  v: 1, onboarded: false,
  studio: { name: '', tagline: '', address: '', city: '', state: 'Haryana', phone: '', email: '', gstin: '', pan: '', website: '', logo: '', accent: '#17171A', signName: '', bank: { name: '', acc: '', ifsc: '', branch: '', upi: '' } },
  money: { cur: '₹', locale: 'en-IN', round: 1, unit: 'sqft' },
  tax: { on: true, name: 'GST', mode: 'single', rate: 18, catRates: {}, inclusive: false, split: 'auto', feeRate: 18, sac: '9954', feeSac: '998391', showBreakup: true, showHsn: false, regLabel: 'GSTIN' },
  fee: { mode: 'percent', value: 8, base: 'all', baseCats: [], label: 'Design and consultancy fee', taxable: true, min: 0, show: true },
  charges: [
    { id: 'c1', name: 'Site supervision and project management', mode: 'percent', value: 5, on: false, taxable: true },
    { id: 'c2', name: 'Transport and handling', mode: 'fixed', value: 15000, on: false, taxable: true },
    { id: 'c3', name: 'Contingency', mode: 'percent', value: 3, on: false, taxable: true }
  ],
  margin: { costPct: 74, target: 22, warn: true },
  pkg: { names: { E: 'Essential', P: 'Premium', L: 'Luxury' }, rates: { E: 1050, P: 1400, L: 2300 }, defaultGrade: 'P' },
  meas: { opening: 'is1200', small: 5.38, large: 32.29, voidMin: 2.15, ceilOpen: 4.31, reveal: 0.5, paintAboveFC: 0.5, minCarp: 4, fullness: 2, overlap: 0.5, waste: 'net', skrDoors: true, pointRun: 15, fcDrop: 1 },
  quote: { prefix: 'Q-', next: 1, validity: 15, groupBy: 'room', showRates: true, showQty: true, showSpecs: true, showSummary: true, intro: 'Thank you for the opportunity to design your home. This proposal covers the scope we discussed, priced room by room.', closing: 'We look forward to building this with you.', terms: 'Prices are valid for the period stated above.\nMaterial brands and finishes are as specified; any change will be priced as a change order.\nQuantities are as measured on site and will be re-measured on completion.\nElectrical, plumbing and civil work not listed here are excluded.\nPayments are due as per the schedule below.\nWarranty: 10 years on modular carpentry, 1 year on workmanship.', exclusions: 'Appliances unless listed\nSociety deposits and approvals fees\nStructural changes' },
  invoice: { prefix: 'INV-', next: 1, note: 'Thank you for your business.' },
  payTpl: [
    { id: 't1', name: 'Turnkey standard', stages: [{ n: 'Booking advance', p: 10 }, { n: 'Design sign-off and order release', p: 40 }, { n: 'Material delivery at site', p: 30 }, { n: 'Installation complete', p: 15 }, { n: 'Handover', p: 5 }] },
    { id: 't2', name: 'Design only', stages: [{ n: 'Booking', p: 25 }, { n: 'Concept approval', p: 25 }, { n: '3D and drawings', p: 30 }, { n: 'Final drawings', p: 20 }] }
  ],
  stages: ['New', 'Contacted', 'Site visit', 'Design', 'Quoted', 'Negotiation', 'Won', 'Lost'],
  sources: ['Instagram', 'Referral', 'Website', 'Walk-in', 'Architect', 'Builder', 'Other'],
  projStatus: ['Design', 'Quoted', 'Approved', 'Execution', 'Handover', 'Closed'],
  team: ['Me']
});

const ST = { settings: null, lib: { items: {}, cats: [] }, crm: { leads: [] }, idx: [], P: {}, backend: 'local', uid: 'local' };
let D = null; // directory

/* storage: claude db when available, else this browser */
const Store = {
  db: null, timers: {}, busy: {}, again: {}, status: 'Loading…',
  col() { return this.db.collection('data/users/' + ST.uid); },
  async init() {
    if (typeof Cloud !== 'undefined' && Cloud.enabled()) { await Cloud.start(); ST.backend = 'cloud'; ST.uid = Cloud.user.id; return; }
    try {
      if (window.claude && claude.use) {
        const db = await Promise.race([claude.use('db'), new Promise(r => setTimeout(() => r(null), 10000))]);
        if (db) {
          const user = await claude.use('user');
          const id = user ? await user.id() : null;
          if (id) { this.db = db; ST.uid = id; ST.backend = 'db'; }
        }
      }
    } catch (e) { console.warn('db unavailable', e); this.db = null; }
  },
  async get(key) {
    if (ST.backend === 'cloud') return Cloud.get(key);
    if (this.db) {
      try {
        const r = await this.col().doc(key).get();
        if (r == null) return null;
        if (typeof r.data === 'function') return r.exists === false ? null : (r.data() ?? null);
        if (r.exists === false) return null;
        if (r.data && typeof r.data === 'object') return r.data;
        return r;
      } catch (e) { console.warn('get', key, e); return null; }
    }
    try { const s = localStorage.getItem('qs_' + key); return s ? JSON.parse(s) : null; } catch { return null; }
  },
  save(key, value, now) {
    clearTimeout(this.timers[key]);
    this.setStatus('Saving…');
    const run = () => this.write(key, value);
    if (now) run(); else this.timers[key] = setTimeout(run, 700);
  },
  async write(key, value) {
    if (this.busy[key]) { this.again[key] = value; return; }
    this.busy[key] = true;
    const data = clone(value);
    try {
      if (ST.backend === 'cloud') await Cloud.set(key, data);
      else if (this.db) await this.col().doc(key).set(data);
      else localStorage.setItem('qs_' + key, JSON.stringify(data));
      this.setStatus(ST.backend !== 'local' ? 'All changes saved' : 'Saved');
    } catch (e) { console.error('save', key, e); this.setStatus('Could not save. Retrying…'); setTimeout(() => this.save(key, value), 4000); }
    this.busy[key] = false;
    if (this.again[key]) { const v = this.again[key]; delete this.again[key]; this.write(key, v); }
  },
  async del(key) {
    try { if (ST.backend === 'cloud') await Cloud.del(key); else if (this.db) await this.col().doc(key).delete(); else localStorage.removeItem('qs_' + key); } catch (e) { console.warn(e); }
  },
  setStatus(s) { this.status = s; const t = s + (ST.backend === 'cloud' ? ' to ' + Cloud.studio.name : ST.backend === 'db' ? ' to your account' : ' in this browser only'); const el = $('#saveState'); if (el) el.textContent = t; const m = $('#saveStateM'); if (m) m.textContent = s; }
};
const saveSettings = () => Store.save('settings', ST.settings);
const saveLib = () => Store.save('lib', ST.lib);
const saveCrm = () => Store.save('crm', ST.crm);
const saveIdx = () => Store.save('idx', { list: ST.idx });
function saveProject(p) {
  Store.save('p_' + p.id, p);
  const t = projectTotals(p);
  const s = { id: p.id, name: p.name, client: p.client?.name || '', status: p.status, total: t.grand, carpet: p.carpet, updated: Date.now(), city: p.site?.city || '' };
  const i = ST.idx.findIndex(x => x.id === p.id);
  if (i < 0) ST.idx.unshift(s); else ST.idx[i] = s;
  saveIdx();
}
async function loadProject(id) {
  if (ST.P[id]) return ST.P[id];
  const p = await Store.get('p_' + id);
  if (p) { migrateProject(p); ST.P[id] = p; }
  return p;
}
function migrateProject(p) {
  p.rooms ||= []; p.lines ||= []; p.versions ||= []; p.tasks ||= []; p.notes ||= []; p.follow ||= []; p.pay ||= { stages: [], rec: [] };
  p.disc ||= { type: 'pct', v: 0 }; p.taxOv ||= {}; p.feeOv ||= {}; p.chOv ||= {}; p.secLump ||= {}; p.site ||= {}; p.client ||= {}; p.wg ||= [];
}
function deepMerge(base, over) {
  if (!over || typeof over !== 'object' || Array.isArray(over)) return over ?? base;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const k of Object.keys(over)) out[k] = (base && typeof base[k] === 'object' && !Array.isArray(base[k]) && base[k] !== null) ? deepMerge(base[k], over[k]) : over[k];
  return out;
}

/* dialogs and toasts (browser alert and confirm are blocked in this frame) */
function dialog(html, { wide, onOpen } = {}) {
  return new Promise(res => {
    const root = $('#dlgRoot');
    const w = document.createElement('div'); w.className = 'dlg';
    w.innerHTML = `<div role="dialog" aria-modal="true" style="${wide ? 'max-width:1000px' : ''}">${html}</div>`;
    root.appendChild(w);
    const close = v => { w.remove(); document.removeEventListener('keydown', key); res(v); };
    const key = e => { if (e.key === 'Escape') close(null); };
    document.addEventListener('keydown', key);
    w.addEventListener('click', e => { if (e.target === w) close(null); const b = e.target.closest('[data-close]'); if (b) close(b.dataset.close === 'ok' ? collect(w) : null); });
    w.addEventListener('submit', e => { e.preventDefault(); close(collect(w)); });
    const first = w.querySelector('input,select,textarea'); if (first) setTimeout(() => first.focus(), 30);
    onOpen && onOpen(w, close);
  });
}
function collect(w) {
  const o = {};
  $$('[name]', w).forEach(el => { o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
  return o;
}
async function confirmBox(msg, ok = 'Yes, go ahead', danger) {
  const r = await dialog(`<p style="font-size:16px;margin-top:0">${esc(msg)}</p><div class="acts"><button class="btn" data-close="x">Cancel</button><button class="btn p ${danger ? 'd' : ''}" data-close="ok" style="${danger ? 'background:var(--bad);border-color:var(--bad);color:#fff' : ''}">${esc(ok)}</button></div>`);
  return !!r;
}
function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status');
  document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
}
async function download(filename, data, mime = 'text/html') {
  try {
    const dl = window.claude ? await claude.use('downloads') : null;
    if (dl) { await dl.save({ filename, data }); return true; }
  } catch (e) { if (e?.code !== 'cancelled') console.warn(e); return false; }
  try { // local fallback for testing outside Claude
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: mime })); a.download = filename; a.click(); return true;
  } catch { toast('Downloads are not available here'); return false; }
}
async function copyText(t) { try { await navigator.clipboard.writeText(t); toast('Copied'); } catch { toast('Copy was blocked. Select the text and copy it.'); } }
const fld = (label, name, val, attrs = '') => `<label class="f"><span>${label}</span><input name="${name}" value="${esc(val)}" ${attrs}></label>`;
const sel = (label, name, val, opts, attrs = '') => `<label class="f"><span>${label}</span><select name="${name}" ${attrs}>${opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(t)}</option>`; }).join('')}</select></label>`;
const area = (label, name, val, attrs = '') => `<label class="f"><span>${label}</span><textarea name="${name}" ${attrs}>${esc(val)}</textarea></label>`;
