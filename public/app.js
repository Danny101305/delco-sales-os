// Delco OS — leads, quotes, schedule, invoices, team. Runs on Supabase when config.js is filled in,
// otherwise in demo mode with made-up customers stored only in this browser.
(() => {
'use strict';
const CFG = window.DELCO_CONFIG || {};
const LIVE = !!(CFG.supabaseUrl && CFG.supabaseAnonKey);
const DEMO_KEY = 'delco-os-demo-v1';
const TABLES = ['members','services','customers','properties','leads','quotes','quote_items','jobs','job_crew','invoices','payments','activities','xp_events'];
const STAGES = [['new','New'],['contacted','Contacted'],['quoted','Quoted'],['won','Won'],['lost','Lost']];
const JOB_ST = [['unscheduled','Unscheduled'],['scheduled','Scheduled'],['in_progress','In progress'],['done','Done'],['cancelled','Cancelled']];
const COLORS = ['#2563eb','#0b8a4c','#c2410c','#7c3aed','#0891b2','#be185d'];

// ---------- utils ----------
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = n => '$' + Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 0, maximumFractionDigits: 0});
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now());
const now = () => new Date().toISOString();
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const ago = iso => { const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? 'just now' : m < 60 ? m + 'm ago' : m < 1440 ? Math.round(m / 60) + 'h ago' : Math.round(m / 1440) + 'd ago'; };
const dur = s => s == null ? '—' : s < 60 ? Math.round(s) + ' sec' : s < 3600 ? Math.round(s / 60) + ' min' : (s / 3600).toFixed(1) + ' hr';
const fmtDate = s => s ? parseYmd(s).toLocaleDateString('en-US', {weekday: 'short', month: 'short', day: 'numeric'}) : 'Not scheduled';
const ini = n => (n || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
const sum = (a, f) => a.reduce((t, x) => t + Number(f(x) || 0), 0);

// ---------- demo seed (fictional customers) ----------
function seed() {
  const t = new Date(), co = uid(), me = 'demo-me';
  const mem = [[me,'Danny Mac','manager'],['demo-owner','Delco Owner','owner'],['demo-jt','Jordan T.','sales'],['demo-mr','Maya R.','sales'],['demo-cp','Chris P.','crew'],['demo-sl','Sam L.','crew']]
    .map((m, i) => ({company_id: co, user_id: m[0], display_name: m[1], role: m[2], color: COLORS[i % 6], active: true}));
  const svc = [['Holiday lighting','Roofline lights','per ft',7],['Holiday lighting','Tree wrap','each',150],['Holiday lighting','Bush netting','each',45],['Holiday lighting','Wreath hung','each',60],['Holiday lighting','Takedown and storage','flat',175],
    ['Power washing','House soft wash','flat',375],['Power washing','Driveway wash','flat',175],['Power washing','Deck or patio wash','flat',225],['Power washing','Gutter cleaning','flat',200],
    ['Junk removal','Quarter truck','flat',175],['Junk removal','Half truck','flat',325],['Junk removal','Full truck','flat',575],['Commercial','Storefront lighting package','flat',1200]]
    .map(s => ({id: uid(), company_id: co, category: s[0], name: s[1], unit: s[2], price: s[3], active: true}));
  const people = [['Karen Lutz','West Chester','12 Oak Ln'],['Mike Donnelly','Malvern','4 King St'],['Priya Shah','Exton','88 Ship Rd'],['Tom Rizzo','Media','21 State St'],['Ashley Burke','Downingtown','9 Lincoln Ave'],['Greg Han','Kennett Square','310 Union St'],['Lauren Price','Phoenixville','77 Bridge St'],['Dan Kowalski','Paoli','5 Darby Rd'],['Nicole Ferraro','Wayne','60 Lancaster Ave'],['Steve Okafor','Glen Mills','14 Baltimore Pike'],['Beth Morgan','Chadds Ford','3 Creek Rd'],['Rosa Diaz','West Chester','150 Gay St']];
  const hrs = h => new Date(Date.now() - h * 3600e3).toISOString();
  const day = n => ymd(addDays(t, n));
  const D = {company: {id: co, name: 'Delco Power Washing', phone: '', email: '', service_area: 'Delaware and Chester County, PA'}, me, members: mem, services: svc,
    customers: [], properties: [], leads: [], quotes: [], quote_items: [], jobs: [], job_crew: [], invoices: [], payments: [], activities: [], xp_events: [], invNo: 1040};
  const reps = ['demo-jt','demo-mr', me];
  const leadRows = [[0,'new',1450,'Roofline lights, 2-story',0.3,null],[1,'new',2380,'Lights: full house + 3 trees',2.5,null],[2,'contacted',375,'House soft wash',20,0.6],[3,'contacted',1200,'Storefront lighting',30,1.5],
    [4,'quoted',760,'Trees + bushes',50,0.4],[5,'quoted',2650,'Full house + wreaths',72,2],[6,'quoted',325,'Half truck junk removal',90,3],[7,'won',3400,'Full house + 5 trees',120,0.5],[8,'won',1680,'Roofline + takedown',150,1],
    [9,'won',600,'Driveway + deck wash',200,0.8],[10,'won',840,'Trees + bushes',260,1.2],[11,'lost',575,'Full truck junk removal',300,5]];
  leadRows.forEach((r, i) => {
    const p = people[r[0]], c = hrs(r[4]), owner = reps[i % 3];
    const L = {id: uid(), company_id: co, customer_id: null, name: p[0], phone: '(610) 555-01' + pad(i + 10), email: p[0].split(' ')[0].toLowerCase() + '@example.com', address: p[2], town: p[1], service: r[3], message: '', source: i % 3 ? 'website' : 'referral', stage: r[1], value: r[2], owner_id: r[1] === 'new' ? null : owner, first_reply_at: r[5] == null ? null : new Date(new Date(c).getTime() + r[5] * 3600e3).toISOString(), created_at: c};
    D.leads.push(L);
    D.activities.push({id: uid(), company_id: co, lead_id: L.id, kind: 'system', body: 'Lead came in from ' + L.source + ': ' + L.service, created_by: null, created_at: c});
    if (L.first_reply_at) D.activities.push({id: uid(), company_id: co, lead_id: L.id, kind: 'call', body: 'Called, talked through options', created_by: owner, created_at: L.first_reply_at});
    if (['quoted','won'].includes(L.stage)) {
      const q = {id: uid(), company_id: co, lead_id: L.id, customer_id: null, status: L.stage === 'won' ? 'approved' : 'sent', total: L.value, notes: '', created_by: owner, created_at: hrs(r[4] - 6), approved_at: L.stage === 'won' ? hrs(r[4] - 20) : null};
      D.quotes.push(q);
      D.quote_items.push({id: uid(), company_id: co, quote_id: q.id, description: L.service, qty: 1, unit_price: L.value, line_total: L.value});
      if (L.stage === 'won') {
        const cu = {id: uid(), company_id: co, name: p[0], phone: L.phone, email: L.email, notes: '', source: L.source, created_at: q.approved_at};
        const pr = {id: uid(), company_id: co, customer_id: cu.id, address: p[2], town: p[1], notes: ''};
        D.customers.push(cu); D.properties.push(pr); L.customer_id = cu.id; q.customer_id = cu.id;
        const st = ['done','done','scheduled','scheduled'][i - 7], dd = [-6, -3, 0, 2][i - 7];
        const j = {id: uid(), company_id: co, customer_id: cu.id, property_id: pr.id, quote_id: q.id, title: L.service, status: st, scheduled_date: day(dd), start_time: '09:00', value: L.value, notes: '', completed_at: st === 'done' ? hrs(-dd * 24) : null, created_at: q.approved_at};
        D.jobs.push(j); D.job_crew.push({company_id: co, job_id: j.id, user_id: i % 2 ? 'demo-cp' : 'demo-sl'});
        if (st === 'done') {
          const inv = {id: uid(), company_id: co, job_id: j.id, customer_id: cu.id, number: D.invNo++, amount: L.value, status: i === 7 ? 'paid' : 'sent', due_date: day(i === 7 ? 8 : -1), issued_at: hrs(-dd * 24)};
          D.invoices.push(inv);
          if (i === 7) D.payments.push({id: uid(), company_id: co, invoice_id: inv.id, amount: L.value, method: 'check', received_at: hrs(30), recorded_by: me});
        }
      }
    }
  });
  D.jobs.push({id: uid(), company_id: co, customer_id: null, property_id: null, quote_id: null, title: 'Gutter cleaning (walk-in)', status: 'unscheduled', scheduled_date: null, start_time: null, value: 200, notes: '', completed_at: null, created_at: hrs(5)});
  D.activities.push({id: uid(), company_id: co, lead_id: D.leads[2].id, kind: 'task', body: 'Send soft wash before/after photos', due_at: new Date().toISOString(), done_at: null, created_by: me, created_at: hrs(3)});
  D.activities.push({id: uid(), company_id: co, lead_id: D.leads[5].id, kind: 'task', body: 'Follow up on wreath quote', due_at: addDays(t, 1).toISOString(), done_at: null, created_by: 'demo-mr', created_at: hrs(8)});
  const xp = {'demo-jt': 1240, 'demo-mr': 1475, [me]: 980, 'demo-cp': 310, 'demo-sl': 260};
  Object.entries(xp).forEach(([u, p]) => D.xp_events.push({id: uid(), company_id: co, user_id: u, reason: 'season_start', source_id: uid(), points: p, created_at: hrs(400)}));
  return D;
}

// ---------- data layer ----------
function demoApi() {
  let D;
  const save = () => { try { localStorage.setItem(DEMO_KEY, JSON.stringify(D)); } catch (e) {} };
  const open = () => { try { D = JSON.parse(localStorage.getItem(DEMO_KEY)); } catch (e) { D = null; } if (!D || !D.company) { D = seed(); save(); } };
  const award = (u, reason, src, pts) => { if (!u) return; if (D.xp_events.some(x => x.user_id === u && x.reason === reason && x.source_id === src)) return; D.xp_events.push({id: uid(), company_id: D.company.id, user_id: u, reason, source_id: src, points: pts, created_at: now()}); };
  const after = (table, row, old) => { // mirrors the database triggers
    if (table === 'leads' && old && row.stage !== old.stage) { const pts = {contacted: 25, quoted: 50, won: 150}[row.stage]; if (pts) award(row.owner_id, 'lead_' + row.stage, row.id, pts); }
    if (table === 'activities' && !old && row.lead_id && ['call','text','email'].includes(row.kind)) { const L = D.leads.find(l => l.id === row.lead_id); if (L) { const o = {...L}; L.first_reply_at = L.first_reply_at || row.created_at; if (L.stage === 'new') L.stage = 'contacted'; after('leads', L, o); } }
    if (table === 'activities' && old && row.kind === 'task' && row.done_at && !old.done_at) award(row.created_by, 'task_done', row.id, 10);
    if (table === 'payments') { const inv = D.invoices.find(i => i.id === row.invoice_id); if (inv && inv.status !== 'void' && sum(D.payments.filter(p => p.invoice_id === inv.id), p => p.amount) >= inv.amount) inv.status = 'paid'; }
    if (table === 'quote_items') row.line_total = Math.round(row.qty * row.unit_price * 100) / 100;
  };
  return {
    live: false,
    async init() { open(); return {user: {id: D.me, email: 'demo@delco'}}; },
    async load() { open(); return JSON.parse(JSON.stringify({...D, me: D.members.find(m => m.user_id === D.me)})); },
    async insert(table, row) { open(); const r = {id: uid(), company_id: D.company.id, created_at: now(), ...row}; if (table === 'invoices') r.number = D.invNo++; D[table].push(r); after(table, r, null); save(); return r; },
    async update(table, id, patch) { open(); const r = D[table].find(x => x.id === id); if (!r) throw new Error('Not found'); const old = {...r}; Object.assign(r, patch); after(table, r, old); save(); return r; },
    async remove(table, match) { open(); D[table] = D[table].filter(x => !Object.entries(match).every(([k, v]) => x[k] === v)); save(); },
    async updateCompany(patch) { open(); Object.assign(D.company, patch); save(); },
    async rpc(name, args) {
      open();
      if (name === 'add_member') { D.members.push({company_id: D.company.id, user_id: 'demo-' + uid().slice(0, 6), display_name: args.name || args.member_email, role: args.new_role, color: COLORS[D.members.length % 6], active: true}); save(); return; }
      throw new Error('Not available in demo');
    },
    reset() { D = seed(); save(); },
    async signOut() {}
  };
}

function liveApi() {
  let sb, user, companyId;
  const need = r => { if (r.error) throw new Error(r.error.message); return r.data; };
  return {
    live: true,
    async init() {
      await new Promise((ok, bad) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js'; s.onload = ok; s.onerror = () => bad(new Error('Could not load Supabase')); document.head.appendChild(s); });
      sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey);
      const {data} = await sb.auth.getSession();
      user = data.session && data.session.user;
      sb.auth.onAuthStateChange((ev, session) => { const was = user && user.id; user = session && session.user; if ((user && user.id) !== was) location.reload(); });
      return {user};
    },
    async signIn(email) { need(await sb.auth.signInWithOtp({email, options: {emailRedirectTo: location.origin + location.pathname}})); },
    async signOut() { await sb.auth.signOut(); },
    async memberships() { return need(await sb.from('members').select('company_id, role').eq('user_id', user.id).eq('active', true)); },
    async createCompany(name, yourName) { return need(await sb.rpc('create_company', {company_name: name, your_name: yourName})); },
    useCompany(id) { companyId = id; },
    async load() {
      const co = need(await sb.from('companies').select('*').eq('id', companyId).single());
      const res = await Promise.all(TABLES.map(t => sb.from(t).select('*').eq('company_id', companyId).limit(5000)));
      const D = {company: co};
      TABLES.forEach((t, i) => { D[t] = res[i].error ? [] : res[i].data; });
      D.me = D.members.find(m => m.user_id === user.id);
      return D;
    },
    async insert(table, row) { const r = {company_id: companyId, ...row}; if (['activities'].includes(table)) r.created_by = user.id; return need(await sb.from(table).insert(r).select().single()); },
    async update(table, id, patch) { return need(await sb.from(table).update(patch).eq('id', id).select().single()); },
    async remove(table, match) { let q = sb.from(table).delete(); Object.entries(match).forEach(([k, v]) => { q = q.eq(k, v); }); need(await q); },
    async updateCompany(patch) { need(await sb.from('companies').update(patch).eq('id', companyId)); },
    async rpc(name, args) { return need(await sb.rpc(name, {c: companyId, ...args})); },
    get userEmail() { return user && user.email; }
  };
}

const api = LIVE ? liveApi() : demoApi();
let S = null; // loaded state
let view = 'today', weekStart = mondayOf(new Date()), filter = {q: '', inv: 'open', quote: 'open'};
let drawerFn = null;

function mondayOf(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const w = (x.getDay() + 6) % 7; return addDays(x, -w); }
const member = id => S.members.find(m => m.user_id === id);
const mname = id => (member(id) || {}).display_name || 'Unassigned';
const cust = id => S.customers.find(c => c.id === id);
const role = () => (S.me || {}).role;
const can = (...roles) => roles.includes(role());
const paidOf = inv => sum(S.payments.filter(p => p.invoice_id === inv.id), p => p.amount);
const av = id => { const m = member(id); return m ? `<span class="av" style="background:${esc(m.color)}" title="${esc(m.display_name)}">${esc(ini(m.display_name))}</span>` : '<span class="av" style="background:#94a3b8" title="Unassigned">?</span>'; };

let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200); }
async function act(fn, ok) { try { await fn(); S = await api.load(); render(); if (drawerFn) drawerFn(); if (ok) toast(ok); } catch (e) { console.error(e); toast('Error: ' + e.message); } }

