/* cloud: logins and shared studio data on Supabase, used when the app runs on its own website (Netlify) */
const Cloud = {
  sb: null, user: null, studio: null, studios: [],
  enabled() { const c = window.KANVAS_CONFIG || {}; return !window.claude && !!(c.supabaseUrl && c.supabaseKey && window.supabase); },
  async start() {
    const c = window.KANVAS_CONFIG;
    this.sb = window.supabase.createClient(c.supabaseUrl, c.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    let { data: { session } } = await this.sb.auth.getSession();
    if (!session) session = await this.login();
    this.user = session.user;
    await this.sb.rpc('accept_invites');
    await this.pickStudio();
    return true;
  },
  screen(inner) {
    let el = $('#authScreen');
    if (!el) { el = document.createElement('div'); el.id = 'authScreen'; el.className = 'auth'; document.body.appendChild(el); }
    el.innerHTML = `<div class="authcard"><div class="row" style="gap:10px;margin-bottom:18px"><svg style="width:40px;height:40px" aria-hidden="true"><use href="#logo"/></svg><span class="wm" style="font-size:26px">kanvas</span></div>${inner}</div>`;
    return el;
  },
  closeScreen() { $('#authScreen')?.remove(); },
  login() {
    return new Promise(res => {
      let mode = 'in';
      const draw = (msg = '', err = false) => {
        const el = this.screen(`<h1 style="font-size:26px">${mode === 'in' ? 'Sign in to your studio' : 'Create your account'}</h1>
          <p class="sub" style="margin-bottom:16px">${mode === 'in' ? 'Quotes, leads and projects for interior studios.' : 'Use your work email. Team members you invite sign up with the email you invited.'}</p>
          <form id="authF" class="grid"><label class="f"><span>Email</span><input name="email" type="email" autocomplete="email" required></label>
          <label class="f"><span>Password</span><input name="pw" type="password" autocomplete="${mode === 'in' ? 'current-password' : 'new-password'}" minlength="8" required></label>
          ${msg ? `<div class="note ${err ? 'bad' : 'ok'}">${esc(msg)}</div>` : ''}
          <button class="btn p" style="width:100%">${mode === 'in' ? 'Sign in' : 'Create account'}</button></form>
          <p class="hint" style="margin-top:14px">${mode === 'in' ? 'New here? <a href="#" id="authSw">Create an account</a>' : 'Already have an account? <a href="#" id="authSw">Sign in</a>'}${mode === 'in' ? ' · <a href="#" id="authReset">Forgot password</a>' : ''}</p>`);
        $('#authSw', el).onclick = e => { e.preventDefault(); mode = mode === 'in' ? 'up' : 'in'; draw(); };
        const rs = $('#authReset', el); if (rs) rs.onclick = async e => { e.preventDefault(); const em = $('[name=email]', el).value; if (!em) return draw('Type your email first, then press Forgot password.', true); const { error } = await this.sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin }); draw(error ? error.message : 'Check your email for a reset link.', !!error); };
        $('#authF', el).onsubmit = async e => {
          e.preventDefault(); const f = collect(e.target); const b = $('button.p', el); b.disabled = true;
          const r = mode === 'in' ? await this.sb.auth.signInWithPassword({ email: f.email, password: f.pw }) : await this.sb.auth.signUp({ email: f.email, password: f.pw, options: { emailRedirectTo: location.origin } });
          if (r.error) return draw(r.error.message, true);
          if (!r.data.session) { mode = 'in'; return draw('Account created. Check your email to confirm it, then sign in.'); }
          res(r.data.session);
        };
      };
      draw();
    });
  },
  async pickStudio() {
    const { data, error } = await this.sb.from('members').select('role, studio:studios(id,name)').eq('user_id', this.user.id);
    if (error) throw error;
    this.studios = (data || []).map(m => ({ id: m.studio.id, name: m.studio.name, role: m.role }));
    let want = null; try { want = localStorage.getItem('kv_studio'); } catch {}
    this.studio = this.studios.find(s => s.id === want) || this.studios[0];
    if (!this.studio) this.studio = await this.newStudio();
    try { localStorage.setItem('kv_studio', this.studio.id); } catch {}
    this.closeScreen();
  },
  newStudio() {
    return new Promise(res => {
      const el = this.screen(`<h1 style="font-size:26px">Name your studio</h1><p class="sub" style="margin-bottom:16px">Signed in as ${esc(this.user.email)}. If a colleague already uses Kanvas, ask them to invite this email instead, then sign in again.</p>
        <form id="stF" class="grid"><label class="f"><span>Studio name</span><input name="name" required placeholder="e.g. Aangan Interiors"></label><div id="stErr"></div><button class="btn p" style="width:100%">Create studio</button></form>
        <p class="hint" style="margin-top:14px"><a href="#" id="authOut">Sign out</a></p>`);
      $('#authOut', el).onclick = e => { e.preventDefault(); this.signOut(); };
      $('#stF', el).onsubmit = async e => {
        e.preventDefault(); const name = collect(e.target).name.trim();
        const { data, error } = await this.sb.rpc('create_studio', { p_name: name });
        if (error) { $('#stErr', el).innerHTML = `<div class="note bad">${esc(error.message)}</div>`; return; }
        res({ id: data, name, role: 'owner' });
      };
    });
  },
  async get(key) {
    const { data, error } = await this.sb.from('docs').select('data').eq('studio_id', this.studio.id).eq('key', key).maybeSingle();
    if (error) { console.warn(error); return null; }
    return data ? data.data : null;
  },
  async set(key, value) {
    const { error } = await this.sb.from('docs').upsert({ studio_id: this.studio.id, key, data: value, updated_by: this.user.id, updated_at: new Date().toISOString() });
    if (error) throw error;
  },
  async del(key) { await this.sb.from('docs').delete().eq('studio_id', this.studio.id).eq('key', key); },
  async signOut() { await this.sb.auth.signOut(); try { localStorage.removeItem('kv_studio'); } catch {} location.reload(); },
  async team() {
    const [m, i] = await Promise.all([this.sb.from('members').select('user_id,email,role').eq('studio_id', this.studio.id), this.sb.from('invites').select('email,role').eq('studio_id', this.studio.id)]);
    return { members: m.data || [], invites: i.data || [] };
  },
  async invite(email, role) { return this.sb.from('invites').upsert({ studio_id: this.studio.id, email: email.trim().toLowerCase(), role }); },
  async uninvite(email) { return this.sb.from('invites').delete().eq('studio_id', this.studio.id).eq('email', email); },
  async removeMember(uid) { return this.sb.from('members').delete().eq('studio_id', this.studio.id).eq('user_id', uid); }
};

