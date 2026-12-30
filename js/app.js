import * as C from './calc.js';
import * as V from './vault.js';
import { sample } from './sample.js';
import { lineChart } from './chart.js';

const $ = s => document.querySelector(s), app = $('#app'), tabs = $('#tabs'), sheet = $('#sheet');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[c]);
const usd = n => n == null ? '' : (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
const usd0 = n => n == null ? '' : (n < 0 ? '-' : '') + '$' + Math.abs(Math.round(n)).toLocaleString('en-US');
const pct = n => n == null ? '' : (n * 100).toFixed(1) + '%';
const uid = () => crypto.randomUUID();
const dayLabel = d => new Date(d + 'T12:00').toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric' });
let data = null, demo = false, view = 'Spending', ym = C.today().slice(0, 7), range = 'avg', openedAt = 0;

function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); }
async function commit(msg) {
  render();
  if (demo) return msg && toast(msg + ' (sample only)');
  try { await V.save(data); msg && toast(msg); } catch { toast('Could not save. This browser is blocking or out of storage. Download a backup now.'); }
}
const opt = (list, cur) => list.map(x => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`; }).join('');
const field = (label, name, attrs = '', val = '') => `<label class="f"><span>${label}</span><input name="${name}" value="${esc(val)}" ${attrs}></label>`;
const moneyField = (label, name, val, extra = 'required') => field(label, name, `type="number" inputmode="decimal" step="0.01" autocomplete="off" ${extra}`, val);
const widths = root => root.querySelectorAll('[data-w]').forEach(e => { e.style.width = Math.max(0, Math.min(100, +e.dataset.w)) + '%'; });

// ---- lock screen ----
function gate(err = '') {
  data = null; demo = false; V.lock(); tabs.hidden = true; if (sheet.open) sheet.close();
  const has = V.exists();
  app.innerHTML = `<div class="gate"><h1>Five Year Ledger</h1>
    <p class="soft">${has ? 'Your ledger is encrypted on this device.' : 'Spending and investing in one place. Everything is encrypted and stays on this device.'}</p>
    <form id="gate"><input class="vh" type="text" autocomplete="username" value="ledger" tabindex="-1" aria-hidden="true">
    ${field(has ? 'Passcode' : 'Choose a passcode (8 characters or more)', 'pass', `type="password" required minlength="${has ? 1 : 8}" autocomplete="${has ? 'current' : 'new'}-password"`)}
    ${has ? '' : field('Type it again', 'again', 'type="password" required autocomplete="new-password"') + '<p class="small soft f">There is no reset. If you forget it, you will need a backup file and its passcode.</p>'}
    <p class="err" role="alert">${esc(err)}</p>
    <div class="row"><button class="btn">${has ? 'Unlock' : 'Create ledger'}</button><button type="button" class="btn alt" data-do="demo">Look around with sample data</button></div></form></div>`;
  $('#gate').onsubmit = async e => {
    e.preventDefault(); const f = new FormData(e.target), p = f.get('pass'), b = e.target.querySelector('.btn');
    if (!has && p !== f.get('again')) return e.target.querySelector('.err').textContent = 'The two passcodes are different.';
    b.disabled = true; b.textContent = has ? 'Unlocking' : 'Creating';
    try { if (has) data = await V.open(p); else { data = C.emptyVault(); await V.create(p, data); } start(); }
    catch (x) { gate(has ? 'That passcode does not open this ledger.' : 'This browser could not save the ledger. Private browsing can block it.'); }
  };
}
function start() { view = 'Spending'; ym = C.today().slice(0, 7); openedAt = Date.now(); tabs.hidden = false; render(); }

// ---- views ----
function render() {
  if (!data) return;
  tabs.innerHTML = ['Spending','Investing','Trends','Settings'].map(t => `<button data-do="tab" data-v="${t}"${t === view ? ' aria-current="page"' : ''}>${t}</button>`).join('');
  app.innerHTML = (demo ? '<div class="demo"><span>Sample data. Nothing you do here is saved.</span><button data-do="lock">Leave</button></div>' : '') + VIEWS[view]();
  widths(app); AFTER[view]?.();
}
const go = v => { view = v; render(); scrollTo(0, 0); };

function spending() {
  const m = C.month(data, ym), base = data.base[ym], bud = data.settings.budgets;
  const pay = C.sum([m.invested, -m.fromSavings]), all = Math.max(m.income, m.spent + pay, 1);
  const tx = data.txns.filter(t => t.date.startsWith(ym)).sort((a, b) => b.date.localeCompare(a.date));
  const todo = data.txns.filter(t => t.kind === 'expense' && !t.cat).length;
  let day = '', rows = '';
  for (const t of tx) { if (t.date !== day) { day = t.date; rows += `</ul><p class="day">${dayLabel(day)}</p><ul class="list">`; }
    rows += `<li><button class="line" data-do="edit" data-id="${esc(t.id)}"><span>${esc(t.note || t.cat || 'Income')}<small>${esc(t.kind === 'income' ? (t.biz ? 'Dropshipping income' : 'Income') : t.cat || 'Needs a category')}</small></span><span class="amt">${t.kind === 'income' ? '+' : ''}${usd(t.amount)}</span></button></li>`; }
  return `<div class="head"><h1>${C.monthLabel(ym)}</h1><div class="step"><button data-do="step" data-v="-1" aria-label="Previous month">‹</button><button data-do="step" data-v="1" aria-label="Next month"${ym >= C.today().slice(0, 7) ? ' disabled' : ''}>›</button></div></div>
  <section><div class="earned"><span>Earned</span><b>${usd(m.income)}</b></div>
    <div class="flow" role="img" aria-label="Of ${usd(m.income)} earned, ${usd(m.spent)} was spent, ${usd(pay)} invested and ${usd(m.net)} kept"><i class="f-spent" data-w="${m.spent / all * 100}"></i><i class="f-inv" data-w="${pay / all * 100}"></i><i class="f-kept" data-w="${Math.max(0, m.net) / all * 100}"></i></div>
    <dl class="split"><div><dt><i class="dot f-spent"></i>Spent</dt><dd>${usd(m.spent)}</dd></div><div><dt><i class="dot f-inv"></i>Invested</dt><dd>${usd(pay)}</dd></div><div><dt><i class="dot f-kept"></i>Net savings</dt><dd class="${m.net < 0 ? 'over' : ''}">${usd(m.net)}</dd></div></dl>
    ${m.fromSavings > 0 ? `<p class="small soft">Another ${usd(m.fromSavings)} moved from savings into investments. It isn't counted against net savings.</p>` : ''}
    <div class="row" id="add"><button class="btn" data-do="add">Add entry</button><button class="btn alt" data-do="bank">Import bank CSV</button></div></section>
  ${todo ? `<section><button class="line" data-do="sortout"><span>${todo} ${todo === 1 ? 'entry needs' : 'entries need'} a category</span><span class="amt">Sort now</span></button></section>` : ''}
  <section><h2>Where it went</h2><ul class="list">${C.PERSONAL.map(c => { const s = m.cats[c], b = bud[c] || 0; return `<li><div class="line"><span>${c}</span><span class="amt">${s == null ? '<span class="soft">not split out</span>' : usd(s)}${b ? `<small>${s != null && s > b ? `<span class="over">${usd0(s - b)} over ${usd0(b)}</span>` : `of ${usd0(b)}`}</small>` : ''}</span></div>${b && s != null ? `<div class="meter${s > b ? ' full' : ''}"><i data-w="${s / b * 100}"></i></div>` : ''}</li>`; }).join('')}
    ${m.other ? `<li><div class="line"><span>${m.imported ? 'Other' : 'Subscriptions'}${m.imported ? '<small>Subscriptions and anything not split out</small>' : ''}</span><span class="amt">${usd(m.other)}</span></div></li>` : ''}</ul></section>
  ${m.bizIn || m.bizOut ? `<section><h2>Dropshipping</h2><dl class="split"><div><dt>Income</dt><dd>${usd(m.bizIn)}</dd></div><div><dt>Spent</dt><dd>${usd(m.bizOut)}</dd></div><div><dt>Profit</dt><dd class="${m.bizProfit < 0 ? 'over' : ''}">${usd(m.bizProfit)}</dd></div></dl><p class="small soft">Already included in the totals above.</p></section>` : ''}
  <section><h2>Entries</h2>${rows ? `<ul class="list">${rows}</ul>`.replace('<ul class="list"></ul>', '') : `<p class="soft">${base ? 'This month came from the spreadsheet as totals. Anything you add here is counted on top.' : 'Nothing logged yet. Add an entry or import a bank CSV.'}</p>`}
    ${base?.log?.length ? `<details><summary>${base.log.length} spreadsheet rows (no dates)</summary><ul class="list">${base.log.map(l => `<li><div class="line"><span>${esc(l.cat || 'Income')}</span><span class="amt">${l.cat ? '' : '+'}${usd(l.amount)}</span></div></li>`).join('')}</ul></details>` : ''}</section>`;
}
function investing() {
  const p = C.portfolio(data), y = C.today().slice(0, 4), L = data.settings.limits, rows = C.investYears(data).reverse();
  const dep = [...data.deposits].sort((a, b) => b.date.localeCompare(a.date)), name = id => data.accounts.find(a => a.id === id)?.name || 'Removed account';
  const ly = data.settings.limitsYear;
  return `<div class="head"><h1>Investing</h1></div>
  <section><div class="earned"><span>Portfolio</span><b>${usd(p.value)}</b></div><p class="small ${p.gain < 0 ? 'over' : 'soft'}">${usd(p.gain)} ${p.gain < 0 ? 'below' : 'above'} the ${usd(p.principal)} you put in${p.pct == null ? '' : ` (${pct(p.pct)})`}</p><div class="chart" id="pf"></div>
    <div class="row"><button class="btn" data-do="deposit">Add deposit</button><button class="btn alt" data-do="values">Update values</button></div></section>
  <section><h2>Accounts</h2><ul class="list">${p.list.map(a => `<li><div class="line"><span>${esc(a.name)}<small>${esc(a.provider || C.TYPES[a.type])}${a.asOf ? `, as of ${dayLabel(a.asOf)}` : ''}</small></span><span class="amt">${usd(a.value)}<small class="${a.gain < 0 ? 'over' : ''}">${usd(a.gain)} (${pct(a.pct) || '0.0%'})</small></span></div></li>`).join('') || '<li class="soft">Add your accounts in Settings.</li>'}</ul></section>
  <section><h2>${ly} contribution limits</h2><ul class="list">${[['ira','Roth IRA'],['k401','401(k)'],['hsa','HSA']].map(([k, n]) => { const c = C.contributed(data, k, String(ly)), l = L[k]; return `<li><div class="line"><span>${n}<small>${usd0(Math.max(0, l - c))} left</small></span><span class="amt">${usd0(c)}<small>of ${usd0(l)}</small></span></div><div class="meter inv${c > l ? ' full' : ''}"><i data-w="${l ? c / l * 100 : 0}"></i></div></li>`; }).join('')}</ul><p class="small soft">Employer money counts toward the HSA limit, but not toward the 401(k) limit. If you log a match, the 401(k) bar will read high.</p></section>
  <section><h2>By year</h2><div class="scroll"><table><thead><tr><th>Year</th><th>Invested</th><th>Year end</th><th>Profit</th><th>Return</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r.y}</td><td>${usd0(r.invested)}</td><td>${usd0(r.end)}</td><td class="${r.profit < 0 ? 'over' : ''}">${usd0(r.profit)}</td><td>${pct(r.roi)}</td></tr>`).join('')}</tbody></table></div></section>
  <section><h2>Deposits</h2><ul class="list">${dep.slice(0, 12).map(d => `<li><button class="line" data-do="editdep" data-id="${esc(d.id)}"><span>${esc(name(d.account))}<small>${new Date(d.date + 'T12:00').toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' })}${d.source === 'savings' ? ', from savings' : ''}</small></span><span class="amt">${usd(d.amount)}</span></button></li>`).join('') || '<li class="soft">No deposits yet.</li>'}</ul>${dep.length > 12 ? `<p class="small soft">Showing the latest 12 of ${dep.length}.</p>` : ''}</section>`;
}
function trendsView() {
  const t = C.trends(data, range), ys = C.yearsIn(data).filter(y => C.yearRow(data, y).tracked), bud = data.settings.budgets;
  const avg = c => { const x = t.map(r => r.cats[c]).filter(n => n != null); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; };
  return `<div class="head"><h1>Trends</h1><select id="range" aria-label="Which years"><option value="avg">Average of all years</option>${opt(ys, range)}</select></div>
  <section><h2>Income and personal spending</h2><div class="legend"><span><i class="dot f-inv"></i>Income</span><span><i class="dot f-spent"></i>Personal spending</span></div><div class="chart" id="io"></div>
  <div class="scroll"><table><thead><tr><th>Month</th><th>Income</th><th>Spent</th><th>Net savings</th><th>Kept</th><th>Portfolio</th></tr></thead><tbody>${t.map(r => `<tr><td>${r.name.slice(0, 3)}</td><td>${usd0(r.income)}</td><td>${usd0(r.personal)}</td><td class="${r.net < 0 ? 'over' : ''}">${usd0(r.net)}</td><td>${pct(r.kept)}</td><td>${usd0(r.portfolio)}</td></tr>`).join('')}</tbody></table></div><p class="small soft">${range === 'avg' ? 'A month joins the average once it is over. ' : ''}Kept is the share of income you didn't spend, so it includes money invested.</p></section>
  <section><h2>Monthly average by category</h2><ul class="list">${C.PERSONAL.map(c => { const a = avg(c), b = bud[c] || 0; return `<li><div class="line"><span>${c}</span><span class="amt">${a == null ? '<span class="soft">no data</span>' : usd(a)}${b ? `<small class="${a > b ? 'over' : ''}">${a > b ? `${usd0(a - b)} over ${usd0(b)}` : `of ${usd0(b)}`}</small>` : ''}</span></div>${b && a != null ? `<div class="meter${a > b ? ' full' : ''}"><i data-w="${a / b * 100}"></i></div>` : ''}</li>`; }).join('')}</ul></section>
  <section><h2>Portfolio value</h2><div class="chart" id="pv"></div></section>
  <section><h2>Year totals</h2><div class="scroll"><table><thead><tr><th>Year</th><th>Income</th><th>Spent</th><th>Invested</th><th>Net savings</th><th>Dropshipping</th></tr></thead><tbody>${ys.map(y => { const r = C.yearRow(data, y); return `<tr><td>${y}</td><td>${usd(r.income)}</td><td>${usd(r.spent)}</td><td>${usd(r.invested)}</td><td>${usd(r.net)}</td><td>${usd(r.bizIn - r.bizOut)}</td></tr>`; }).join('')}</tbody></table></div></section>`;
}
function settings() {
  const s = data.settings;
  return `<div class="head"><h1>Settings</h1>${demo ? '' : '<button class="btn alt" data-do="lock">Lock</button>'}</div>
  <section><h2>Your data</h2><p class="small soft">Stored only in this browser. Download a backup regularly, because clearing browser data erases the ledger.</p><div class="row" id="io-row"><button class="btn" data-do="backup">Download backup</button><button class="btn alt" data-do="import">Import a file</button></div></section>
  <section><h2>Monthly budgets</h2><button class="line" data-do="budgets"><span>${usd(C.sum(Object.values(s.budgets)))} across ${C.PERSONAL.length} categories</span><span class="amt">Edit</span></button></section>
  <section><h2>Subscriptions</h2><p class="small soft">Counted as spent every month, so don't log them again.</p><ul class="list">${s.subscriptions.map((x, i) => `<li><button class="line" data-do="sub" data-id="${i}"><span>${esc(x.name)}</span><span class="amt">${usd(x.amount)}</span></button></li>`).join('')}<li><button class="line" data-do="sub" data-id="new"><span>Add a subscription</span></button></li></ul></section>
  <section><h2>Accounts</h2><ul class="list">${data.accounts.map(a => `<li><button class="line" data-do="acct" data-id="${esc(a.id)}"><span>${esc(a.name)}<small>${esc(a.provider || '')}</small></span><span class="amt">Edit</span></button></li>`).join('')}<li><button class="line" data-do="acct" data-id="new"><span>Add an account</span></button></li></ul></section>
  <section><h2>Contribution limits</h2><button class="line" data-do="limits"><span>${s.limitsYear}: IRA ${usd0(s.limits.ira)}, 401(k) ${usd0(s.limits.k401)}, HSA ${usd0(s.limits.hsa)}</span><span class="amt">Edit</span></button></section>
  <section><h2>Bank connections</h2><p class="small soft">Live connections need a private server to hold the keys, so they arrive with the home server version. Until then, import CSV files from your bank on the Spending page.</p></section>
  ${demo ? '' : '<section><h2>Erase</h2><p class="small soft">Removes the ledger from this device. Backups you downloaded are not affected.</p><button class="btn bad" data-do="erase">Erase this ledger</button></section>'}`;
}
const VIEWS = { Spending:spending, Investing:investing, Trends:trendsView, Settings:settings };
const AFTER = {
  Investing() { const now = C.today().slice(0, 7), ms = []; for (let i = 23; i >= 0; i--) ms.push(C.shift(now, -i)); const vals = ms.map(m => C.portfolioAt(data, m)); const a = vals.findIndex(v => v != null);
    lineChart($('#pf'), ms.slice(Math.max(0, a)).map(C.monthLabel), [{ name:'Portfolio', color:'--inv', values:vals.slice(Math.max(0, a)) }], usd, false); },
  Trends() { const t = C.trends(data, range), n = t.map(r => r.name); lineChart($('#io'), n, [{ name:'Income', color:'--inv', values:t.map(r => r.income) }, { name:'Personal', color:'--spent', values:t.map(r => r.personal) }], usd0);
    lineChart($('#pv'), n, [{ name:'Portfolio', color:'--inv', values:t.map(r => r.portfolio) }], usd0, false); $('#range').onchange = e => { range = e.target.value; render(); }; } };