// ---------- shell ----------
const NAV = [['today','Today'],['leads','Leads'],['quotes','Quotes'],['schedule','Schedule'],['customers','Customers'],['invoices','Invoices'],['team','Team'],['settings','Settings']];
function render() {
  const newCount = S.leads.filter(l => l.stage === 'new').length;
  const allowed = NAV.filter(n => !(role() === 'crew' && ['leads','quotes','customers','invoices'].includes(n[0])) && !(n[0] === 'invoices' && role() === 'sales'));
  if (!allowed.some(n => n[0] === view)) view = allowed[0][0];
  $('#root').innerHTML = `<div class="app"><nav class="side"><div class="brand"><div class="logo"><svg width="18" height="18" viewBox="0 0 22 22"><path d="M15 2 7 20" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg></div><div><b>Delco OS</b><small>${esc(S.company.name)}</small></div></div>
    ${allowed.map(n => `<a href="#${n[0]}" class="${view === n[0] ? 'on' : ''}">${n[1]}${n[0] === 'leads' && newCount ? `<em>${newCount}</em>` : ''}</a>`).join('')}
    <div class="foot">${esc(mname(S.me && S.me.user_id))} · ${esc(role() || '')}<br>Built by Slasher Systemz</div></nav>
    <main>${LIVE ? '' : '<div class="banner"><b>Demo mode.</b> Made-up customers, saved only in this browser. Texts and emails are not sent. Connect Delco\'s database in config.js to go live.</div>'}${VIEWS[view]()}</main></div>`;
}
addEventListener('hashchange', () => { const v = location.hash.slice(1); if (VIEWS[v]) { view = v; render(); scrollTo(0, 0); } });