/* team pane in Studio setup, shown only on the hosted version */
function paneTeam() {
  if (ST.backend !== 'cloud') return `<div class="note i">Team logins work on your own hosted Kanvas (Netlify with Supabase). Here inside Claude, each person has a private studio.</div>`;
  return `<div class="grid g2"><div class="card"><h3>People in ${esc(Cloud.studio.name)}</h3><div id="teamList" class="hint">Loading…</div></div>
   <div class="card"><h3>Invite someone</h3><p class="hint">They sign up at this website with the same email and land straight in this studio.</p>
   <form id="invF" class="grid" style="margin-top:8px">${fld('Email', 'email', '', 'type="email" required')}${sel('Role', 'role', 'member', [['member', 'Member: quotes, leads, projects'], ['owner', 'Owner: also manages the team']])}<button class="btn p" style="justify-self:start">Send invite</button></form>
   <p class="hint" style="margin-top:12px">Signed in as ${esc(Cloud.user.email)} · <a href="#" id="soLink">Sign out</a></p></div></div>`;
}
paneHooks.team = async el => {
  if (ST.backend !== 'cloud') return;
  const draw = async () => {
    const t = await Cloud.team(); const me = Cloud.user.id; const owner = Cloud.studio.role === 'owner';
    $('#teamList', el).innerHTML = `<table><tbody>${t.members.map(m => `<tr><td>${esc(m.email)}${m.user_id === me ? ' <span class="tag">you</span>' : ''}</td><td><span class="tag acc">${esc(m.role)}</span></td><td>${owner && m.user_id !== me ? `<button class="btn s g d" data-rm="${esc(m.user_id)}">Remove</button>` : ''}</td></tr>`).join('')}
     ${t.invites.map(i => `<tr><td>${esc(i.email)}</td><td><span class="tag warn">invited</span></td><td>${owner ? `<button class="btn s g d" data-un="${esc(i.email)}">Cancel</button>` : ''}</td></tr>`).join('')}</tbody></table>`;
  };
  draw();
  el.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (e.target.id === 'soLink') { e.preventDefault(); Cloud.signOut(); }
    if (!b) return;
    if (b.dataset.rm && await confirmBox('Remove this person from the studio?', 'Remove', true)) { await Cloud.removeMember(b.dataset.rm); draw(); }
    if (b.dataset.un) { await Cloud.uninvite(b.dataset.un); draw(); }
  });
  $('#invF', el).onsubmit = async e => { e.preventDefault(); const f = collect(e.target); const { error } = await Cloud.invite(f.email, f.role); if (error) return toast(error.message); toast(`Invited ${f.email}. Tell them to sign up at ${location.host}.`); e.target.reset(); draw(); };
};
