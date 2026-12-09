/* views 3: today, leads, projects */
const PRESETS = {
  '1 BHK': ['Living room', 'Kitchen', 'Master bedroom', 'Common bathroom', 'Balcony'],
  '2 BHK': ['Foyer', 'Living room', 'Dining', 'Kitchen', 'Master bedroom', 'Bedroom', 'Master bathroom', 'Common bathroom', 'Balcony'],
  '3 BHK': ['Foyer', 'Living room', 'Dining', 'Kitchen', 'Utility', 'Master bedroom', 'Bedroom', 'Kids bedroom', 'Master bathroom', 'Common bathroom', 'Pooja room', 'Balcony'],
  '4 BHK': ['Foyer', 'Living room', 'Dining', 'Kitchen', 'Utility', 'Master bedroom', 'Bedroom', 'Kids bedroom', 'Guest bedroom', 'Study', 'Master bathroom', 'Common bathroom', 'Powder room', 'Pooja room', 'Balcony', 'Passage'],
  'Single room': ['Living room'], 'Blank': []
};
function newRoom(type, name) {
  const d = D.rooms.find(r => r[0] === type) || ['Room', 10, 10, 10];
  const r = { id: uid(), name: name || type, type, L: d[1], W: d[2], H: d[3], fc: '', run: '', void: 0, est: true, op: [] };
  if (/bath|powder/i.test(type)) r.op.push({ k: 'door', w: 2.5, h: 7, n: 1, ext: false });
  else if (type !== 'Balcony' && type !== 'Passage') r.op.push({ k: 'door', w: 3, h: 7, n: 1, ext: false });
  if (!/pooja|passage|powder|utility/i.test(type)) r.op.push({ k: 'window', w: /bath/i.test(type) ? 2 : 5, h: /bath/i.test(type) ? 2 : 4, n: 1, ext: true });
  return r;
}
function allProjects() { return ST.idx.map(s => ST.P[s.id]).filter(Boolean); }