// ---------- views ----------
const VIEWS = {
  today() {
    const wk = Date.now() - 7 * 864e5, mo = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const replied = S.leads.filter(l => l.first_reply_at && new Date(l.created_at) > Date.now() - 30 * 864e5);
    const avg = replied.length ? sum(replied, l => (new Date(l.first_reply_at) - new Date(l.created_at)) / 1000) / replied.length : null;
    const openQ = S.quotes.filter(q => q.status === 'sent');
    const ws = mondayOf(new Date()), we = addDays(ws, 7);
    const weekJobs = S.jobs.filter(j => j.scheduled_date && parseYmd(j.scheduled_date) >= ws && parseYmd(j.scheduled_date) < we && j.status !== 'cancelled');
    const unpaid = S.invoices.filter(i => i.status === 'sent');
    const collected = sum(S.payments.filter(p => new Date(p.received_at) >= mo), p => p.amount);
    const reply = S.leads.filter(l => l.stage === 'new').sort((a, b) => a.created_at.localeCompare(b.created_at));
    const today = ymd(new Date());
    const todays = S.jobs.filter(j => j.scheduled_date === today && j.status !== 'cancelled');
    const tasks = S.activities.filter(a => a.kind === 'task' && !a.done_at && (can('owner','manager') || a.created_by === S.me.user_id)).sort((a, b) => (a.due_at || '').localeCompare(b.due_at || ''));
    const k = [['New leads (7 days)', S.leads.filter(l => new Date(l.created_at) > wk).length, reply.length + ' waiting for a reply'],
      ['Avg first reply', dur(avg), 'last 30 days'], ['Open quotes', money(sum(openQ, q => q.total)), openQ.length + ' waiting on customer'],
      ['Jobs this week', weekJobs.length, money(sum(weekJobs, j => j.value)) + ' of work'], ['Unpaid invoices', money(sum(unpaid, i => i.amount - paidOf(i))), unpaid.length + ' open'],
      ['Collected this month', money(collected), S.payments.filter(p => new Date(p.received_at) >= mo).length + ' payments']];
    return `<div class="head"><h1>Today</h1><div class="acts">${LIVE ? '' : '<button data-a="sim">Simulate a website lead</button>'}<button class="pri" data-a="newLead">New lead</button></div></div>
      <div class="kpis">${k.map(x => `<div class="kpi"><span>${x[0]}</span><b class="num">${esc(x[1])}</b><small>${esc(x[2])}</small></div>`).join('')}</div>
      <div class="grid3">
        <div class="panel"><h3>Reply now <span class="tag warn">${reply.length}</span></h3>${reply.map(l => `<div class="item" data-lead="${l.id}"><div><b>${esc(l.name)}</b><small>${esc(l.service || '')} · ${esc(l.town || '')}</small></div><span class="tag ${Date.now() - new Date(l.created_at) > 3600e3 ? 'warn' : ''}">${ago(l.created_at)}</span></div>`).join('') || '<p class="empty">Every lead has been answered.</p>'}</div>
        <div class="panel"><h3>Today's jobs <span class="tag">${todays.length}</span></h3>${todays.map(j => `<div class="item" data-job="${j.id}"><div><b>${esc(j.title)}</b><small>${esc((cust(j.customer_id) || {}).name || 'No customer')} · ${esc(j.start_time ? j.start_time.slice(0, 5) : 'Any time')}</small></div><span class="tag ${j.status === 'done' ? 'go' : ''}">${esc(j.status.replace('_', ' '))}</span></div>`).join('') || '<p class="empty">Nothing scheduled today.</p>'}</div>
        <div class="panel"><h3>Follow-ups <span class="tag">${tasks.length}</span></h3>${tasks.map(a => `<div class="item"><div><b>${esc(a.body)}</b><small>${a.due_at ? 'Due ' + new Date(a.due_at).toLocaleDateString('en-US', {month: 'short', day: 'numeric'}) : ''} · ${esc(mname(a.created_by))}</small></div><button class="sm" data-a="taskDone" data-id="${a.id}">Done +10 XP</button></div>`).join('') || '<p class="empty">No open follow-ups.</p>'}</div>
      </div>`;
  },
  leads() {
    const q = filter.q.toLowerCase();
    const ls = S.leads.filter(l => !q || (l.name + ' ' + (l.town || '') + ' ' + (l.service || '')).toLowerCase().includes(q));
    return `<div class="head"><h1>Leads</h1><div class="acts"><button class="pri" data-a="newLead">New lead</button></div></div>
      <div class="tools"><input type="search" placeholder="Search leads" value="${esc(filter.q)}" data-f="q" aria-label="Search leads"></div>
      <div class="board" id="board">${STAGES.map(([s, label]) => { const c = ls.filter(l => l.stage === s).sort((a, b) => b.created_at.localeCompare(a.created_at));
        return `<div class="col" data-stage="${s}"><h3>${label}<em>${c.length} · ${money(sum(c, l => l.value))}</em></h3>${c.map(l => `<div class="card" draggable="true" data-lead="${l.id}" tabindex="0"><b>${esc(l.name)}</b><small>${esc(l.service || '')} · ${esc(l.town || '')}</small>
          <div class="row"><span class="money">${money(l.value)}</span><span style="color:var(--mute)">${ago(l.created_at)}</span>${av(l.owner_id)}</div>
          ${l.stage === 'new' && Date.now() - new Date(l.created_at) > 3600e3 ? '<div class="row"><span class="tag warn">No reply yet</span></div>' : ''}</div>`).join('')}</div>`; }).join('')}</div>
      <p class="empty">Drag a card to change its stage, or tap it to call, text, quote or assign.</p>`;
  },
  quotes() {
    const qs = S.quotes.filter(q => filter.quote === 'all' || (filter.quote === 'open' ? ['draft','sent'].includes(q.status) : q.status === filter.quote)).sort((a, b) => b.created_at.localeCompare(a.created_at));
    return `<div class="head"><h1>Quotes</h1><div class="acts"><button class="pri" data-a="newQuote">New quote</button></div></div>
      <div class="tools"><select data-f="quote" aria-label="Filter quotes">${[['open','Open'],['approved','Approved'],['declined','Declined'],['all','All']].map(o => `<option value="${o[0]}" ${filter.quote === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></div>
      <table><thead><tr><th>Customer</th><th class="hm">Items</th><th>Status</th><th class="hm">Created</th><th class="r">Total</th></tr></thead><tbody>
      ${qs.map(q => { const l = S.leads.find(x => x.id === q.lead_id), c = cust(q.customer_id), items = S.quote_items.filter(i => i.quote_id === q.id);
        return `<tr data-quote="${q.id}"><td><b>${esc((c || l || {}).name || 'Walk-in')}</b></td><td class="hm">${esc(items.map(i => i.description).join(', '))}</td><td><span class="tag ${q.status === 'approved' ? 'go' : q.status === 'declined' ? 'mute' : ''}">${esc(q.status)}</span></td><td class="hm">${ago(q.created_at)}</td><td class="r money">${money(q.total)}</td></tr>`; }).join('') || '<tr><td colspan="5" class="empty">No quotes here.</td></tr>'}
      </tbody></table>`;
  },
  schedule() {
    const days = [...Array(7)].map((_, i) => addDays(weekStart, i)), today = ymd(new Date());
    const mine = j => role() !== 'crew' || S.job_crew.some(c => c.job_id === j.id && c.user_id === S.me.user_id);
    const un = S.jobs.filter(j => j.status === 'unscheduled' && mine(j));
    const jc = j => { const crew = S.job_crew.filter(c => c.job_id === j.id); return `<div class="card" data-job="${j.id}" tabindex="0"><b>${esc(j.title)}</b><small>${esc((cust(j.customer_id) || {}).name || 'No customer')}${j.start_time ? ' · ' + esc(j.start_time.slice(0, 5)) : ''}</small><div class="row"><span class="money">${money(j.value)}</span><span>${crew.map(c => av(c.user_id)).join('')}</span><span class="tag ${j.status === 'done' ? 'go' : j.status === 'cancelled' ? 'mute' : ''}">${esc(j.status.replace('_', ' '))}</span></div></div>`; };
    return `<div class="head"><h1>Schedule</h1><div class="acts"><button data-a="wk" data-n="-7">Previous week</button><button data-a="wk" data-n="0">This week</button><button data-a="wk" data-n="7">Next week</button>${can('owner','manager','sales') ? '<button class="pri" data-a="newJob">New job</button>' : ''}</div></div>
      ${un.length ? `<div class="panel" style="margin-bottom:12px"><h3>Needs a date <span class="tag warn">${un.length}</span></h3><div class="board" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">${un.map(jc).join('')}</div></div>` : ''}
      <div class="week">${days.map(d => { const ds = ymd(d), js = S.jobs.filter(j => j.scheduled_date === ds && j.status !== 'unscheduled' && mine(j));
        return `<div class="day ${ds === today ? 'today' : ''}"><h4>${d.toLocaleDateString('en-US', {weekday: 'short', month: 'short', day: 'numeric'})}</h4>${js.map(jc).join('') || '<p class="empty">Open</p>'}</div>`; }).join('')}</div>`;
  },
  customers() {
    const q = filter.q.toLowerCase();
    const cs = S.customers.filter(c => !q || (c.name + ' ' + (c.phone || '') + ' ' + (c.email || '')).toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
    return `<div class="head"><h1>Customers</h1><div class="acts"><button class="pri" data-a="newCustomer">New customer</button></div></div>
      <div class="tools"><input type="search" placeholder="Search name, phone or email" value="${esc(filter.q)}" data-f="q" aria-label="Search customers"></div>
      <table><thead><tr><th>Name</th><th class="hm">Phone</th><th class="hm">Town</th><th class="r">Jobs</th><th class="r">Paid to date</th></tr></thead><tbody>
      ${cs.map(c => { const pr = S.properties.find(p => p.customer_id === c.id), inv = S.invoices.filter(i => i.customer_id === c.id);
        return `<tr data-cust="${c.id}"><td><b>${esc(c.name)}</b></td><td class="hm">${esc(c.phone || '')}</td><td class="hm">${esc((pr || {}).town || '')}</td><td class="r">${S.jobs.filter(j => j.customer_id === c.id).length}</td><td class="r money">${money(sum(inv, paidOf))}</td></tr>`; }).join('') || '<tr><td colspan="5" class="empty">No customers yet. Approving a quote adds one automatically.</td></tr>'}
      </tbody></table>`;
  },
  invoices() {
    const today = ymd(new Date());
    const is = S.invoices.filter(i => filter.inv === 'all' || (filter.inv === 'open' ? i.status === 'sent' : i.status === filter.inv)).sort((a, b) => b.number - a.number);
    const over = S.invoices.filter(i => i.status === 'sent' && i.due_date && i.due_date < today);
    return `<div class="head"><h1>Invoices</h1></div>
      ${over.length ? `<div class="banner"><b>${over.length} overdue</b> for ${money(sum(over, i => i.amount - paidOf(i)))}. Tap one to record a payment.</div>` : ''}
      <div class="tools"><select data-f="inv" aria-label="Filter invoices">${[['open','Unpaid'],['paid','Paid'],['void','Void'],['all','All']].map(o => `<option value="${o[0]}" ${filter.inv === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></div>
      <table><thead><tr><th>#</th><th>Customer</th><th class="hm">Due</th><th>Status</th><th class="r">Amount</th><th class="r hm">Balance</th></tr></thead><tbody>
      ${is.map(i => { const bal = i.amount - paidOf(i), od = i.status === 'sent' && i.due_date && i.due_date < today;
        return `<tr data-inv="${i.id}"><td>${esc(i.number)}</td><td><b>${esc((cust(i.customer_id) || {}).name || '—')}</b></td><td class="hm">${esc(i.due_date ? fmtDate(i.due_date) : '')}</td><td><span class="tag ${i.status === 'paid' ? 'go' : od ? 'warn' : i.status === 'void' ? 'mute' : ''}">${od ? 'overdue' : esc(i.status)}</span></td><td class="r">${money(i.amount)}</td><td class="r hm money">${money(bal)}</td></tr>`; }).join('') || '<tr><td colspan="6" class="empty">No invoices here. Finish a job to create one.</td></tr>'}
      </tbody></table>`;
  },
  team() {
    const rows = S.members.filter(m => m.active).map(m => { const xp = sum(S.xp_events.filter(x => x.user_id === m.user_id), x => x.points); const ls = S.leads.filter(l => l.owner_id === m.user_id);
      const rep = ls.filter(l => l.first_reply_at); return {m, xp, won: sum(ls.filter(l => l.stage === 'won'), l => l.value), n: ls.length, avg: rep.length ? sum(rep, l => (new Date(l.first_reply_at) - new Date(l.created_at)) / 1000) / rep.length : null}; }).sort((a, b) => b.xp - a.xp);
    return `<div class="head"><h1>Team</h1><div class="acts">${can('owner','manager') ? '<button class="pri" data-a="addMember">Add teammate</button>' : ''}</div></div>
      <div class="lb">${rows.map((r, i) => `<div class="lbr"><span class="num">${i + 1}</span>${av(r.m.user_id)}<div><b>${esc(r.m.display_name)}</b> <span class="tag mute">${esc(r.m.role)}</span><br><small style="color:var(--mute)">Level ${Math.floor(r.xp / 250) + 1} · ${r.xp} XP · ${r.n} leads · avg reply ${dur(r.avg)}</small><div class="bar"><i style="width:${(r.xp % 250) / 2.5}%"></i></div></div><span class="money">${money(r.won)}</span></div>`).join('')}</div>
      <p class="empty">XP is for recognition only and is kept separate from pay: 25 when a lead is contacted, 50 when quoted, 150 when won, 10 per finished follow-up. Each award can only happen once. Right column is won revenue.</p>`;
  },
  settings() {
    const cats = [...new Set(S.services.map(s => s.category))];
    const formUrl = new URL('request.html', location.href).href;
    return `<div class="head"><h1>Settings</h1></div>
      <div class="grid3" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">
      <form class="panel" data-form="company"><h3>Company</h3><label for="c-n">Name</label><input id="c-n" name="name" value="${esc(S.company.name)}" ${can('owner') || !LIVE ? '' : 'disabled'}>
        <label for="c-a">Service area</label><input id="c-a" name="service_area" value="${esc(S.company.service_area || '')}"><label for="c-p">Phone</label><input id="c-p" name="phone" value="${esc(S.company.phone || '')}">
        ${can('owner') || !LIVE ? '<p><button class="pri">Save</button></p>' : ''}<p class="empty">Company id: <code>${esc(S.company.id)}</code></p></form>
      <div class="panel"><h3>Website quote form</h3><p>Put this link on the Delco site, Google Business profile and Instagram bio. Requests land in Leads as New.</p><p><a href="${esc(formUrl)}" target="_blank" rel="noopener">${esc(formUrl)}</a></p>
        <button data-a="copy" data-v="${esc(formUrl)}">Copy link</button>
        ${LIVE ? '' : '<p class="empty">In demo mode the form saves to this browser so you can show it end to end.</p>'}</div>
      <div class="panel"><h3>Account</h3><p>${esc(LIVE ? api.userEmail : 'Demo user')} · ${esc(role())}</p>${LIVE ? '<button data-a="signOut">Sign out</button>' : '<button data-a="resetDemo">Reset demo data</button>'}</div>
      </div>
      <div class="head" style="margin-top:20px"><h2>Price book</h2>${can('owner','manager') ? '<button class="pri" data-a="newService">Add service</button>' : ''}</div>
      <p class="empty">Sample prices to start. Set Delco's real rates here; quotes pull from this list.</p>
      <table><thead><tr><th>Service</th><th class="hm">Category</th><th>Unit</th><th class="r">Price</th></tr></thead><tbody>
      ${cats.map(c => S.services.filter(s => s.category === c).map(s => `<tr data-svc="${s.id}"><td><b>${esc(s.name)}</b>${s.active ? '' : ' <span class="tag mute">hidden</span>'}</td><td class="hm">${esc(s.category)}</td><td>${esc(s.unit)}</td><td class="r">${money(s.price)}</td></tr>`).join('')).join('')}
      </tbody></table>`;
  }
};

// ---------- drawers ----------
function openDrawer(fn) { drawerFn = fn; fn(); $('#drawer').classList.add('on'); $('#scrim').classList.add('on'); }
function closeDrawer() { drawerFn = null; $('#drawer').classList.remove('on'); $('#scrim').classList.remove('on'); }
const D = html => { $('#drawer').innerHTML = '<button class="close" data-a="close">Close</button>' + html; };
const timeline = acts => `<ul class="log">${acts.sort((a, b) => b.created_at.localeCompare(a.created_at)).map(a => `<li><em>${esc({call: 'Call', text: 'Text', email: 'Email', note: 'Note', task: a.done_at ? 'Follow-up done' : 'Follow-up', system: 'System'}[a.kind])} · ${esc(a.created_by ? mname(a.created_by) : 'Delco OS')} · ${ago(a.created_at)}</em>${esc(a.body)}</li>`).join('') || '<li>No activity yet.</li>'}</ul>`;
const logForm = (field, id) => `<form class="panel" data-form="log" data-field="${field}" data-id="${id}" style="margin:12px 0"><h3>Log activity</h3>
  <div class="seg" role="radiogroup">${[['call','Call'],['text','Text'],['email','Email'],['note','Note'],['task','Follow-up']].map((k, i) => `<label style="margin:0"><input type="radio" name="kind" value="${k[0]}" ${i ? '' : 'checked'} style="width:auto;min-height:0"> ${k[1]}</label>`).join('')}</div>
  <textarea name="body" required placeholder="What happened, or what needs to happen" aria-label="Details"></textarea><label for="due">Follow-up date (for follow-ups)</label><input id="due" type="date" name="due"><p><button class="pri">Save</button></p></form>`;

function leadDrawer(id) {
  const l = S.leads.find(x => x.id === id); if (!l) return closeDrawer();
  const qs = S.quotes.filter(q => q.lead_id === l.id), reps = S.members.filter(m => m.active && ['owner','manager','sales'].includes(m.role));
  const reply = l.first_reply_at ? dur((new Date(l.first_reply_at) - new Date(l.created_at)) / 1000) : 'Not yet';
  D(`<h2>${esc(l.name)}</h2><p style="color:var(--mute)">${esc(l.service || '')} · came in ${ago(l.created_at)} from ${esc(l.source)}</p>
    <dl class="dl"><dt>Phone</dt><dd>${l.phone ? `<a href="tel:${esc(l.phone)}">${esc(l.phone)}</a>` : '—'}</dd><dt>Email</dt><dd>${esc(l.email || '—')}</dd><dt>Address</dt><dd>${esc([l.address, l.town].filter(Boolean).join(', ') || '—')}</dd>
    <dt>Value</dt><dd class="money">${money(l.value)}</dd><dt>First reply</dt><dd>${esc(reply)}</dd>${l.message ? `<dt>Message</dt><dd>${esc(l.message)}</dd>` : ''}</dl>
    <label for="own">Owner</label><select id="own" data-a="assign" data-id="${l.id}" ${can('owner','manager') ? '' : 'disabled'}><option value="">Unassigned</option>${reps.map(m => `<option value="${esc(m.user_id)}" ${m.user_id === l.owner_id ? 'selected' : ''}>${esc(m.display_name)}</option>`).join('')}</select>
    ${!l.owner_id && role() === 'sales' ? `<p><button data-a="claim" data-id="${l.id}">Claim this lead</button></p>` : ''}
    <label>Stage</label><div class="seg">${STAGES.map(([s, n]) => `<button class="sm ${l.stage === s ? 'on' : ''}" data-a="stage" data-id="${l.id}" data-s="${s}">${n}</button>`).join('')}</div>
    <p><button class="pri" data-a="newQuote" data-lead="${l.id}">Build a quote</button></p>
    ${qs.map(q => `<div class="item" data-quote="${q.id}"><div><b>Quote ${money(q.total)}</b><small>${ago(q.created_at)}</small></div><span class="tag">${esc(q.status)}</span></div>`).join('')}
    ${logForm('lead_id', l.id)}<h3>Timeline</h3>${timeline(S.activities.filter(a => a.lead_id === l.id))}`);
}

function quoteDrawer(id, leadId) {
  const q = id ? S.quotes.find(x => x.id === id) : null, l = S.leads.find(x => x.id === (q ? q.lead_id : leadId));
  const items = q ? S.quote_items.filter(i => i.quote_id === q.id) : [];
  const editable = !q || ['draft','sent'].includes(q.status);
  const svcOpts = S.services.filter(s => s.active).map(s => `<option value="${s.id}">${esc(s.category)}: ${esc(s.name)} (${money(s.price)} ${esc(s.unit)})</option>`).join('');
  const row = (i = {}) => `<tr><td><input name="desc" value="${esc(i.description || '')}" placeholder="Description" required aria-label="Description"></td><td style="width:80px"><input name="qty" type="number" min="0" step="any" value="${esc(i.qty ?? 1)}" aria-label="Quantity"></td><td style="width:100px"><input name="price" type="number" min="0" step="any" value="${esc(i.unit_price ?? 0)}" aria-label="Unit price"></td><td style="width:40px"><button type="button" class="sm" data-a="rmLine" aria-label="Remove line">✕</button></td></tr>`;
  D(`<h2>${q ? 'Quote' : 'New quote'}</h2><p style="color:var(--mute)">${esc(l ? l.name + ' · ' + (l.service || '') : q && cust(q.customer_id) ? cust(q.customer_id).name : 'Walk-in customer')}</p>
    <form data-form="quote" data-id="${q ? q.id : ''}" data-lead="${l ? l.id : ''}">
    ${editable ? `<label for="addsvc">Add from price book</label><select id="addsvc" data-a="addSvc"><option value="">Choose a service…</option>${svcOpts}</select>` : ''}
    <table class="lines" style="margin-top:10px"><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th></th></tr></thead><tbody id="lines">${items.length ? items.map(row).join('') : row({description: l ? l.service : '', qty: 1, unit_price: l ? l.value : 0})}</tbody></table>
    ${editable ? '<p><button type="button" class="sm" data-a="addLine">Add line</button></p>' : ''}
    <p class="num" style="font-size:34px;margin:12px 0" id="qtotal"></p>
    <label for="qn">Notes for the customer</label><textarea id="qn" name="notes">${esc(q ? q.notes || '' : '')}</textarea>
    ${editable ? '<p><button class="pri">Save and mark sent</button></p>' : ''}</form>
    ${q && q.status === 'sent' ? `<div class="seg"><button class="pri" data-a="approve" data-id="${q.id}">Customer approved: create job</button><button data-a="decline" data-id="${q.id}">Declined</button></div>` : ''}
    ${q && q.status === 'approved' ? `<p class="tag go">Approved ${ago(q.approved_at)}</p>` : ''}`);
  quoteTotal();
  if (!editable) $('#drawer').querySelectorAll('form input,form select,form textarea,form button').forEach(e => { e.disabled = true; });
  $('#drawer')._row = row;
}
function quoteTotal() { const rows = [...$('#drawer').querySelectorAll('#lines tr')]; const t = sum(rows, r => (+r.querySelector('[name=qty]').value || 0) * (+r.querySelector('[name=price]').value || 0)); const el = $('#qtotal'); if (el) el.textContent = money(t); return t; }

function jobDrawer(id) {
  const j = S.jobs.find(x => x.id === id); if (!j) return closeDrawer();
  const c = cust(j.customer_id), pr = S.properties.find(p => p.id === j.property_id), crew = S.job_crew.filter(x => x.job_id === j.id).map(x => x.user_id);
  const inv = S.invoices.find(i => i.job_id === j.id), mgr = can('owner','manager');
  D(`<h2>${esc(j.title)}</h2><p style="color:var(--mute)">${esc(c ? c.name : 'No customer')}${pr ? ' · ' + esc(pr.address + ', ' + (pr.town || '')) : ''}</p>
    <dl class="dl"><dt>Value</dt><dd class="money">${money(j.value)}</dd><dt>Date</dt><dd>${esc(fmtDate(j.scheduled_date))}</dd>${c && c.phone ? `<dt>Phone</dt><dd><a href="tel:${esc(c.phone)}">${esc(c.phone)}</a></dd>` : ''}</dl>
    ${can('owner','manager','sales') ? `<form class="panel" data-form="sched" data-id="${j.id}"><h3>Schedule</h3><div class="two"><div><label for="jd">Date</label><input id="jd" type="date" name="date" value="${esc(j.scheduled_date || '')}"></div><div><label for="jt">Start</label><input id="jt" type="time" name="time" value="${esc((j.start_time || '').slice(0, 5))}"></div></div>
      <label>Crew</label>${S.members.filter(m => m.active && ['crew','manager','owner'].includes(m.role)).map(m => `<label style="color:var(--ink);font-size:15px"><input type="checkbox" name="crew" value="${esc(m.user_id)}" ${crew.includes(m.user_id) ? 'checked' : ''} ${mgr ? '' : 'disabled'} style="width:auto;min-height:0"> ${esc(m.display_name)}</label>`).join('')}
      <p><button class="pri">Save schedule</button></p></form>` : ''}
    <label>Status</label><div class="seg">${JOB_ST.filter(s => s[0] !== 'unscheduled').map(([s, n]) => `<button class="sm ${j.status === s ? 'on' : ''}" data-a="jobStatus" data-id="${j.id}" data-s="${s}">${n}</button>`).join('')}</div>
    ${j.status === 'done' && !inv && can('owner','manager','bookkeeper') ? `<p><button class="pri" data-a="invoice" data-id="${j.id}">Create invoice for ${money(j.value)}</button></p>` : ''}
    ${inv ? `<div class="item" data-inv="${inv.id}"><div><b>Invoice #${esc(inv.number)}</b><small>${money(inv.amount)}</small></div><span class="tag ${inv.status === 'paid' ? 'go' : ''}">${esc(inv.status)}</span></div>` : ''}
    ${logForm('job_id', j.id)}<h3>Timeline</h3>${timeline(S.activities.filter(a => a.job_id === j.id))}`);
}

function custDrawer(id) {
  const c = id ? cust(id) : null, prs = c ? S.properties.filter(p => p.customer_id === c.id) : [];
  D(`<h2>${c ? esc(c.name) : 'New customer'}</h2>
    <form data-form="cust" data-id="${c ? c.id : ''}"><label for="cn">Name</label><input id="cn" name="name" required value="${esc(c ? c.name : '')}">
    <div class="two"><div><label for="cp">Phone</label><input id="cp" name="phone" type="tel" value="${esc(c ? c.phone || '' : '')}"></div><div><label for="ce">Email</label><input id="ce" name="email" type="email" value="${esc(c ? c.email || '' : '')}"></div></div>
    ${c ? '' : '<div class="two"><div><label for="ca">Address</label><input id="ca" name="address"></div><div><label for="ct">Town</label><input id="ct" name="town"></div></div>'}
    <label for="cno">Notes</label><textarea id="cno" name="notes">${esc(c ? c.notes || '' : '')}</textarea><p><button class="pri">Save</button></p></form>
    ${c ? `<h3>Properties</h3>${prs.map(p => `<p>${esc(p.address)}, ${esc(p.town || '')}</p>`).join('') || '<p class="empty">None yet.</p>'}
      <form data-form="prop" data-id="${c.id}" class="two"><input name="address" placeholder="Add an address" required aria-label="Address"><input name="town" placeholder="Town" aria-label="Town"><button>Add address</button></form>
      <h3 style="margin-top:14px">Jobs</h3>${S.jobs.filter(j => j.customer_id === c.id).map(j => `<div class="item" data-job="${j.id}"><div><b>${esc(j.title)}</b><small>${esc(fmtDate(j.scheduled_date))}</small></div><span class="money">${money(j.value)}</span></div>`).join('') || '<p class="empty">No jobs yet.</p>'}
      <h3 style="margin-top:14px">Invoices</h3>${S.invoices.filter(i => i.customer_id === c.id).map(i => `<div class="item" data-inv="${i.id}"><div><b>#${esc(i.number)}</b><small>${money(i.amount)}</small></div><span class="tag ${i.status === 'paid' ? 'go' : ''}">${esc(i.status)}</span></div>`).join('') || '<p class="empty">No invoices yet.</p>'}
      ${logForm('customer_id', c.id)}<h3>Timeline</h3>${timeline(S.activities.filter(a => a.customer_id === c.id))}` : ''}`);
}

function invDrawer(id) {
  const i = S.invoices.find(x => x.id === id); if (!i) return closeDrawer();
  const pays = S.payments.filter(p => p.invoice_id === i.id), bal = i.amount - paidOf(i), c = cust(i.customer_id), j = S.jobs.find(x => x.id === i.job_id);
  D(`<h2>Invoice #${esc(i.number)}</h2><p style="color:var(--mute)">${esc(c ? c.name : '')}${j ? ' · ' + esc(j.title) : ''}</p>
    <dl class="dl"><dt>Amount</dt><dd>${money(i.amount)}</dd><dt>Paid</dt><dd class="money">${money(paidOf(i))}</dd><dt>Balance</dt><dd><b>${money(bal)}</b></dd><dt>Due</dt><dd>${esc(i.due_date ? fmtDate(i.due_date) : '—')}</dd><dt>Status</dt><dd>${esc(i.status)}</dd></dl>
    ${i.status === 'sent' && can('owner','manager','bookkeeper') ? `<form class="panel" data-form="pay" data-id="${i.id}"><h3>Record a payment</h3><div class="two"><div><label for="pa">Amount</label><input id="pa" name="amount" type="number" min="0.01" step="0.01" value="${bal.toFixed(2)}" required></div>
      <div><label for="pm">Method</label><select id="pm" name="method">${['check','cash','card','ach','venmo','zelle','other'].map(m => `<option>${m}</option>`).join('')}</select></div></div><p><button class="pri">Record payment</button></p></form>
      <p><button data-a="void" data-id="${i.id}">Void invoice</button></p>` : ''}
    <h3>Payments</h3>${pays.map(p => `<div class="item"><div><b>${money(p.amount)}</b><small>${esc(p.method)} · ${ago(p.received_at)}</small></div></div>`).join('') || '<p class="empty">No payments yet.</p>'}
    <p class="empty">Payments here are records for tracking. Delco's books stay in its accounting software.</p>`);
}

function simpleForm(title, form, fields, values = {}) {
  D(`<h2>${esc(title)}</h2><form data-form="${form}" data-id="${esc(values.id || '')}">${fields.map(f => `<label for="f-${f[0]}">${esc(f[1])}</label>${f[2] === 'select' ? `<select id="f-${f[0]}" name="${f[0]}">${f[3].map(o => `<option value="${esc(o[0])}" ${String(values[f[0]] ?? '') === String(o[0]) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>` : f[2] === 'textarea' ? `<textarea id="f-${f[0]}" name="${f[0]}">${esc(values[f[0]] ?? '')}</textarea>` : `<input id="f-${f[0]}" name="${f[0]}" type="${f[2] || 'text'}" ${f[4] ? 'required' : ''} step="any" value="${esc(values[f[0]] ?? '')}">`}`).join('')}<p><button class="pri">Save</button></p></form>`);
}

// ---------- actions ----------
const A = {
  close: closeDrawer,
  newLead: () => openDrawer(() => simpleForm('New lead', 'lead', [['name','Name','text',0,1],['phone','Phone','tel'],['email','Email','email'],['address','Address'],['town','Town'],['service','What they want'],['value','Estimated value ($)','number'],['source','Source','select',[['phone','Phone call'],['referral','Referral'],['door','Door knock'],['instagram','Instagram'],['website','Website'],['manual','Other']]],['message','Notes','textarea']])),
  newCustomer: () => openDrawer(() => custDrawer(null)),
  newQuote: e => { const lead = e.dataset.lead; openDrawer(() => quoteDrawer(null, lead)); },
  newJob: () => openDrawer(() => simpleForm('New job', 'job', [['title','What is the job','text',0,1],['customer_id','Customer','select',[['', 'No customer']].concat(S.customers.map(c => [c.id, c.name]))],['value','Price ($)','number'],['date','Date','date']])),
  newService: () => openDrawer(() => simpleForm('Add service', 'svc', [['category','Category','text',0,1],['name','Service','text',0,1],['unit','Unit (each, per ft, flat)'],['price','Price ($)','number',0,1]], {unit: 'flat'})),
  addMember: () => openDrawer(() => simpleForm('Add teammate', 'member', [['member_email', LIVE ? 'Their email (they must sign in once first)' : 'Email', 'email', 0, 1], ['name','Name'], ['new_role','Role','select', (can('owner') ? [['manager','Manager']] : []).concat([['sales','Sales'],['crew','Crew'],['bookkeeper','Bookkeeper']])]])),
  stage: e => act(() => api.update('leads', e.dataset.id, {stage: e.dataset.s}), 'Stage updated'),
  claim: e => act(() => api.update('leads', e.dataset.id, {owner_id: S.me.user_id}), 'Lead is yours'),
  taskDone: e => act(() => api.update('activities', e.dataset.id, {done_at: now()}), 'Follow-up done: +10 XP'),
  jobStatus: e => act(() => api.update('jobs', e.dataset.id, {status: e.dataset.s, completed_at: e.dataset.s === 'done' ? now() : null}), 'Job updated'),
  invoice: e => { const j = S.jobs.find(x => x.id === e.dataset.id); act(() => api.insert('invoices', {job_id: j.id, customer_id: j.customer_id, amount: j.value, status: 'sent', due_date: ymd(addDays(new Date(), 14))}), 'Invoice created, due in 14 days'); },
  void: e => act(() => api.update('invoices', e.dataset.id, {status: 'void'}), 'Invoice voided'),
  decline: e => { const q = S.quotes.find(x => x.id === e.dataset.id); act(async () => { await api.update('quotes', q.id, {status: 'declined'}); if (q.lead_id) await api.update('leads', q.lead_id, {stage: 'lost'}); }, 'Marked declined'); },
  approve: e => {
    const q = S.quotes.find(x => x.id === e.dataset.id), l = S.leads.find(x => x.id === q.lead_id);
    act(async () => {
      let cid = q.customer_id || (l && l.customer_id), pid = null;
      if (!cid && l) { const c = await api.insert('customers', {name: l.name, phone: l.phone, email: l.email, source: l.source}); cid = c.id; if (l.address) pid = (await api.insert('properties', {customer_id: cid, address: l.address, town: l.town})).id; }
      if (cid && !pid) { const p = S.properties.find(x => x.customer_id === cid); pid = p ? p.id : null; }
      await api.update('quotes', q.id, {status: 'approved', approved_at: now(), customer_id: cid || null});
      const items = S.quote_items.filter(i => i.quote_id === q.id);
      await api.insert('jobs', {customer_id: cid || null, property_id: pid, quote_id: q.id, title: items.map(i => i.description).join(' + ') || 'Job', status: 'unscheduled', value: q.total});
      if (l) await api.update('leads', l.id, {stage: 'won', customer_id: cid, value: q.total});
    }, 'Approved. Job added to Schedule under "Needs a date"');
  },
  wk: e => { const n = +e.dataset.n; weekStart = n ? addDays(weekStart, n) : mondayOf(new Date()); render(); },
  addLine: () => { $('#lines').insertAdjacentHTML('beforeend', $('#drawer')._row()); quoteTotal(); },
  rmLine: e => { if ($('#lines').children.length > 1) e.closest('tr').remove(); quoteTotal(); },
  copy: e => { navigator.clipboard.writeText(e.dataset.v).then(() => toast('Link copied'), () => toast('Copy failed: select the link instead')); },
  signOut: () => api.signOut(),
  resetDemo: () => { api.reset(); act(async () => {}, 'Demo reset'); },
  sim: () => {
    const p = [['Sarah Kim','Downingtown','Roofline lights, 2-story',1590],['Jake Moretti','West Chester','House soft wash + driveway',550],['Olivia Chen','Malvern','Storefront lighting',1200],['Ryan Walsh','Exton','Half truck junk removal',325]][Math.floor(Math.random() * 4)];
    act(async () => {
      const l = await api.insert('leads', {name: p[0], town: p[1], service: p[2], value: p[3], phone: '(610) 555-0199', source: 'website', stage: 'new', owner_id: null, first_reply_at: null, message: 'Submitted the website quote form'});
      await api.insert('activities', {lead_id: l.id, kind: 'system', body: 'Lead came in from website: ' + p[2], created_by: null});
      setTimeout(() => act(async () => {
        const reps = S.members.filter(m => m.role === 'sales'); const r = reps[Math.floor(Math.random() * reps.length)];
        await api.update('leads', l.id, {owner_id: r.user_id});
        await api.insert('activities', {lead_id: l.id, kind: 'text', body: `Auto-reply (demo, not sent): Hi ${p[0].split(' ')[0]}, thanks for reaching out to Delco! ${r.display_name.split(' ')[0]} will call you shortly about your ${p[2].toLowerCase()}.`, created_by: r.user_id, created_at: new Date(Date.now() + 41000).toISOString()});
      }, 'Auto-reply logged 41 seconds after the form. Assigned to a rep.'), 2500);
    }, 'New website lead: ' + p[0]);
  }
};

// ---------- forms ----------
const F = {
  async lead(f, d) { await api.insert('leads', {name: d.name, phone: d.phone, email: d.email, address: d.address, town: d.town, service: d.service, value: +d.value || 0, source: d.source, message: d.message, stage: 'new', owner_id: role() === 'sales' ? S.me.user_id : null}); closeDrawer(); return 'Lead added'; },
  async log(f, d) { const r = {kind: d.kind, body: d.body, [f.dataset.field]: f.dataset.id, created_by: S.me.user_id}; if (d.kind === 'task') r.due_at = d.due ? parseYmd(d.due).toISOString() : now(); await api.insert('activities', r); return 'Logged'; },
  async cust(f, d) { if (f.dataset.id) { await api.update('customers', f.dataset.id, {name: d.name, phone: d.phone, email: d.email, notes: d.notes}); return 'Saved'; }
    const c = await api.insert('customers', {name: d.name, phone: d.phone, email: d.email, notes: d.notes, source: 'manual'}); if (d.address) await api.insert('properties', {customer_id: c.id, address: d.address, town: d.town}); drawerFn = () => custDrawer(c.id); return 'Customer added'; },
  async prop(f, d) { await api.insert('properties', {customer_id: f.dataset.id, address: d.address, town: d.town}); return 'Address added'; },
  async quote(f, d) {
    const rows = [...f.querySelectorAll('#lines tr')].map(r => ({description: r.querySelector('[name=desc]').value.trim(), qty: +r.querySelector('[name=qty]').value || 0, unit_price: +r.querySelector('[name=price]').value || 0})).filter(r => r.description);
    if (!rows.length) throw new Error('Add at least one line');
    const total = Math.round(sum(rows, r => r.qty * r.unit_price) * 100) / 100, lead = S.leads.find(l => l.id === f.dataset.lead);
    let q;
    if (f.dataset.id) { q = await api.update('quotes', f.dataset.id, {total, notes: d.notes, status: 'sent'}); await api.remove('quote_items', {quote_id: q.id}); }
    else q = await api.insert('quotes', {lead_id: lead ? lead.id : null, customer_id: lead ? lead.customer_id : null, total, notes: d.notes, status: 'sent', created_by: S.me.user_id});
    for (const r of rows) await api.insert('quote_items', {quote_id: q.id, ...r});
    if (lead) await api.update('leads', lead.id, {value: total, stage: ['new','contacted'].includes(lead.stage) ? 'quoted' : lead.stage, owner_id: lead.owner_id || S.me.user_id});
    drawerFn = () => quoteDrawer(q.id); return 'Quote saved: ' + money(total);
  },
  async sched(f, d) { const id = f.dataset.id, crew = [...f.querySelectorAll('[name=crew]:checked')].map(x => x.value);
    const j = S.jobs.find(x => x.id === id);
    await api.update('jobs', id, {scheduled_date: d.date || null, start_time: d.time || null, status: d.date ? (j.status === 'unscheduled' ? 'scheduled' : j.status) : 'unscheduled'});
    if (can('owner','manager')) { const cur = S.job_crew.filter(x => x.job_id === id).map(x => x.user_id);
      for (const u of cur.filter(u => !crew.includes(u))) await api.remove('job_crew', {job_id: id, user_id: u});
      for (const u of crew.filter(u => !cur.includes(u))) await api.insert('job_crew', {job_id: id, user_id: u}); }
    return 'Schedule saved'; },
  async job(f, d) { const c = d.customer_id || null, pr = c ? S.properties.find(p => p.customer_id === c) : null;
    await api.insert('jobs', {title: d.title, customer_id: c, property_id: pr ? pr.id : null, value: +d.value || 0, scheduled_date: d.date || null, status: d.date ? 'scheduled' : 'unscheduled'}); closeDrawer(); return 'Job added'; },
  async pay(f, d) { await api.insert('payments', {invoice_id: f.dataset.id, amount: +d.amount, method: d.method, received_at: now(), recorded_by: S.me.user_id}); return 'Payment recorded'; },
  async svc(f, d) { const r = {category: d.category, name: d.name, unit: d.unit || 'flat', price: +d.price || 0}; if (f.dataset.id) await api.update('services', f.dataset.id, {...r, active: d.active !== 'false'}); else await api.insert('services', {...r, active: true}); closeDrawer(); return 'Price book saved'; },
  async member(f, d) { await api.rpc('add_member', {member_email: d.member_email, new_role: d.new_role, name: d.name}); closeDrawer(); return 'Teammate added'; },
  async company(f, d) { await api.updateCompany(Object.fromEntries(Object.entries(d).filter(([k]) => k !== 'name' || can('owner') || !LIVE))); return 'Saved'; }
};

// ---------- events ----------
document.addEventListener('click', e => {
  const a = e.target.closest('[data-a]');
  if (a && a.tagName !== 'SELECT' && A[a.dataset.a]) { e.preventDefault(); return A[a.dataset.a](a); }
  if (e.target.closest('#scrim')) return closeDrawer();
  const t = e.target.closest('[data-lead],[data-job],[data-quote],[data-cust],[data-inv],[data-svc]');
  if (!t || e.target.closest('form')) return;
  if (t.dataset.lead && !t.matches('[data-a]')) return openDrawer(() => leadDrawer(t.dataset.lead));
  if (t.dataset.job) return openDrawer(() => jobDrawer(t.dataset.job));
  if (t.dataset.quote) return openDrawer(() => quoteDrawer(t.dataset.quote));
  if (t.dataset.cust) return openDrawer(() => custDrawer(t.dataset.cust));
  if (t.dataset.inv) return openDrawer(() => invDrawer(t.dataset.inv));
  if (t.dataset.svc && can('owner','manager')) { const s = S.services.find(x => x.id === t.dataset.svc); return openDrawer(() => simpleForm('Edit service', 'svc', [['category','Category','text',0,1],['name','Service','text',0,1],['unit','Unit'],['price','Price ($)','number',0,1],['active','Show in quotes','select',[['true','Yes'],['false','No (hidden)']]]], {...s, active: String(s.active)})); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.card')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.a === 'assign') return act(() => api.update('leads', t.dataset.id, {owner_id: t.value || null}), t.value ? 'Assigned to ' + mname(t.value) : 'Unassigned');
  if (t.dataset.a === 'addSvc' && t.value) { const s = S.services.find(x => x.id === t.value); const rows = $('#lines'); const first = rows.querySelector('tr');
    if (rows.children.length === 1 && first && !first.querySelector('[name=desc]').value) first.remove();
    rows.insertAdjacentHTML('beforeend', $('#drawer')._row({description: s.name, qty: 1, unit_price: s.price})); t.value = ''; quoteTotal(); }
  if (t.dataset.f) { filter[t.dataset.f] = t.value; render(); }
});
document.addEventListener('input', e => {
  if (e.target.closest('#lines')) quoteTotal();
  if (e.target.dataset.f === 'q') { filter.q = e.target.value; const pos = e.target.selectionStart; render(); const s = document.querySelector('[data-f=q]'); if (s) { s.focus(); s.setSelectionRange(pos, pos); } }
});
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
  const d = Object.fromEntries(new FormData(f)); const fn = F[f.dataset.form]; if (!fn) return;
  const btn = f.querySelector('button.pri'); if (btn) btn.disabled = true;
  let msg; act(async () => { msg = await fn(f, d); }).then(() => { if (msg) toast(msg); if (btn) btn.disabled = false; });
});
// drag and drop on the lead board
let dragId = null;
document.addEventListener('dragstart', e => { const c = e.target.closest && e.target.closest('.card[data-lead]'); if (c) { dragId = c.dataset.lead; e.dataTransfer.setData('text/plain', dragId); } });
document.addEventListener('dragover', e => { const col = e.target.closest && e.target.closest('.col[data-stage]'); if (col && dragId) { e.preventDefault(); document.querySelectorAll('.col').forEach(c => c.classList.toggle('over', c === col)); } });
document.addEventListener('drop', e => { const col = e.target.closest && e.target.closest('.col[data-stage]'); document.querySelectorAll('.col').forEach(c => c.classList.remove('over'));
  if (col && dragId) { e.preventDefault(); const l = S.leads.find(x => x.id === dragId); if (l && l.stage !== col.dataset.stage) act(() => api.update('leads', l.id, {stage: col.dataset.stage}), 'Moved to ' + col.dataset.stage); } dragId = null; });

// ---------- boot ----------
function screen(html) { $('#root').innerHTML = `<div class="center"><div class="panel">${html}</div></div>`; }
async function boot() {
  try {
    const {user} = await api.init();
    if (LIVE && !user) {
      screen(`<h1 style="font-size:28px">Delco OS</h1><p>Sign in with your work email. We'll email you a sign-in link.</p><form id="login"><label for="em">Email</label><input id="em" type="email" required autocomplete="email"><p><button class="pri" style="width:100%">Email me a sign-in link</button></p></form><p class="empty" id="lmsg"></p>`);
      $('#login').addEventListener('submit', async e => { e.preventDefault(); try { await api.signIn($('#em').value); $('#lmsg').textContent = 'Check your email for the sign-in link.'; } catch (err) { $('#lmsg').textContent = err.message; } });
      return;
    }
    if (LIVE) {
      const ms = await api.memberships();
      if (!ms.length) {
        screen(`<h1 style="font-size:26px">Welcome</h1><p>You're signed in as <b>${esc(api.userEmail)}</b> but not part of a company yet. If you work at Delco, ask the owner to add this email under Team.</p><p>Owner setting up for the first time? Create the company:</p><form id="mk"><label for="cn">Company name</label><input id="cn" required value="Delco Power Washing"><label for="yn">Your name</label><input id="yn" required><p><button class="pri" style="width:100%">Create company</button></p></form><p><button data-a="signOut">Sign out</button></p><p class="empty" id="mmsg"></p>`);
        $('#mk').addEventListener('submit', async e => { e.preventDefault(); try { await api.createCompany($('#cn').value, $('#yn').value); location.reload(); } catch (err) { $('#mmsg').textContent = err.message; } });
        return;
      }
      api.useCompany(ms[0].company_id);
    }
    S = await api.load();
    const v = location.hash.slice(1); if (VIEWS[v]) view = v;
    render();
  } catch (e) { console.error(e); screen(`<h2>Could not start</h2><p>${esc(e.message)}</p>`); }
}
boot();
})();