// ---- dialogs ----
function ask(title, body, save, { label = 'Save', del = null } = {}) {
  sheet.innerHTML = `<form><h2>${title}</h2>${body}<p class="err" role="alert"></p><div class="row"><button class="btn">${label}</button><button type="button" class="btn alt" data-do="close">Cancel</button>${del ? '<button type="button" class="btn bad" id="del">Delete</button>' : ''}</div></form>`;
  const f = sheet.querySelector('form');
  f.onsubmit = async e => { e.preventDefault(); try { const r = await save(new FormData(f), f); if (r !== false) sheet.close(); } catch (x) { f.querySelector('.err').textContent = x.message; } };
  if (del) $('#del').onclick = () => { const b = $('#del'); if (b.dataset.sure) { sheet.close(); del(); } else { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; } };
  if (!sheet.open) sheet.showModal(); return f;
}
const num = (f, k) => { const n = Math.round(parseFloat(f.get(k)) * 100) / 100; if (!Number.isFinite(n)) throw new Error('Enter an amount.'); return n; };
function entry(t) {
  const isNew = !t; t ||= { kind:'expense', date:ym === C.today().slice(0, 7) ? C.today() : `${ym}-01`, cat:'' };
  const f = ask(isNew ? 'Add entry' : 'Edit entry', `<div class="seg"><label><input type="radio" name="kind" value="expense"${t.kind === 'expense' ? ' checked' : ''}>Spent</label><label><input type="radio" name="kind" value="income"${t.kind === 'income' ? ' checked' : ''}>Earned</label></div>
    ${moneyField('Amount', 'amount', t.amount ?? '', 'required autofocus')}<label class="f" id="cat"><span>Category</span><select name="cat"><option value="">Choose one</option>${opt(C.CATS.map(c => [c, c === 'Business' ? 'Business (dropshipping)' : c]), t.cat)}</select></label>
    <label class="check" id="biz"><input type="checkbox" name="biz"${t.biz ? ' checked' : ''}>From dropshipping</label>${field('Where or what', 'note', 'type="text" autocomplete="off"', t.note)}${field('Date', 'date', 'type="date" required', t.date)}`,
    d => { const kind = d.get('kind'), cat = kind === 'expense' ? d.get('cat') : null; if (kind === 'expense' && !cat) throw new Error('Choose a category.');
      const n = { ...t, id:t.id || uid(), kind, cat, biz:kind === 'income' && !!d.get('biz'), amount:num(d, 'amount'), note:d.get('note').trim(), date:d.get('date') };
      if (n.amount === 0) throw new Error('Enter an amount other than zero.');
      isNew ? data.txns.push(n) : data.txns[data.txns.findIndex(x => x.id === t.id)] = n; ym = n.date.slice(0, 7) <= C.today().slice(0, 7) ? n.date.slice(0, 7) : ym; commit(isNew ? 'Entry added' : 'Entry saved'); },
    { label:isNew ? 'Add entry' : 'Save', del:isNew ? null : () => { data.txns = data.txns.filter(x => x.id !== t.id); commit('Entry deleted'); } });
  const flip = () => { const k = f.kind.value; $('#cat').hidden = k !== 'expense'; $('#biz').hidden = k !== 'income'; }; f.addEventListener('change', flip); flip();
}
function deposit(d) {
  if (!data.accounts.length) return toast('Add an account in Settings first.');
  const isNew = !d; d ||= { date:C.today(), account:data.accounts[0].id, source:'pay' };
  ask(isNew ? 'Add deposit' : 'Edit deposit', `<label class="f"><span>Account</span><select name="account">${opt(data.accounts.map(a => [a.id, a.name]), d.account)}</select></label>${moneyField('Amount (negative for a withdrawal)', 'amount', d.amount ?? '')}${field('Date', 'date', 'type="date" required', d.date)}
    <label class="check"><input type="checkbox" name="sav"${d.source === 'savings' ? ' checked' : ''}><span>This was moved from savings, not taken from a paycheck</span></label><p class="small soft f">Paycheck deposits are added to what you earned that month. Moves from savings change neither income nor net savings.</p>`,
    f => { const n = { ...d, id:d.id || uid(), account:f.get('account'), amount:num(f, 'amount'), date:f.get('date'), source:f.get('sav') ? 'savings' : 'pay' }; isNew ? data.deposits.push(n) : data.deposits[data.deposits.findIndex(x => x.id === d.id)] = n; commit(isNew ? 'Deposit added' : 'Deposit saved'); },
    { label:isNew ? 'Add deposit' : 'Save', del:isNew ? null : () => { data.deposits = data.deposits.filter(x => x.id !== d.id); commit('Deposit deleted'); } });
}
function values() {
  if (!data.accounts.length) return toast('Add an account in Settings first.');
  ask('Update values', field('As of', 'date', 'type="date" required', C.today()) + data.accounts.map((a, i) => moneyField(esc(a.name), 'a' + i, C.account(data, a).value)).join(''), f => {
    const date = f.get('date'); data.accounts.forEach((a, i) => { a.values = (a.values || []).filter(s => s.date !== date); a.values.push({ date, value:num(f, 'a' + i) }); }); commit('Values updated'); });
}
function account(id) {
  const a = data.accounts.find(x => x.id === id), t = a || { type:'hsa' }, used = a && data.deposits.some(d => d.account === a.id);
  ask(a ? 'Edit account' : 'Add account', field('Name', 'name', 'type="text" required', t.name) + `<label class="f"><span>Type</span><select name="type">${opt(Object.entries(C.TYPES), t.type)}</select></label>` + field('Held at', 'provider', 'type="text"', t.provider) + (used ? '<p class="small soft f">Accounts with deposits stay, so your history adds up.</p>' : ''),
    f => { const n = { name:f.get('name').trim(), type:f.get('type'), provider:f.get('provider').trim() }; a ? Object.assign(a, n) : data.accounts.push({ id:uid(), values:[], ...n }); commit('Account saved'); },
    { del:a && !used ? () => { data.accounts = data.accounts.filter(x => x !== a); commit('Account deleted'); } : null });
}
function sub(i) {
  const s = data.settings.subscriptions, x = s[i];
  ask(x ? 'Edit subscription' : 'Add subscription', field('Name', 'name', 'type="text" required', x?.name) + moneyField('Per month', 'amount', x?.amount ?? ''), f => { const n = { name:f.get('name').trim(), amount:num(f, 'amount') }; x ? s[i] = n : s.push(n); commit('Subscription saved'); }, { del:x ? () => { s.splice(i, 1); commit('Subscription deleted'); } : null });
}
function pick(accept) { return new Promise(r => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => r(i.files[0] || null); i.click(); }); }
function review(rows, dupes) {
  if (!rows.length) return toast(dupes ? `All ${dupes} rows are already in your ledger.` : 'No transactions found in that file.');
  ask(`Review ${rows.length} ${rows.length === 1 ? 'row' : 'rows'}`, `<p class="small soft f">Transfers and card payments start as "Leave out" so they aren't counted twice.${dupes ? ` ${dupes} already in your ledger were skipped.` : ''}</p><ul class="list bank">${rows.map((r, i) => `<li><div class="row"><span>${esc(r.note)}<br><span class="small soft">${dayLabel(r.date)}</span></span><b>${r.kind === 'income' ? '+' : ''}${usd(r.amount)}</b></div><select name="r${i}" aria-label="Category for ${esc(r.note)}">${opt(r.kind === 'income' ? [['keep','Income'],['biz','Dropshipping income'],['skip','Leave out']] : [['','Decide later'], ...C.CATS, ['skip','Leave out']], r.skip ? 'skip' : r.kind === 'income' ? 'keep' : r.cat)}</select></li>`).join('')}</ul>`,
    f => { let n = 0; rows.forEach((r, i) => { const c = f.get('r' + i); if (c === 'skip') return; n++; data.txns.push({ id:uid(), date:r.date, amount:r.amount, kind:r.kind, note:r.note, bank:r.bank, cat:r.kind === 'expense' ? c : null, biz:c === 'biz' }); }); commit(`${n} added`); }, { label:'Add to ledger' });
}
const looksRight = d => d && d.v === 1 && Array.isArray(d.txns) && Array.isArray(d.deposits) && Array.isArray(d.accounts) && d.settings?.budgets && d.settings?.limits && d.base && d.years;
async function importFile() {
  const file = await pick('.json,application/json'); if (!file) return;
  let o; try { o = JSON.parse(await file.text()); } catch { return toast('That file is not a ledger file.'); }
  const apply = (d, f) => { if (!looksRight(d)) throw new Error('That file is not a ledger file.'); data = d; ym = C.today().slice(0, 7); commit('Ledger imported'); };
  const warn = data.txns.length || data.deposits.length || Object.keys(data.base).length ? '<p class="f">This replaces everything in the ledger now.</p>' : '<p class="f">Ready to load this file into your ledger.</p>';
  if (o.ledger) ask('Import backup', warn + field('Passcode for this backup', 'pass', 'type="password" required autocomplete="off"'), async f => { const mine = f.get('pass'); let d; try { d = await V.open(mine, JSON.stringify(o), false); } catch { throw new Error('That passcode does not open this backup.'); } apply(d); }, { label:'Import' });
  else ask('Import file', warn, () => { if (!looksRight(o)) throw new Error('That file is not a ledger file.'); apply(o); }, { label:'Import' });
}
async function backup() {
  if (demo) return toast('Leave the sample to back up your own ledger.');
  const u = URL.createObjectURL(new Blob([await V.seal(data)], { type:'application/json' })), a = document.createElement('a'); a.href = u; a.download = `ledger-backup-${C.today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); toast('Encrypted backup downloaded');
}

const ACT = {
  tab:e => go(e.v), step:e => { ym = C.shift(ym, +e.v); render(); }, add:() => entry(), edit:e => entry(data.txns.find(t => t.id === e.id)),
  sortout() { const t = data.txns.find(t => t.kind === 'expense' && !t.cat); if (t) entry(t); },
  async bank() { const f = await pick('.csv,text/csv'); if (!f) return; try { const r = C.readBank(await f.text(), data); review(r.rows, r.dupes); } catch (x) { toast(x.message); } },
  deposit:() => deposit(), editdep:e => deposit(data.deposits.find(d => d.id === e.id)), values, acct:e => account(e.id), sub:e => sub(e.id === 'new' ? -1 : +e.id),
  budgets() { ask('Monthly budgets', C.PERSONAL.map((c, i) => moneyField(c, 'b' + i, data.settings.budgets[c] ?? 0)).join(''), f => { C.PERSONAL.forEach((c, i) => data.settings.budgets[c] = num(f, 'b' + i)); commit('Budgets saved'); }); },
  limits() { const L = data.settings.limits; ask('Contribution limits', field('Year', 'y', 'type="number" required', data.settings.limitsYear) + moneyField('IRA', 'ira', L.ira) + moneyField('401(k), your own contributions', 'k401', L.k401) + moneyField('HSA', 'hsa', L.hsa), f => { data.settings.limitsYear = +f.get('y'); for (const k of ['ira','k401','hsa']) L[k] = num(f, k); commit('Limits saved'); }); },
  backup, import() { demo ? toast('Leave the sample to import your own file.') : importFile(); }, close:() => sheet.close(), lock:() => gate(), demo() { demo = true; data = sample(); start(); },
  erase() { ask('Erase this ledger?', '<p class="f">Everything on this device will be gone. Without a backup file it can’t be recovered.</p>', () => { V.erase(); setTimeout(() => gate(), 0); }, { label:'Erase ledger' }); } };
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) ACT[b.dataset.do]?.(b.dataset); });
let away = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) away = Date.now(); else if (data && !demo && Date.now() - away > 5 * 60e3) gate('Locked after 5 minutes away.'); });
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => data && !sheet.open && AFTER[view]?.(), 150); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
gate();