/* Today */
function viewToday() {
  const t0 = today(), soon = addDays(t0, 7);
  const items = [];
  ST.crm.leads.forEach(l => { if (l.next && l.next <= t0 && !['Won', 'Lost'].includes(l.stage)) items.push({ d: l.next, k: 'Follow up', t: `${l.name}${l.phone ? ' · ' + l.phone : ''}`, s: l.stage, go: `lead:${l.id}` }); });
  for (const p of allProjects()) {
    p.follow.forEach(f => { if (!f.done && f.due <= t0) items.push({ d: f.due, k: 'Follow up', t: `${p.name}: ${f.t}`, go: `#p-${p.id}-notes` }); });
    p.tasks.forEach(x => { if (!x.done && x.due && x.due <= t0) items.push({ d: x.due, k: 'Task', t: `${p.name}: ${x.t}`, s: x.who, go: `#p-${p.id}-tasks` }); });
    const tot = payBase(p);
    p.pay.stages.forEach(s => { const due = tot * num(s.p) / 100; const got = paidFor(p, s.id); if (s.due && s.due <= soon && got < due - 1) items.push({ d: s.due, k: 'Payment', t: `${p.name}: ${s.n}, ${money(due - got)} due`, go: `#p-${p.id}-pay` }); });
    const lv = p.versions[p.versions.length - 1]; if (lv && lv.sent && !lv.approved && lv.sent <= addDays(t0, -3)) items.push({ d: lv.sent, k: 'Quote waiting', t: `${p.name}: version ${lv.n} sent ${fmtDate(lv.sent)}, no answer yet`, go: `#p-${p.id}-versions` });
  }
  items.sort((a, b) => a.d.localeCompare(b.d));
  const n = $('#todayN'); n.hidden = !items.length; n.textContent = items.length;
  const open = ST.crm.leads.filter(l => !['Won', 'Lost'].includes(l.stage));
  const pipe = open.reduce((s, l) => s + num(l.budget), 0);
  const month = t0.slice(0, 7); let coll = 0; allProjects().forEach(p => p.pay.rec.forEach(r => { if (r.at?.startsWith(month)) coll += num(r.amt); }));
  const active = ST.idx.filter(s => !['Closed'].includes(s.status)).length;
  $('#view').innerHTML = `<div class="top"><div><h1>${esc(greet())}</h1><p class="sub">${fmtDate(t0)} · ${items.length ? items.length + ' things need you' : 'Nothing is overdue'}</p></div><span class="sp"></span><button class="btn" id="tNewLead">+ Lead</button><button class="btn p" id="tNewProj">+ Project</button></div>
  <div class="grid g4" style="margin-bottom:18px">${[['Open leads', open.length], ['Pipeline (budgets)', money(pipe)], ['Active projects', active], ['Collected this month', money(coll)]].map(([l, v]) => `<div class="card soft stat"><div class="l">${l}</div><div class="v">${v}</div></div>`).join('')}</div>
  <div class="card"><h2>Due now</h2>${items.length ? `<table class="stack"><thead><tr><th>When</th><th>What</th><th>Detail</th><th></th></tr></thead><tbody>${items.map((x, i) => `<tr><td class="num">${x.d < t0 ? `<span class="tag bad">${fmtDate(x.d)}</span>` : fmtDate(x.d)}</td><td><span class="tag ${x.k === 'Payment' ? 'warn' : 'acc'}">${x.k}</span></td><td>${esc(x.t)}${x.s ? ` <span class="hint">· ${esc(x.s)}</span>` : ''}</td><td><button class="btn s" data-go="${esc(x.go)}">Open</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty">You are all caught up. New follow-ups, tasks and payment dates land here.</div>'}</div>
  ${!ST.idx.length && !ST.crm.leads.length ? `<div class="card soft" style="margin-top:16px"><h2>Getting started</h2><ol style="margin:0;padding-left:20px;line-height:2"><li><a href="#studio">Check your tax, design fee and brand</a> in Studio setup</li><li><a href="#prices">Set your prices</a>: quick setup, import, or as you quote</li><li>Create a project, pick the home size, and the quote builds itself room by room</li></ol><div class="row" style="margin-top:14px"><button class="btn p" id="demoProj">See it working with a sample project</button><span class="hint">Adds sample prices, one lead and one 3 BHK project. Delete them any time.</span></div></div>` : ''}`;
  $('#view').onclick = e => { const b = e.target.closest('[data-go]'); if (!b) return; const g = b.dataset.go; if (g.startsWith('lead:')) editLead(g.slice(5)); else location.hash = g; };
  $('#tNewLead').onclick = () => editLead(null);
  $('#tNewProj').onclick = () => newProject();
  const dp = $('#demoProj'); if (dp) dp.onclick = sampleProject;
}
function sampleProject() {
  const S = ST.settings;
  if (!Object.values(ST.lib.items).some(isPriced)) { seedDemo(); saveLib(); buildSearch(); }
  const lead = { id: uid(), name: 'Rohan Mehta (sample)', phone: '98110 00000', email: '', city: S.studio.city || 'Gurugram', type: 'Apartment', bhk: '3 BHK', carpet: 1450, budget: 2500000, source: S.sources[0], stage: 'Design', next: today(), log: [{ at: today(), t: 'Sample lead created to show how Kanvas works' }], created: today() };
  const p = { id: uid(), name: 'Mehta residence (sample)', client: { name: 'Rohan Mehta', phone: '98110 00000' }, site: { address: 'DLF Phase 5', city: lead.city, state: S.studio.state }, carpet: 1450, grade: 'P', mode: 'item', status: S.projStatus[0], created: today(), leadId: lead.id, rooms: [], lines: [] };
  migrateProject(p);
  const counts = {}, seen = {}; PRESETS['3 BHK'].forEach(t => counts[t] = (counts[t] || 0) + 1);
  for (const t of PRESETS['3 BHK']) { seen[t] = (seen[t] || 0) + 1; const r = newRoom(t, counts[t] > 1 ? `${t} ${seen[t]}` : t); p.rooms.push(r); applyTemplate(p, r); }
  const tpl = S.payTpl[0]; if (tpl) p.pay.stages = tpl.stages.map(s => ({ id: uid(), n: s.n, p: s.p, due: '' }));
  p.follow.push({ id: uid(), due: today(), t: 'Walk the client through the quote', done: false });
  lead.pid = p.id; ST.crm.leads.unshift(lead); saveCrm();
  ST.P[p.id] = p; saveProject(p);
  toast('Sample project ready. Try switching grades or adding an item.');
  location.hash = '#p-' + p.id + '-quote';
}
function greet() { const h = new Date().getHours(); return (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + (ST.settings.studio.name ? ', ' + ST.settings.studio.name : ''); }

/* Leads */
function viewLeads() {
  const S = ST.settings; const q = (UI.lq || '').toLowerCase();
  const L = ST.crm.leads.filter(l => !q || (l.name + ' ' + (l.phone || '') + ' ' + (l.city || '')).toLowerCase().includes(q));
  $('#view').innerHTML = `<div class="top"><div><h1>Leads</h1><p class="sub">${ST.crm.leads.length} leads. Set a follow-up date on each and it shows on Today.</p></div><span class="sp"></span><input type="search" id="lq" placeholder="Search name, phone, city" value="${esc(UI.lq || '')}" style="max-width:260px"><button class="btn p" id="nl">+ New lead</button></div>
  <div class="kan">${S.stages.map(st => { const ls = L.filter(l => l.stage === st); return `<div class="col"><div class="row"><b>${esc(st)}</b><span class="tag">${ls.length}</span><span class="hint" style="margin-left:auto">${money(ls.reduce((s, l) => s + num(l.budget), 0))}</span></div>
   ${ls.map(l => `<div class="lc" data-lead="${l.id}" tabindex="0"><b>${esc(l.name)}</b><div class="hint">${esc([l.bhk, l.city, l.source].filter(Boolean).join(' · '))}</div><div class="row" style="margin-top:6px;gap:6px">${l.budget ? `<span class="tag">${money(num(l.budget))}</span>` : ''}${l.next ? `<span class="tag ${l.next <= today() ? 'bad' : ''}">Follow up ${fmtDate(l.next)}</span>` : ''}${l.pid ? '<span class="tag ok">Project</span>' : ''}</div></div>`).join('')}</div>`; }).join('')}</div>`;
  $('#nl').onclick = () => editLead(null);
  const lq = $('#lq'); lq.oninput = () => { clearTimeout(lq._t); lq._t = setTimeout(() => { UI.lq = lq.value; viewLeads(); $('#lq').focus(); }, 250); };
  $('.kan').onclick = e => { const c = e.target.closest('[data-lead]'); if (c) editLead(c.dataset.lead); };
  $('.kan').onkeydown = e => { const c = e.target.closest('[data-lead]'); if (c && e.key === 'Enter') editLead(c.dataset.lead); };
}
async function editLead(id) {
  const S = ST.settings; const l = id ? ST.crm.leads.find(x => x.id === id) : { id: uid(), name: '', phone: '', email: '', city: S.studio.city, type: 'Apartment', bhk: '3 BHK', carpet: '', budget: '', source: S.sources[0], stage: S.stages[0], next: addDays(today(), 1), log: [], created: today() };
  if (!l) return;
  let act = null;
  const r = await dialog(`<form><h2>${id ? esc(l.name) : 'New lead'}</h2><div class="grid g3" style="margin-top:10px">
   ${fld('Name', 'name', l.name, 'required')}${fld('Phone', 'phone', l.phone, 'type="tel"')}${fld('Email', 'email', l.email, 'type="email"')}
   ${fld('City', 'city', l.city)}${sel('Property', 'type', l.type, ['Apartment', 'Villa', 'Independent house', 'Office', 'Retail', 'Restaurant', 'Other'])}${sel('Size', 'bhk', l.bhk, Object.keys(PRESETS))}
   ${fld('Carpet area (sq ft)', 'carpet', l.carpet, 'type="number" step="any"')}${fld('Budget', 'budget', l.budget, 'type="number" step="any"')}${sel('Source', 'source', l.source, S.sources)}
   ${sel('Stage', 'stage', l.stage, S.stages)}${fld('Next follow-up', 'next', l.next, 'type="date"')}${fld('Possession or start date', 'start', l.start || '', 'type="date"')}</div>
   <div style="margin-top:12px">${area('Add a note (call, visit, what they want)', 'note', '')}</div>
   ${l.log.length ? `<div class="card soft" style="margin-top:10px;max-height:180px;overflow:auto">${l.log.slice().reverse().map(x => `<div style="padding:4px 0"><span class="hint">${fmtDate(x.at)}</span> ${esc(x.t)}</div>`).join('')}</div>` : ''}
   <div class="acts">${id ? `<button type="button" class="btn d g" id="ldel" style="margin-right:auto">Delete</button>${l.pid ? '<button type="button" class="btn" id="lopen">Open project</button>' : '<button type="button" class="btn" id="lconv">Make it a project</button>'}` : ''}<button type="button" class="btn" data-close="x">Cancel</button><button class="btn p">Save</button></div></form>`,
    { wide: true, onOpen: (w, close) => { w.addEventListener('click', e => { if (['ldel', 'lconv', 'lopen'].includes(e.target.id)) { act = e.target.id; close(collect(w)); } }); } });
  if (act === 'ldel') { if (await confirmBox(`Delete the lead ${l.name}?`, 'Delete', true)) { ST.crm.leads = ST.crm.leads.filter(x => x.id !== l.id); saveCrm(); route(); } return; }
  if (!r) return;
  const oldStage = l.stage;
  Object.assign(l, { name: r.name || l.name, phone: r.phone, email: r.email, city: r.city, type: r.type, bhk: r.bhk, carpet: r.carpet, budget: r.budget, source: r.source, stage: r.stage, next: r.next, start: r.start });
  if (r.note?.trim()) l.log.push({ at: today(), t: r.note.trim() });
  if (oldStage !== l.stage && id) l.log.push({ at: today(), t: `Moved to ${l.stage}` });
  if (!id) { if (!l.name) return; ST.crm.leads.unshift(l); }
  saveCrm();
  if (act === 'lopen') { location.hash = '#p-' + l.pid + '-quote'; return; }
  if (act === 'lconv') { await newProject(l); return; }
  route();
}

/* Projects */
function viewProjects() {
  const S = ST.settings; const f = UI.psf || '';
  const list = ST.idx.filter(s => !f || s.status === f);
  $('#view').innerHTML = `<div class="top"><div><h1>Projects</h1><p class="sub">${ST.idx.length} projects</p></div><span class="sp"></span><button class="btn p" id="np">+ New project</button></div>
  <div class="chips" style="margin-bottom:12px"><button class="chip ${!f ? 'on' : ''}" data-ps="">All</button>${S.projStatus.map(s => `<button class="chip ${f === s ? 'on' : ''}" data-ps="${esc(s)}">${esc(s)} <span class="hint">${ST.idx.filter(x => x.status === s).length}</span></button>`).join('')}</div>
  ${list.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Project</th><th>Client</th><th>Status</th><th class="r">Carpet</th><th class="r">Current quote</th><th>Updated</th></tr></thead><tbody>${list.map(s => `<tr style="cursor:pointer" data-open="${s.id}"><td><a href="#p-${s.id}-quote"><b>${esc(s.name)}</b></a><div class="hint">${esc(s.city)}</div></td><td>${esc(s.client)}</td><td><span class="tag acc">${esc(s.status)}</span></td><td class="r">${qfmt(s.carpet)} sq ft</td><td class="r">${money(s.total)}</td><td class="hint">${new Date(s.updated).toLocaleDateString('en-IN')}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No projects yet</div>'}`;
  $('#np').onclick = () => newProject();
  $('#view').onclick = e => { const c = e.target.closest('[data-ps]'); if (c) { UI.psf = c.dataset.ps; viewProjects(); return; } const o = e.target.closest('[data-open]'); if (o && !e.target.closest('a')) location.hash = '#p-' + o.dataset.open + '-quote'; };
}
async function newProject(lead) {
  const S = ST.settings;
  const r = await dialog(`<form><h2>New project</h2>
   <div class="grid g3" style="margin-top:12px">${fld('Project name', 'name', lead ? lead.name + ' residence' : '', 'required placeholder="e.g. Mehta, 3 BHK, DLF Phase 5"')}${fld('Client name', 'cname', lead?.name || '')}${fld('Client phone', 'cphone', lead?.phone || '', 'type="tel"')}
   ${fld('Client email', 'cemail', lead?.email || '', 'type="email"')}${fld('Site address', 'addr', '')}${fld('City', 'city', lead?.city || S.studio.city)}
   ${sel('Site state (decides CGST/SGST or IGST)', 'state', S.studio.state, STATES)}${sel('Rooms to start with', 'preset', lead?.bhk || '3 BHK', Object.keys(PRESETS))}${fld('Carpet area (sq ft)', 'carpet', lead?.carpet || '', 'type="number" step="any" placeholder="Leave blank to use room areas"')}
   ${sel('Grade', 'grade', S.pkg.defaultGrade, grades().map(g => [g, gname(g)]))}${sel('Price the client sees', 'mode', 'item', [['item', 'Itemised'], ['sqft', 'Package per sq ft']])}${sel('Payment schedule', 'tpl', S.payTpl[0]?.id, S.payTpl.map(t => [t.id, t.name]))}</div>
   <div class="acts"><button type="button" class="btn" data-close="x">Cancel</button><button class="btn p">Create project</button></div></form>`, { wide: true });
  if (!r) return;
  const p = { id: uid(), name: r.name, client: { name: r.cname, phone: r.cphone, email: r.cemail }, site: { address: r.addr, city: r.city, state: r.state }, carpet: r.carpet ? num(r.carpet) : '', grade: r.grade, mode: r.mode, status: S.projStatus[0], created: today(), leadId: lead?.id || '', rooms: [], lines: [] };
  migrateProject(p);
  const counts = {};
  for (const t of PRESETS[r.preset] || []) { counts[t] = (counts[t] || 0) + 1; }
  const seen = {};
  for (const t of PRESETS[r.preset] || []) { seen[t] = (seen[t] || 0) + 1; const room = newRoom(t, counts[t] > 1 ? `${t} ${seen[t]}` : t); p.rooms.push(room); }
  const tpl = S.payTpl.find(t => t.id === r.tpl); if (tpl) p.pay.stages = tpl.stages.map(s => ({ id: uid(), n: s.n, p: s.p, due: '' }));
  p.follow.push({ id: uid(), due: addDays(today(), 2), t: 'Send the first quote', done: false });
  ST.P[p.id] = p; saveProject(p);
  if (lead) { lead.pid = p.id; lead.stage = S.stages.includes('Design') ? 'Design' : lead.stage; lead.log.push({ at: today(), t: 'Project created' }); saveCrm(); }
  location.hash = '#p-' + p.id + '-quote';
}

/* one project */
const PTABS = [['quote', 'Quote'], ['rooms', 'Rooms and sizes'], ['setup', 'Client and commercials'], ['versions', 'Versions'], ['doc', 'Proposal'], ['tasks', 'Tasks'], ['pay', 'Payments'], ['notes', 'Notes and follow-ups']];
async function viewProject(id, tab) {
  const p = await loadProject(id);
  if (!p) { $('#view').innerHTML = '<div class="empty">This project was not found. <a href="#projects">Back to projects</a></div>'; return; }
  tab ||= 'quote';
  const t = projectTotals(p);
  const av = p.versions.find(v => v.n === p.approvedV);
  $('#view').innerHTML = `<div class="top"><div><p class="sub"><a href="#projects">Projects</a></p><h1>${esc(p.name)}</h1><p class="sub">${esc([p.client.name, p.site.city, qfmt(t.carpet) + ' sq ft', gname(p.grade)].filter(Boolean).join(' · '))}</p></div><span class="sp"></span>
   <select id="pstat" style="width:auto">${ST.settings.projStatus.map(s => `<option ${s === p.status ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
   <div style="text-align:right"><div class="hint">${av ? 'Approved v' + av.n + ' ' + money(av.t.grand) + ' · now' : 'Current total'}</div><div class="big">${money(t.grand)}</div></div></div>
  <div class="tabs">${PTABS.map(([k, n]) => `<button data-pt="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div><div id="ppane"></div>`;
  $('.tabs').onclick = e => { const b = e.target.closest('[data-pt]'); if (b) location.hash = `#p-${p.id}-${b.dataset.pt}`; };
  $('#pstat').onchange = e => { p.status = e.target.value; saveProject(p); toast('Status: ' + p.status); };
  ({ quote: tabQuote, rooms: tabRooms, setup: tabSetup, versions: tabVersions, doc: tabDoc, tasks: tabTasks, pay: tabPay, notes: tabNotes })[tab](p, $('#ppane'));
}
function keepFocus(fn) {
  const a = document.activeElement; let key = null;
  if (a && a !== document.body) key = [...a.attributes].filter(x => x.name.startsWith('data-') || x.name === 'id').map(x => `[${x.name}="${CSS.escape(x.value)}"]`).join('');
  fn();
  if (key) { const n = document.querySelector(key); if (n) { n.focus(); if (n.select && n.tagName === 'INPUT' && n.type !== 'checkbox') n.select(); } }
}
function refreshHead(p) { const t = projectTotals(p); const b = $('.top .big'); if (b) b.textContent = money(t.grand); const m = $$('.top .sub')[1]; if (m) m.textContent = [p.client.name, p.site.city, qfmt(t.carpet) + ' sq ft', gname(p.grade)].filter(Boolean).join(' · '); }

/* quote editor */
const moneyShort = n => { const a = Math.abs(n), c = ST.settings.money.cur ?? '₹'; if (c === '₹' && a >= 1e7) return c + r2(n / 1e7) + ' Cr'; if (c === '₹' && a >= 1e5) return c + r2(n / 1e5) + ' L'; return money(n); };
function gradeTotal(p, g) { const q = { ...p, lines: clone(p.lines) }; setGrade(q, g); return projectTotals(q).grand; }
const ROOM_TYPES = () => ['Other', ...D.rooms.map(r => r[0])];
const wgOf = (p, room) => (p.wg || []).filter(g => (g.room || '') === (room || ''));
const placeName = (p, l) => { const r = p.rooms.find(x => x.id === l.room); const g = (p.wg || []).find(x => x.id === l.wg); return (r ? r.name : 'Whole home') + (g ? ' › ' + g.name : ''); };
function placeOpts(p, cur, extra = true) {
  const o = [];
  for (const r of [{ id: '', name: 'Whole home' }, ...p.rooms]) {
    o.push([r.id + '|', r.name]);
    for (const g of wgOf(p, r.id)) o.push([r.id + '|' + g.id, '   ' + r.name + ' › ' + g.name]);
  }
  if (extra) o.push(['__room', '+ New room…'], ['__grp', '+ New group…']);
  return o.map(([a, b]) => `<option value="${esc(a)}" ${a === cur ? 'selected' : ''}>${esc(b)}</option>`).join('');
}
async function newRoomDialog(p) {
  const r = await dialog(`<form><h2>New room</h2><div class="grid g2" style="margin-top:10px">${fld('Name', 'name', '', 'required placeholder="e.g. Bajaj guest room"')}${sel('Type', 'type', 'Other', ROOM_TYPES())}</div><div class="acts"><button type="button" class="btn" data-close="x">Cancel</button><button class="btn p">Add room</button></div></form>`);
  if (!r || !r.name.trim()) return null;
  const room = newRoom(r.type === 'Other' ? r.name.trim() : r.type, r.name.trim()); p.rooms.push(room); return room;
}
async function newGroupDialog(p, room) {
  const r = await dialog(`<form><h2>New group</h2><div class="grid g2" style="margin-top:10px">${fld('Name', 'name', '', 'required placeholder="e.g. Console wall"')}${sel('In', 'room', room || '', [['', 'Whole home'], ...p.rooms.map(x => [x.id, x.name])])}</div><div class="acts"><button type="button" class="btn" data-close="x">Cancel</button><button class="btn p">Add group</button></div></form>`);
  if (!r || !r.name.trim()) return null;
  const g = { id: uid(), room: r.room, name: r.name.trim() }; (p.wg ||= []).push(g); return g;
}
async function suggestDialog(p, room) {
  const tpl = (TPL[room.type] || []).map(t => ({ t, it: getItem(t.code) })).filter(x => x.it);
  if (!tpl.length) { toast('No suggestions for this room type'); return false; }
  const r = await dialog(`<form><div class="row"><h2 style="margin:0;flex:1">${esc(room.name)}</h2><button type="button" class="btn s g" id="sgAll">Select all</button><button type="button" class="btn s g" id="sgNone">Deselect all</button></div>
   <div class="scroll" style="max-height:60vh;margin-top:10px"><table><tbody>${tpl.map(({ t, it }, i) => { const v = it.vars[pickVar(it, p.grade)]; return `<tr><td style="width:30px"><input type="checkbox" name="s${i}"></td><td><b>${esc(it.name)}</b><div class="hint">${esc(v?.n || '')}</div></td><td class="hint">${esc(catOf(it.cat).n)}</td><td class="r">${v?.rate != null ? money(v.rate) + ' / ' + esc(it.unit) : ''}</td></tr>`; }).join('')}</tbody></table></div>
   <div class="acts"><button type="button" class="btn" data-close="x">Cancel</button><button class="btn p">Add selected</button></div></form>`, { wide: true, onOpen: w => {
    $('#sgAll', w).onclick = () => $$('input[type=checkbox]', w).forEach(c => c.checked = true);
    $('#sgNone', w).onclick = () => $$('input[type=checkbox]', w).forEach(c => c.checked = false);
  } });
  if (!r) return false;
  let n = 0; tpl.forEach(({ t, it }, i) => { if (r['s' + i]) { p.lines.push(makeLine(it, room.id, p, t.rule, true)); n++; } });
  if (n) toast(`Added ${n} item${n > 1 ? 's' : ''} to ${room.name}`);
  return n > 0;
}
function quoteLedger(p, t) {
  const e = eff(p); const S = ST.settings;
  const ln = (a, b, cls = '') => `<div class="ln ${cls}"><span>${a}</span><span>${b}</span></div>`;
  const chk = (attr, on) => `<input type="checkbox" ${attr} ${on ? 'checked' : ''}>`;
  const feeOn = e.fee.mode !== 'none';
  const showFee = S.fee.mode !== 'none' || p.feeOv.mode;
  const rev = t.rev || 0; const profit = rev - t.cost; const ms = marginState(t);
  return `<div class="card"><h3>Totals</h3>
   ${p.mode === 'sqft' ? ln(`${qfmt(t.carpet)} sq ft × ${money(t.pkgRate)}`, money(t.sub)) : ln('Work', money(t.sub))}
   <div class="ln"><span class="row" style="gap:6px">Discount <input type="number" step="any" id="dv" value="${esc(p.disc.v || '')}" style="width:76px;min-height:30px;padding:2px 6px"><select id="dt" style="width:auto;min-height:30px;padding:2px 6px"><option value="pct" ${p.disc.type === 'pct' ? 'selected' : ''}>%</option><option value="amt" ${p.disc.type === 'amt' ? 'selected' : ''}>${esc(S.money.cur)}</option></select></span><span>${t.disc ? '−' + money(t.disc) : ''}</span></div>
   ${e.charges.map(c => { const a = t.charges.find(x => x.id === c.id); return `<label class="ln chg ${c.on ? '' : 'offc'}"><span class="row" style="gap:8px">${chk(`data-chon="${c.id}"`, c.on)}${esc(c.name)}</span><span>${c.on && a ? money(a.amt) : ''}</span></label>`; }).join('')}
   ${showFee ? `<label class="ln chg ${feeOn ? '' : 'offc'}"><span class="row" style="gap:8px">${chk('id="feeon"', feeOn)}${esc(e.fee.label)}</span><span>${!feeOn ? '' : e.fee.mode === 'in_rates' ? 'in rates' : money(t.fee.amt)}</span></label>` : ''}
   <button type="button" class="btn s g" id="chq" style="padding-left:0">+ Charge</button>
   ${t.tax.on ? t.taxLines.map(x => ln(esc(x.label) + (t.tax.inclusive ? ' (incl.)' : ''), money(x.tax))).join('') : ln('Tax', '<a href="#p-' + p.id + '-setup">off</a>')}
   ${t.roundOff ? ln('Round off', money(t.roundOff, 2)) : ''}${ln('Total', money(t.grand), 'tot')}
   ${ln('<span class="hint">Per sq ft</span>', `<span class="hint">${money(t.perSqft)}</span>`)}
   <div class="intl"><div class="ln"><span class="hint">Internal</span><span class="tag">not on proposal</span></div>
    ${ln('Your cost', money(t.cost))}${ln('Profit', money(profit))}
    <div class="ln"><span>Margin</span><b class="num" style="color:var(--${ms.cls || 'ok'})">${(t.margin * 100).toFixed(1)}%</b></div><div class="bar"><i style="width:${Math.max(0, Math.min(100, t.margin / .4 * 100))}%;background:var(--${ms.cls || 'ok'})"></i></div>
    ${S.margin.warn && ms.cls && ms.cls !== 'ok' ? `<div class="hint" style="margin-top:6px;color:var(--${ms.cls})">${esc(ms.msg)}</div>` : ''}</div>
   <div class="grid" style="margin-top:14px"><button class="btn p" id="savev">Save as version ${p.versions.length + 1}</button><a class="btn" href="#p-${p.id}-doc" style="justify-content:center;text-decoration:none">Proposal</a></div></div>`;
}
function tabQuote(p, el) {
  const S = ST.settings; const t = projectTotals(p); const gb = UI.qgb || S.quote.groupBy;
  p.wg ||= [];
  const ms = marginState(t); const av = p.versions.find(v => v.n === p.approvedV);
  let co = '';
  if (av) { const d = diffLines(av.lines, snapshotLines(p)); if (d.length) co = `<div class="note" style="margin-bottom:12px">${d.length} changes since approved v${av.n}: ${t.grand - av.t.grand >= 0 ? '+' : '−'}${money(Math.abs(t.grand - av.t.grand))}</div>`; }
  if (!UI.qto || !(UI.qto === '|' || UI.qto.startsWith('|') || p.rooms.some(r => UI.qto.startsWith(r.id + '|')))) UI.qto = '|';
  const allChk = (key, ls) => { const on = ls.filter(l => l.on).length; return `<input type="checkbox" data-gall="${key}" ${ls.length && on === ls.length ? 'checked' : ''} ${on && on < ls.length ? 'data-ind="1"' : ''} ${ls.length ? '' : 'disabled'} aria-label="Select all">`; };
  const sum = ls => ls.filter(l => l.on).reduce((s, l) => s + t.calc[l.id].amt, 0);
  const specSel = (l, it) => {
    const vs = it.vars; if (vs.length < 2) return `<div class="hint">${esc(l.spec)}</div>`;
    const opt = (v, i) => `<option value="${i}" ${i === l.vi ? 'selected' : ''}>${esc(v.n)}${v.rate != null ? ' · ' + money(v.rate) : ''}</option>`;
    const tagged = grades().filter(g => vs.some(v => v.g === g)); const other = vs.map((v, i) => [v, i]).filter(([v]) => !v.g || !gname(v.g));
    const body = tagged.length ? tagged.map(g => `<optgroup label="${esc(gname(g))}">${vs.map((v, i) => v.g === g ? opt(v, i) : '').join('')}</optgroup>`).join('') + (other.length ? `<optgroup label="Other">${other.map(([v, i]) => opt(v, i)).join('')}</optgroup>` : '') : vs.map(opt).join('');
    return `<select data-l="${l.id}" data-k="vi" aria-label="Specification">${body}</select>`;
  };
  const cols = gb === 'section' ? 8 : 7;
  const lineRow = l => {
    const c = t.calc[l.id]; const it = getItem(l.code);
    const libRate = it?.vars[l.vi]?.rate; const g = it?.vars[l.vi]?.g;
    return `<tr class="${l.on ? '' : 'off'}"><td><input type="checkbox" data-l="${l.id}" data-k="on" ${l.on ? 'checked' : ''} aria-label="Include"></td>
    <td class="nm"><b>${esc(l.name)}${g && g !== p.grade && gname(g) ? ` <span class="tag acc">${esc(gname(g))}</span>` : ''}</b>${it ? specSel(l, it) : `<div class="hint">${esc(l.spec)}</div>`}${l.note ? `<div class="hint">${esc(l.note)}</div>` : ''}</td>
    ${gb === 'section' ? `<td><select data-l="${l.id}" data-k="place" aria-label="Room">${placeOpts(p, (l.room || '') + '|' + (l.wg || ''), false)}</select></td>` : ''}
    <td class="r"><input class="q" type="number" step="any" data-l="${l.id}" data-k="qty" value="${c.qty}" aria-label="Quantity">${l.auto ? `<div class="auto" title="${esc(c.how)}">auto</div>` : (l.rule ? `<button class="btn s g" data-l="${l.id}" data-act="auto" title="Use the measured quantity">↺ auto</button>` : '')}</td>
    <td>${esc(l.unit)}</td>
    <td class="r"><input class="rt" type="number" step="any" data-l="${l.id}" data-k="rate" value="${l.rate ?? ''}" placeholder="Rate" style="${l.rate == null ? 'border-color:var(--warn)' : ''}" aria-label="Rate">${l.rate != null && num(l.rate) !== num(libRate) && it ? `<button class="btn s g" data-l="${l.id}" data-act="saverate" title="Save this rate to your price list">save rate</button>` : ''}</td>
    <td class="r">${c.priced ? money(c.amt) : '<span class="tag warn">no rate</span>'}</td>
    <td><button class="btn s g" data-l="${l.id}" data-act="more" aria-label="More">⋯</button></td></tr>`;
  };
  const subRow = (title, key, ls, extra = '') => `<tr class="subh"><td>${key ? allChk(key, ls) : ''}</td><td colspan="${cols - 3}">${title}</td><td class="r">${ls.length ? money(sum(ls)) : ''}</td><td>${extra}</td></tr>`;
  const thead = `<thead><tr><th></th><th>Item</th>${gb === 'section' ? '<th>Room</th>' : ''}<th class="r">Qty</th><th>Unit</th><th class="r">Rate</th><th class="r">Amount</th><th></th></tr></thead>`;
  let body = '';
  if (gb === 'room') {
    for (const r of [{ id: '', name: 'Whole home' }, ...p.rooms]) {
      const ls = p.lines.filter(l => (l.room || '') === r.id); const gs = wgOf(p, r.id);
      const loose = ls.filter(l => !l.wg || !gs.some(g => g.id === l.wg));
      let rows = '';
      if (!r.id) { const m = {}; loose.forEach(l => (m[l.sec] ||= []).push(l)); Object.keys(m).sort((a, b) => catOf(a).s.localeCompare(catOf(b).s, undefined, { numeric: true })).forEach(k => { if (Object.keys(m).length > 1 || gs.length) rows += subRow(`<span class="sgn">${esc(catOf(k).n)}</span>`, 'sec0:' + k, m[k]); rows += m[k].map(lineRow).join(''); }); }
      else { if (loose.length && gs.length) rows += subRow('<span class="sgn hint">Room items</span>', '', loose); rows += loose.map(lineRow).join(''); }
      for (const g of gs) { const gl = ls.filter(l => l.wg === g.id); rows += subRow(`<input class="sgn" data-wgname="${g.id}" value="${esc(g.name)}" aria-label="Group name">`, 'wg:' + g.id, gl, `<button class="btn s g d" data-wgdel="${g.id}" aria-label="Remove group">✕</button>`); rows += gl.map(lineRow).join(''); if (!gl.length) rows += `<tr><td></td><td colspan="${cols - 1}"><button class="btn s g" data-to="${r.id}|${g.id}">+ Add to ${esc(g.name)}</button></td></tr>`; }
      const off = ls.some(l => !l.on);
      body += `<section class="rm"><div class="grp">${allChk('room:' + r.id, ls)}${r.id ? `<input class="gname" data-rname="${r.id}" value="${esc(r.name)}" aria-label="Room name">` : `<h3>Whole home</h3>`}
        <span class="hint">${ls.filter(l => l.on).length}/${ls.length} · ${money(sum(ls))}${r.id ? ' · ' + qfmt(fa(r)) + ' sq ft' : ''}</span><span class="sp" style="flex:1"></span>
        <button class="btn s g" data-to="${r.id}|">+ Item</button><button class="btn s g" data-addgrp="${r.id}">+ Group</button>${r.id && TPL[r.type] ? `<button class="btn s g" data-sugg="${r.id}">Suggestions</button>` : ''}${off ? `<button class="btn s g" data-prune="${r.id}">Remove unticked</button>` : ''}</div>
        ${rows ? `<div class="scroll"><table class="qt byroom">${thead}<tbody>${rows}</tbody></table></div>` : ''}</section>`;
    }
    body += `<button class="btn" id="addRoomQ" style="margin-top:16px">+ Add room</button>`;
  } else {
    const m = {}; p.lines.forEach(l => (m[l.sec] ||= []).push(l));
    for (const k of Object.keys(m).sort((a, b) => catOf(a).s.localeCompare(catOf(b).s, undefined, { numeric: true }))) {
      const ls = m[k]; const sec = t.secs.find(s => s.key === k);
      body += `<section class="rm"><div class="grp">${allChk('sec:' + k, ls)}<h3>${esc(catOf(k).n)}</h3><span class="hint">${ls.filter(l => l.on).length}/${ls.length} · ${money(sum(ls))}</span><span class="sp" style="flex:1"></span>
        ${sec ? `<label class="hint row" style="gap:6px">Lump sum <input type="number" step="any" data-lump="${k}" value="${esc(p.secLump[k] ?? '')}" placeholder="itemised" style="width:120px;min-height:32px"></label>` : ''}</div>
        <div class="scroll"><table class="qt bysec">${thead}<tbody>${ls.map(lineRow).join('')}</tbody></table></div></section>`;
    }
    if (!p.lines.length) body = '<div class="empty">No items yet</div>';
  }
  el.innerHTML = `${co}<div class="qwrap"><div>
   <div class="row qctl" style="margin-bottom:12px">
    <div class="chips" role="group" aria-label="Grade">${grades().map(g => `<button class="chip ${p.grade === g ? 'on' : ''}" data-grade="${g}" title="Apply ${esc(gname(g))} to every line not set by hand">${esc(gname(g))} <span class="cv">${moneyShort(gradeTotal(p, g))}</span></button>`).join('')}</div>
    <div class="chips" role="group" aria-label="Pricing">${[['item', 'Itemised'], ['sqft', 'Per sq ft']].map(([k, n]) => `<button class="chip ${p.mode === k ? 'on' : ''}" data-mode="${k}">${n}</button>`).join('')}</div>
    <div class="chips" role="group" aria-label="Group by">${[['room', 'By room'], ['section', 'By category']].map(([k, n]) => `<button class="chip ${gb === k ? 'on' : ''}" data-gb="${k}">${n}</button>`).join('')}</div>
   </div>
   <div class="card soft addbar"><div class="row"><div class="ac" style="flex:1;min-width:240px"><input id="addq" type="search" placeholder="Add an item, material or finish" autocomplete="off"><div class="acl" id="acl" hidden></div></div>
    <select id="addto" style="width:auto;max-width:260px" aria-label="Add to">${placeOpts(p, UI.qto)}</select><button class="btn" id="addfree">+ Custom line</button></div>
    ${t.unpriced ? `<p class="hint" style="margin:8px 0 0">${t.unpriced} line${t.unpriced > 1 ? 's' : ''} without a rate</p>` : ''}</div>
   ${body}
  </div>
  <button class="mtot btn" id="mtot" type="button">Total <b>${money(t.grand)}</b><span>details</span></button><aside class="ledger" id="ledger">${quoteLedger(p, t)}</aside></div>`;
  $$('[data-ind]', el).forEach(c => c.indeterminate = true);
  const rerender = () => keepFocus(() => { tabQuote(p, el); refreshHead(p); });
  const commit = () => { saveProject(p); rerender(); };
  const target = () => { const [r, g] = (UI.qto || '|').split('|'); return { room: r || '', wg: g || '' }; };
  const linesFor = key => { const [k, v] = key.split(/:(.*)/s); if (k === 'room') return p.lines.filter(l => (l.room || '') === v); if (k === 'wg') return p.lines.filter(l => l.wg === v); if (k === 'sec') return p.lines.filter(l => l.sec === v); if (k === 'sec0') { const gs = wgOf(p, ''); return p.lines.filter(l => !l.room && l.sec === v && (!l.wg || !gs.some(g => g.id === l.wg))); } return []; };
  el.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.grade) { setGrade(p, b.dataset.grade); commit(); }
    else if (b.dataset.mode) { p.mode = b.dataset.mode; commit(); }
    else if (b.dataset.gb) { UI.qgb = b.dataset.gb; rerender(); }
    else if (b.dataset.to != null) { UI.qto = b.dataset.to; rerender(); const q = $('#addq'); q.scrollIntoView({ block: 'center' }); q.focus(); }
    else if (b.dataset.addgrp != null) { const g = await newGroupDialog(p, b.dataset.addgrp); if (g) { UI.qto = g.room + '|' + g.id; commit(); } }
    else if (b.dataset.sugg) { if (await suggestDialog(p, p.rooms.find(x => x.id === b.dataset.sugg))) commit(); }
    else if (b.dataset.prune != null) { const ls = p.lines.filter(l => (l.room || '') === b.dataset.prune && !l.on); if (!await confirmBox(`Remove ${ls.length} unticked line${ls.length > 1 ? 's' : ''}?`, 'Remove', true)) return; p.lines = p.lines.filter(l => !ls.includes(l)); commit(); }
    else if (b.dataset.wgdel) { const g = p.wg.find(x => x.id === b.dataset.wgdel); const n = p.lines.filter(l => l.wg === g.id).length; if (n && !await confirmBox(`Remove the group "${g.name}"? Its ${n} line${n > 1 ? 's stay' : ' stays'} in the room.`, 'Remove group')) return; p.lines.forEach(l => { if (l.wg === g.id) l.wg = ''; }); p.wg = p.wg.filter(x => x !== g); commit(); }
    else if (b.id === 'addRoomQ') { const r = await newRoomDialog(p); if (r) { UI.qto = r.id + '|'; commit(); } }
    else if (b.id === 'chq') { const r = await dialog(`<form><h2>Charge on this project</h2><div class="grid g3" style="margin-top:10px">${fld('Name', 'name', '', 'required')}${sel('How', 'mode', 'fixed', [['fixed', 'Fixed amount'], ['percent', '% of work'], ['per_sqft', 'Per sq ft']])}${fld('Value', 'value', '', 'type="number" step="any" required')}</div><label class="c" style="margin-top:10px"><input type="checkbox" name="taxable" checked> Taxable</label><div class="acts"><button type="button" class="btn" data-close="x">Cancel</button><button class="btn p">Add</button></div></form>`); if (!r) return; (p.extraCh ||= []).push({ id: uid(), name: r.name, mode: r.mode, value: num(r.value), on: true, taxable: r.taxable }); commit(); }
    else if (b.id === 'savev') saveVersion(p);
    else if (b.id === 'mtot') $('#ledger').scrollIntoView({ behavior: 'smooth' });
    else if (b.id === 'addfree') {
      const tg = target(); const room = p.rooms.find(x => x.id === tg.room);
      const r = await dialog(`<form><h2>Custom line</h2><div class="grid g3" style="margin-top:10px">${fld('Item', 'name', '', 'required')}${fld('Specification', 'spec', '')}${sel('Category', 'cat', 'DCR', allCats().map(c => [c.c, c.n]))}
        ${sel('Quantity', 'qm', 'n', [['n', 'Enter quantity'], ['carpet', 'Carpet area of the project'], ...(room ? [['floor', 'Floor area of ' + room.name]] : [])])}${fld('Quantity', 'qty', 1, 'type="number" step="any"')}<label class="f"><span>Unit</span><input name="unit" value="nos" list="ul2"></label>
        ${fld('Rate', 'rate', '', 'type="number" step="any"')}${sel('Add to', 'to', UI.qto, [...[{ id: '', name: 'Whole home' }, ...p.rooms].flatMap(x => [[x.id + '|', x.name], ...wgOf(p, x.id).map(g => [x.id + '|' + g.id, x.name + ' › ' + g.name])])])}</div>
        <datalist id="ul2">${D.units.map(u => `<option>${esc(u)}</option>`).join('')}</datalist><label class="c" style="margin-top:10px"><input type="checkbox" name="keep" checked> Save to my price list</label><div class="acts"><button type="button" class="btn" data-close="x">Cancel</button><button class="btn p">Add</button></div></form>`, { wide: true, onOpen: w => {
          const qm = $('[name=qm]', w), q = $('[name=qty]', w).closest('label'), u = $('[name=unit]', w);
          const upd = () => { const a = qm.value !== 'n'; q.style.display = a ? 'none' : ''; if (a) u.value = 'sq ft'; }; qm.onchange = upd; upd();
        } });
      if (!r) return;
      const [rr, rg] = (r.to || '|').split('|');
      const rule = r.qm === 'carpet' ? 'FA_TOTAL' : r.qm === 'floor' ? 'FA' : '';
      const code = 'X-' + uid(); const it = { code, cat: r.cat, sub: 'Custom', name: r.name, unit: r.unit, f: rule === 'FA_TOTAL' ? 'FA_TOTAL' : rule ? 'FA' : 'NOS', basis: 'SI', hsn: '', gst: null, waste: 0, note: '', vars: [{ n: r.spec || 'Standard', g: '', rate: r.rate === '' ? null : num(r.rate), cost: null }], fav: false, custom: true };
      if (r.keep) { ST.lib.items[code] = it; saveLib(); buildSearch(); }
      const l = makeLine(it, rr, p, rule); l.wg = rg || ''; if (!rule) { l.auto = false; l.qty = num(r.qty) || 1; } if (!r.keep) l.code = '';
      p.lines.push(l); UI.qto = r.to; commit();
    }
    else if (b.dataset.act) {
      const l = p.lines.find(x => x.id === b.dataset.l); if (!l) return;
      if (b.dataset.act === 'auto') { l.auto = true; commit(); }
      if (b.dataset.act === 'saverate') { const it = ownItem(l.code); const v = it.vars[l.vi] || it.vars[0]; v.rate = num(l.rate); if (l.cost != null) v.cost = l.cost; saveLib(); buildSearch(); toast(`Saved ${money(v.rate)} per ${l.unit} for ${it.name}`); commit(); }
      if (b.dataset.act === 'more') lineMore(p, l).then(commit);
    }
  };
  el.onchange = async e => {
    const i = e.target;
    if (i.dataset.gall) { const on = i.checked; linesFor(i.dataset.gall).forEach(l => l.on = on); return commit(); }
    if (i.dataset.chon) { const id = i.dataset.chon; const own = (p.extraCh || []).find(c => c.id === id); if (own) own.on = i.checked; else { p.chOv[id] ||= {}; p.chOv[id].on = i.checked; } return commit(); }
    if (i.id === 'feeon') { if (i.checked) { if (ST.settings.fee.mode === 'none') p.feeOv.mode = 'percent'; else delete p.feeOv.mode; } else p.feeOv.mode = 'none'; return commit(); }
    if (i.dataset.rname) { const r = p.rooms.find(x => x.id === i.dataset.rname); if (i.value.trim()) r.name = i.value.trim(); return commit(); }
    if (i.dataset.wgname) { const g = p.wg.find(x => x.id === i.dataset.wgname); if (i.value.trim()) g.name = i.value.trim(); return commit(); }
    if (i.dataset.lump) { if (i.value === '') delete p.secLump[i.dataset.lump]; else p.secLump[i.dataset.lump] = num(i.value); return commit(); }
    if (i.id === 'dv' || i.id === 'dt') { p.disc = { type: $('#dt').value, v: num($('#dv').value) }; return commit(); }
    if (i.id === 'addto') {
      if (i.value === '__room') { const r = await newRoomDialog(p); if (r) UI.qto = r.id + '|'; return commit(); }
      if (i.value === '__grp') { const g = await newGroupDialog(p, target().room); if (g) UI.qto = g.room + '|' + g.id; return commit(); }
      UI.qto = i.value; return;
    }
    const l = p.lines.find(x => x.id === i.dataset.l); if (!l) return;
    const k = i.dataset.k;
    if (k === 'on') l.on = i.checked;
    else if (k === 'qty') { l.qty = num(i.value); l.auto = false; }
    else if (k === 'rate') { l.rate = i.value === '' ? null : num(i.value); l.lock = true; }
    else if (k === 'place') { const [r, g] = i.value.split('|'); l.room = r || ''; l.wg = g || ''; }
    else if (k === 'vi') { const it = getItem(l.code); l.vi = +i.value; const v = it.vars[l.vi]; l.spec = v.n; if (v.rate != null) { l.rate = v.rate; l.cost = v.cost ?? null; } l.lock = true; }
    commit();
  };
  // search to add
  const q = $('#addq', el), acl = $('#acl', el); let hits = [], hi = 0;
  const draw = () => { acl.hidden = !hits.length; acl.innerHTML = hits.map((it, i) => { const pr = it.vars.filter(v => v.rate != null).map(v => v.rate); return `<button data-add="${esc(it.code)}" class="${i === hi ? 'hi' : ''}"><span><b>${esc(it.name)}</b> <span class="hint">${esc(catOf(it.cat).n)} · ${esc(it.sub)}</span></span><small>${pr.length ? money(Math.min(...pr)) + ' / ' + esc(it.unit) : 'no price'}</small></button>`; }).join('') + (q.value.trim() ? `<button data-add="__new"><span>Add “${esc(q.value.trim())}” as a new item</span></button>` : ''); if (q.value.trim()) acl.hidden = false; };
  q.oninput = () => { hits = searchItems(q.value, 12); hi = 0; draw(); };
  q.onkeydown = e => { if (e.key === 'ArrowDown') { hi = Math.min(hits.length - 1, hi + 1); draw(); e.preventDefault(); } if (e.key === 'ArrowUp') { hi = Math.max(0, hi - 1); draw(); e.preventDefault(); } if (e.key === 'Enter' && hits[hi]) { addFromSearch(hits[hi].code); e.preventDefault(); } if (e.key === 'Escape') { acl.hidden = true; } };
  acl.onclick = e => { const b = e.target.closest('[data-add]'); if (b) { e.stopPropagation(); addFromSearch(b.dataset.add); } };
  async function addFromSearch(code) {
    const tg = target();
    let it = code === '__new' ? await editItem(null, { name: q.value.trim(), cat: 'DCR' }) : getItem(code);
    if (!it) return;
    const r = p.rooms.find(x => x.id === tg.room);
    const rule = r && ROOM_F.includes(it.f) ? DEFAULT_RULE[it.f] : (it.f === 'FA_TOTAL' ? 'FA_TOTAL' : (r && it.f === 'EA' ? DEFAULT_RULE.EA : ''));
    const l = makeLine(it, tg.room, p, rule); l.wg = tg.wg; if (!rule) { l.auto = false; l.qty = 1; }
    p.lines.push(l); saveProject(p);
    tabQuote(p, el); refreshHead(p);
    const n = $(`[data-l="${l.id}"][data-k="${l.rate == null ? 'rate' : 'qty'}"]`); if (n) { n.scrollIntoView({ block: 'center' }); n.focus(); n.select(); }
    toast(`Added ${it.name} to ${placeName(p, l)}`);
  }
}
const RULES = [['FA', 'Floor area'], ['WAN', 'Walls, net of openings'], ['WAH (7 ft)', 'Walls to 7 ft'], ['CA', 'Ceiling area'], ['CA_PERIPH (2 ft band)', 'Ceiling, 2 ft band'], ['CPER', 'Room perimeter'], ['SKR', 'Skirting'], ['OPN', 'Window area'], ['OPN_CURTAIN', 'Curtain fabric'], ['EA (4 ft x 7 ft)', 'Carpentry front 4 × 7 ft'], ['TOP (run x 2 ft)', 'Counter top'], ['RFT (run)', 'Counter run'], ['FA_TOTAL', 'Carpet area of the project']];
async function lineMore(p, l) {
  const T = ST.settings.tax;
  const r = await dialog(`<form><h2>${esc(l.name)}</h2><div class="grid g3" style="margin-top:10px">
   ${fld('Name on quote', 'name', l.name)}${fld('Specification', 'spec', l.spec)}${fld('Unit', 'unit', l.unit)}
   <label class="f"><span>Quantity rule</span><input name="rule" value="${esc(l.rule)}" list="rulel" placeholder="e.g. FA, WAN, 4 nos"></label>${fld('Your cost per unit', 'cost', l.cost ?? '', 'type="number" step="any" placeholder="from price list"')}${fld('Wastage %', 'waste', l.waste, 'type="number" step="any"')}
   ${T.mode === 'line' ? fld(`${esc(T.name)} % for this line`, 'gst', l.gst ?? '', 'type="number" step="any" placeholder="default"') : ''}${sel('Category', 'sec', l.sec, allCats().map(c => [c.c, c.n]))}<label class="f"><span>Room and group</span><select name="place">${placeOpts(p, (l.room || '') + '|' + (l.wg || ''), false)}</select></label></div>
   <datalist id="rulel">${RULES.map(([a, b]) => `<option value="${esc(a)}">${esc(b)}</option>`).join('')}</datalist>
   <div style="margin-top:10px">${fld('Note for the client', 'note', l.note)}</div>
   <div class="acts"><button type="button" class="btn d" id="ldel2" style="margin-right:auto">Remove line</button><button type="button" class="btn" id="ldup">Duplicate</button><button type="button" class="btn" data-close="x">Cancel</button><button class="btn p">Save</button></div></form>`,
    { wide: true, onOpen: (w, close) => w.addEventListener('click', e => { if (e.target.id === 'ldel2') { p.lines = p.lines.filter(x => x.id !== l.id); close(null); } if (e.target.id === 'ldup') { const c = { ...clone(l), id: uid() }; p.lines.splice(p.lines.indexOf(l) + 1, 0, c); close(null); } }) });
  if (!r) return;
  const ruleChanged = r.rule !== l.rule; const [room, wg] = (r.place || '|').split('|');
  Object.assign(l, { name: r.name, spec: r.spec, unit: r.unit, rule: r.rule, cost: r.cost === '' ? null : num(r.cost), waste: num(r.waste), sec: r.sec, room: room || '', wg: wg || '', note: r.note });
  if (r.gst !== undefined) l.gst = r.gst === '' ? null : num(r.gst);
  if (ruleChanged && r.rule) l.auto = true;
}
async function saveVersion(p) {
  const r = await dialog(`<form><h2>Save version ${p.versions.length + 1}</h2>${fld('Label', 'label', p.versions.length ? 'Revised after client meeting' : 'First quote')}<div class="acts"><button type="button" class="btn" data-close="x">Cancel</button><button class="btn p">Save version</button></div></form>`);
  if (!r) return;
  const t = projectTotals(p);
  const v = { n: p.versions.length + 1, at: new Date().toISOString(), label: r.label, no: nextNo('quote'), lines: snapshotLines(p), rooms: clone(p.rooms), wg: clone(p.wg || []), grade: p.grade, mode: p.mode, t: stripCalc(t), sent: '', approved: null };
  p.versions.push(v); if (p.status === ST.settings.projStatus[0]) p.status = ST.settings.projStatus[1] || p.status;
  saveProject(p); toast(`Saved version ${v.n} (${v.no})`); location.hash = `#p-${p.id}-versions`;
}
function stripCalc(t) { const o = { ...t }; delete o.calc; return clone(o); }
