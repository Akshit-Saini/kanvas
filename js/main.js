/* main: boot and routes (#today, #leads, #projects, #prices, #studio, #p-<id>-<tab>) */
const isDark = () => /^rgb\(17, 17, 19/.test(getComputedStyle(document.body).backgroundColor);
function applyTheme(t) {
  const r = document.documentElement;
  if (t === 'light' || t === 'dark') r.dataset.ui = t; else r.removeAttribute('data-ui');
  try { localStorage.setItem('qs_theme', t); } catch {}
  $$('[data-theme-set]').forEach(b => b.classList.toggle('on', b.dataset.themeSet === t));
  const dark = isDark();
  const m = $('#themeM use'); if (m) m.setAttribute('href', dark ? '#i-sun' : '#i-moon');
}
let THEME = 'auto'; try { THEME = localStorage.getItem('qs_theme') || 'auto'; } catch {}
applyTheme(THEME);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-theme-set]'); if (b) { THEME = b.dataset.themeSet; applyTheme(THEME); }
  if (e.target.closest('#themeM')) { const dark = isDark(); THEME = dark ? 'light' : 'dark'; applyTheme(THEME); }
});
async function route() {
  const h = (location.hash || '#today').slice(1);
  const top = h.startsWith('p-') ? 'projects' : h;
  $$('#rail a').forEach(a => a.classList.toggle('on', a.dataset.r === top));
  window.scrollTo(0, 0);
  $('#view').onclick = null; $('#view').onchange = null; $('#view').oninput = null;
  try {
    if (h.startsWith('p-')) { const m = h.match(/^p-([a-z0-9]+)(?:-([a-z]+))?$/); if (m) return await viewProject(m[1], m[2]); }
    (({ today: viewToday, leads: viewLeads, projects: viewProjects, prices: viewPrices, studio: viewStudio })[h] || viewToday)();
  } catch (e) { console.error(e); $('#view').innerHTML = `<div class="note bad">Something went wrong showing this page: ${esc(e.message)}. Your data is safe. <a href="#today">Go to Today</a></div>`; }
}
(async () => {
  try {
    const [dir] = await Promise.all([fetch('directory.json').then(r => r.json()), Store.init()]);
    initDirectory(dir);
    const [s, lib, crm, idx] = await Promise.all(['settings', 'lib', 'crm', 'idx'].map(k => Store.get(k)));
    ST.settings = deepMerge(DEFAULTS(), s || {});
    if (['#1d2bd8', '#23463F'].includes(ST.settings.studio.accent)) ST.settings.studio.accent = '#17171A';
    ST.lib = lib && lib.items ? { cats: [], ...lib } : { items: {}, cats: [] };
    ST.crm = crm && crm.leads ? crm : { leads: [] };
    ST.idx = Array.isArray(idx) ? idx : (idx?.list || []);
    if (idx && !Array.isArray(idx) && idx.list) ST.idx = idx.list;
    buildSearch();
    $('#brandName').textContent = ST.settings.studio.name || '';
    Store.setStatus(ST.backend === 'db' ? 'All changes saved' : 'Saved');
    await Promise.all(ST.idx.map(x => loadProject(x.id)));
    if (!ST.settings.onboarded) await onboarding();
    window.addEventListener('hashchange', route);
    route();
  } catch (e) {
    console.error(e);
    $('#view').innerHTML = `<div class="note bad">Kanvas could not start: ${esc(e.message)}</div>`;
  }
})();
