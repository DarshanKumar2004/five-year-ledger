// Draws the ledger the way the spreadsheet looks: same columns, colors and places.
import * as C from '../js/calc.js';
import { demo } from './demo.js';
const v = demo(), now = C.today(), grid = document.getElementById('grid');
let tab = 'Spending Habits', year = now.slice(0, 4), mon = +now.slice(5, 7);
const usd = n => n == null ? '' : (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
const pct = (n, d = 2) => n == null || !isFinite(n) ? '' : (n * 100).toFixed(d) + '%';
const col = n => { let s = ''; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
const num = c => [...c].reduce((t, x) => t * 26 + x.charCodeAt(0) - 64, 0) - 1;
const day = d => `${+d.slice(5, 7)}/${+d.slice(8)}/${d.slice(0, 4)}`, ymOf = m => `${year}-${String(m).padStart(2, '0')}`;
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };

let cells;
const put = (c, r, text, cls = '', make) => { cells[c + r] = { text, cls, make }; };
const row = (c, r, list, cls) => list.forEach((x, i) => put(col(num(c) + i), r, x, typeof cls === 'function' ? cls(i) : cls));
const head = (c, r, list, color = 'gold') => row(c, r, list, `h b ${color}`);
const fill = (a, b, r1, r2, cls) => { for (let r = r1; r <= r2; r++) for (let i = num(a); i <= num(b); i++) put(col(i), r, '', typeof cls === 'function' ? cls(r) : cls); };
const P = i => i ? 'b peach r' : 'b peach';
const read = s => { const n = parseFloat(String(s).replace(/[$,\s]/g, '')); return isFinite(n) ? Math.round(n * 100) / 100 : null; };
const box = (label, value, done) => () => { const e = el('input'); e.value = value; e.inputMode = 'decimal'; e.setAttribute('aria-label', label); e.onfocus = () => e.select(); e.onchange = () => { done(read(e.value)); draw(); }; return e; };
const pick = (label, list, value, done) => () => { const e = el('select'); e.setAttribute('aria-label', label); for (const [k, t] of list) { const o = el('option', '', t); o.value = k; o.selected = String(k) === String(value); e.append(o); } e.onchange = () => { done(e.value); draw(); }; return e; };

function spending() {
  const now12 = C.MONTHS.map((_, i) => C.month(v, ymOf(i + 1))), m = now12[mon - 1], avg = C.trends(v), b = v.settings.budgets, last = 69;
  // Log of the chosen month
  head('A', 1, ['Income', 'Spending', 'Category']);
  const list = v.txns.filter(t => t.date.startsWith(m.ym)).sort((x, y) => x.date.localeCompare(y.date)), cats = [['', ''], ...C.CATS.map(c => [c, c])];
  const date = m.ym === now.slice(0, 7) ? now : `${m.ym}-28`;
  for (let r = 2; r <= last; r++) {
    const t = list[r - 2], edit = kind => n => { if (t && !n) v.txns.splice(v.txns.indexOf(t), 1); else if (t) Object.assign(t, { amount:n, kind }); else if (n) v.txns.push({ id:'n' + Math.random(), date, kind, amount:n, cat:'' }); };
    const free = !t || t.kind === 'income', free2 = !t || t.kind === 'expense';
    put('A', r, '', 'b peach r in', free ? box(`Income, row ${r}`, t ? usd(t.amount) : '', edit('income')) : null);
    put('B', r, '', 'b peach r in', free2 ? box(`Spending, row ${r}`, t ? usd(t.amount) : '', edit('expense')) : null);
    put('C', r, t?.biz ? 'Business' : '', t?.kind === 'expense' ? 'b peach in' : 'b peach', t?.kind === 'expense' ? pick(`Category, row ${r}`, cats, t.cat, x => { t.cat = x; }) : null);
  }
  // Months and years
  head('E', 1, ['Month', 'Total Income', 'Total Spent', 'Total Invested', 'Net Savings']);
  head('E', 22, ['Month', 'Total Income', 'Total Spent', 'Total Profit']);
  now12.forEach((x, i) => { const on = x.has || x.subs; row('E', i + 2, [C.MONTHS[i], ...[x.income, x.spent, x.invested, x.net].map(n => on ? usd(n) : '')], P); row('E', i + 23, [C.MONTHS[i], usd(x.bizIn), usd(x.bizOut), usd(x.bizProfit)], P); });
  head('E', 15, ['Year', 'Total Income', 'Total Spent', 'Total Invested', 'Net Savings']);
  head('E', 36, ['Year', 'Total Income', 'Total Spent', 'Total Profit']);
  for (let i = 0; i < 5; i++) { const y = String(+now.slice(0, 4) - 1 + i), t = C.yearRow(v, y), f = n => t.tracked ? usd(n) : ''; row('E', 16 + i, [y, f(t.income), f(t.spent), f(t.invested), f(t.net)], 'b peach r'); row('E', 37 + i, [y, f(t.bizIn), f(t.bizOut), t.tracked ? usd(t.bizIn - t.bizOut) : ''], 'b peach r'); }
  // Budgets
  const small = ['Groceries', 'Eating out', 'Cleaning/Misc', 'Car Expense', 'Car Payment'], add = (o, k) => C.sum(k, c => o[c]);
  const line = (r, name, plan, spent, set) => { row('K', r, [name, usd(plan), usd(spent), usd(plan - spent)], P); if (set) put('L', r, '', 'b peach r in', box(`${name} budget`, usd(plan), n => set(n || 0))); };
  const own = c => n => { b[c] = n; }, extra = c => n => { v.plan[c] = n; };
  head('K', 1, ['Category', 'Monthly Budget', 'Actual Spent', 'Remaining']); head('K', 11, ['Category', 'Monthly Budget', 'Actual Spent', 'Remaining']);
  line(2, 'Housing', b.Housing, m.cats.Housing, own('Housing')); line(3, 'Essentials', add(b, small), add(m.cats, small)); line(4, 'Discretionary', b.Discretionary, m.cats.Discretionary, own('Discretionary'));
  line(5, 'Investing', v.plan.Investing, m.invested, extra('Investing')); line(6, 'Emergency Savings', v.plan['Emergency Savings'], v.plan['Emergency Savings'], extra('Emergency Savings'));
  const subs = C.sum(v.settings.subscriptions, s => s.amount); line(7, 'Subscriptions', subs, m.subs); line(8, 'Health Contributions', v.plan['Health Contributions'], v.plan['Health Contributions'], extra('Health Contributions'));
  row('K', 9, ['Business', usd(0), usd(m.cats.Business), 'x'], P); small.forEach((c, i) => line(12 + i, c, b[c], m.cats[c], own(c)));
  put('K', 18, 'Tracking Year', 'h b gold'); put('L', 18, '', 'b yellow in year', pick('Tracking year', C.yearsIn(v).map(y => [y, y]), year, y => { year = y; if (ymOf(mon) > now.slice(0, 7)) mon = +now.slice(5, 7); }));
  put('K', 19, 'Tracking Month', 'h b gold'); put('L', 19, '', 'b yellow in year', pick('Tracking month', C.MONTHS.map((x, i) => [i + 1, x]), mon, x => { mon = +x; }));
  fill('O', 'O', 1, last, 'black');
  // Averages over the years
  const order = ['Groceries', 'Eating out', 'Cleaning/Misc', 'Car Expense', 'Car Payment', 'Housing', 'Discretionary', 'Business'];
  head('P', 1, ['Month', ...order, 'Other', 'Personal Spent', '% Income Kept', 'Portfolio Value', 'Total Income']);
  avg.forEach((a, i) => row('P', i + 2, [a.name, ...order.map(c => a.n ? usd(a.cats[c]) : ''), usd(a.other), usd(a.personal), pct(a.kept, 1), usd(a.portfolio), usd(a.income)], P));
  head('P', 15, ['Category', 'Avg Per Month', 'Monthly Budget', 'Avg Remaining', 'Highest Month', 'Highest Avg']);
  const per = order.slice(0, 7).map((c, i) => {
    const got = avg.filter(a => a.cats[c] != null && a.n), mean = got.length ? C.sum(got, a => a.cats[c]) / got.length : null, top = got.reduce((x, y) => !x || y.cats[c] > x.cats[c] ? y : x, null);
    row('P', 16 + i, [c, usd(mean), usd(b[c]), mean == null ? '' : usd(b[c] - mean), top?.name || '', usd(top?.cats[c])], j => j === 0 || j === 4 ? 'b peach' : 'b peach r'); return mean || 0;
  });
  const names = C.MONTHS.map(x => x.slice(0, 3));
  return { cols:[78,80,110,20,84,115,105,125,110,20,170,140,115,100,20,125,125,125,125,125,125,125,125,125,125,130,140,140,140], rows:last, charts:[
    ['P', 24, 740, 370, 'Average spending by category', order.slice(0, 7), [['Average per month', per]], true],
    ['V', 24, 740, 370, 'Average income and spending', names, [['Total income', avg.map(a => a.income)], ['Personal spent', avg.map(a => a.personal)]]],
    ['P', 43, 740, 370, 'Average portfolio value', names, [['Portfolio value', avg.map(a => a.portfolio)]]]] };
}

function investing() {
  const rows = 45, sign = n => n < 0 ? 'down' : 'up', shade = r => r % 2 ? 'peach' : 'orange', p = C.portfolio(v);
  for (const [i, [at, color, title]] of [['A', 'gold', 'Roth IRA'], ['E', 'green', 'Brokerage Investment'], ['I', 'sky', 'Roth 401k Investment'], ['M', 'tan', 'HSA Investment']].entries()) {
    const a = p.list[i], [d, t, l, r] = [0, 1, 2, 3].map(k => col(num(at) + k)), ds = v.deposits.filter(x => x.account === a.id).sort((x, y) => x.date.localeCompare(y.date));
    fill(d, d, 3, rows, 'peach'); fill(t, t, 3, rows, shade); fill(l, r, 3, rows, 'peach');
    [d, t, l, r].forEach(c => put(c, 1, c === l ? title : '', `h ${color}`)); row(d, 2, ['Deposits', 'Date', 'Principal Investment', 'Account Value'], k => `h ${k === 3 ? 'yellow' : color}`);
    ds.slice(0, rows - 3).forEach((x, k) => { put(d, k + 3, usd(x.amount), `r ${sign(x.amount)}`); put(t, k + 3, day(x.date), `r ${shade(k + 3)}`); });
    const yrs = ds.length ? (new Date(now) - new Date(ds[0].date)) / 31557600000 : 0, ins = ds.filter(x => x.amount > 0), outs = ds.filter(x => x.amount < 0), mean = z => z.length ? C.sum(z, x => x.amount) / z.length : 0;
    put(l, 3, usd(a.principal), 'm r cream'); put(r, 3, '', `m r in ${sign(a.gain)}`, box(`${title} value`, usd(a.value), n => { if (n != null) { const w = v.accounts[i].values; const s = w.find(x => x.date === now); if (s) s.value = n; else w.push({ date:now, value:n }); } }));
    row(l, 5, ['Time In Market', 'Avg Yearly ROI'], `h ${color}`); row(l, 6, [yrs.toFixed(3), yrs ? pct(a.pct / yrs) : ''], 'm r cream');
    row(l, 8, ['Avg Deposit', 'Total Profit'], `h ${color}`); put(l, 9, usd(mean(ins)), 'r straw'); put(l, 10, String(ins.length), 'r straw'); put(r, 9, usd(a.gain), `m r ${sign(a.gain)}`); put(r, 10, pct(a.pct), `m r ${sign(a.gain)}`);
    put(l, 12, 'Avg Withdrawal', `h ${color}`); put(l, 13, usd(mean(outs)), 'r straw'); put(l, 14, String(outs.length), 'r straw');
  }
  fill('Q', 'Y', 1, rows, r => r < 3 ? 'teal' : 'peach'); fill('Q', 'Q', 3, rows, shade); put('V', 1, 'Yearly Breakdown', 'h teal');
  row('Q', 2, ['Year', 'Net Income', 'Amount Invested', 'Total Invested', 'INV Rate', 'EOY Portfolio Value', 'Cumulative ROI', 'Yearly ROI', 'Yearly Profit'], k => `m h ${k === 1 || k === 5 ? 'yellow' : 'teal'}`);
  let total = 0; const got = C.investYears(v).map((y, k) => { const inc = C.yearRow(v, y.y).income; total += y.invested; const rate = inc ? y.invested / inc : null, roi = total && y.end != null ? (y.end - total) / total : null;
    row('Q', k + 3, [y.y, usd(inc), usd(y.invested), usd(total), pct(rate), usd(y.end), pct(roi), pct(y.roi), usd(y.profit)], j => 'r ' + (j === 0 ? shade(k + 3) : j === 6 ? sign(roi) : j > 6 ? sign(y.profit) : 'peach')); return { rate, roi:y.roi }; });
  const mean = k => got.reduce((t, x) => t + (x[k] || 0), 0) / got.length;
  put('C', 16, 'Portfolio Investments', 'h blue'); put('D', 16, '', 'blue'); row('C', 17, ['Total Principal', 'Portfolio Value'], 'h blue'); put('C', 18, usd(p.principal), 'm r cream'); put('D', 18, usd(p.value), `m r ${sign(p.gain)}`);
  row('C', 20, ['Avg Yearly Inv Rate', 'Avg Yearly ROI'], 'h blue'); put('C', 21, pct(mean('rate')), 'm r straw'); put('D', 21, pct(mean('roi')), `m r ${sign(mean('roi'))}`);
  put('D', 23, 'Total Profit', 'h blue'); put('D', 24, usd(p.gain), `m r ${sign(p.gain)}`); put('D', 25, pct(p.pct), `m r ${sign(p.gain)}`);
  return { cols:[100,85,205,150,100,85,185,150,100,85,185,150,100,85,185,150,60,110,135,130,85,170,140,95,110], rows, charts:[] };
}

function review() {
  head('A', 1, ['Date', 'Amount', 'From', 'Description', 'Category', 'Note', 'Add', 'Skip']);
  v.inbox.forEach((x, i) => {
    const r = i + 2, drop = () => { v.inbox.splice(v.inbox.indexOf(x), 1); draw(); }, btn = (t, f) => () => { const e = el('button', '', t); e.setAttribute('aria-label', `${t} ${x.note}`); e.onclick = f; return e; };
    row('A', r, [day(x.date), usd(x.kind === 'income' ? x.amount : -x.amount), x.from, x.note, '', x.why], k => k < 2 ? 'b peach r' : 'b peach');
    const list = x.kind === 'income' ? [['Income', 'Income'], ['Business', 'Business income'], ['Skip', 'Skip']] : [['', 'Choose one'], ...C.CATS.map(c => [c, c]), ['Other', 'Other'], ['Skip', 'Skip']];
    put('E', r, '', 'b peach in', pick(`Category for ${x.note}`, list, x.cat, c => { x.cat = c; }));
    const can = x.cat && x.cat !== 'Skip';
    put('G', r, '', 'b peach in', can ? btn('Add', () => { v.txns.push({ id:x.id, date:x.date, amount:x.amount, kind:x.kind, ...(x.kind === 'income' ? { biz:x.cat === 'Business' } : { cat:x.cat === 'Other' ? '' : x.cat }) }); drop(); }) : null); put('H', r, '', 'b peach in', btn('Skip', drop));
  });
  if (!v.inbox.length) put('A', 2, 'Nothing to review', '');
  return { cols:[95,105,150,190,150,310,70,70], rows:30, charts:[] };
}

const NS = 'http://www.w3.org/2000/svg', svg = (n, a, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; return e; };
function chart([, , W, H, title, labels, series, bars]) {
  const L = 62, R = 16, T = 62, B = 34, s = svg('svg', { width:W, height:H, viewBox:`0 0 ${W} ${H}`, role:'img', 'aria-label':`${title}. The table above has the same numbers.` }), all = series.flatMap(x => x[1]).filter(n => n != null);
  const top = Math.max(1, ...all), p = 10 ** Math.floor(Math.log10(top / 4)), step = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k * 4 >= top), hi = step * 4, n = labels.length, w = (W - L - R) / n, x = i => L + w * (i + .5), y = q => T + (hi - q) / hi * (H - T - B);
  s.append(svg('text', { x:16, y:26, class:'t' }, title));
  for (let i = 0; i <= 4; i++) s.append(svg('line', { x1:L, x2:W - R, y1:y(i * step), y2:y(i * step), class:'g' }), svg('text', { x:L - 8, y:y(i * step) + 4, 'text-anchor':'end' }, '$' + (i * step).toLocaleString('en-US')));
  labels.forEach((l, i) => s.append(svg('text', { x:x(i), y:H - 12, 'text-anchor':'middle' }, l)));
  series.forEach(([name, vals], k) => {
    const c = `s${k + 1}`; if (series.length > 1) s.append(svg('rect', { x:L + k * 130, y:38, width:12, height:12, class:c }), svg('text', { x:L + 18 + k * 130, y:48 }, name));
    let d = '', pen = false; vals.forEach((q, i) => { if (q == null) { pen = false; return; } const tip = svg('title', {}, `${labels[i]}: ${name} ${usd(q)}`), m = bars ? svg('rect', { x:x(i) - w * .32, y:y(q), width:w * .64, height:H - B - y(q), class:c }) : svg('circle', { cx:x(i), cy:y(q), r:4.5, class:c }); m.append(tip); s.append(m); if (bars) s.append(svg('text', { x:x(i), y:y(q) - 6, 'text-anchor':'middle' }, '$' + Math.round(q).toLocaleString('en-US'))); d += `${pen ? 'L' : 'M'}${x(i)} ${y(q)}`; pen = true; });
    if (!bars) s.append(svg('path', { d, class:c }));
  });
  return s;
}

const TABS = { 'Spending Habits':spending, Investing:investing, 'Bank Review':review };
function draw(fresh) {
  const at = [grid.scrollLeft, grid.scrollTop], focus = document.activeElement?.getAttribute?.('aria-label');
  cells = {}; const g = TABS[tab](), wrap = el('div', 'wrap'), t = el('table'), cg = el('colgroup'), top = el('tr'), th = el('thead'), tb = el('tbody'), W = 40;
  t.style.width = W + g.cols.reduce((a, b) => a + b, 0) + 'px';
  for (const w of [W, ...g.cols]) { const c = el('col'); c.style.width = w + 'px'; cg.append(c); }
  top.append(el('th')); g.cols.forEach((_, i) => top.append(el('th', '', col(i)))); th.append(top);
  for (let r = 1; r <= g.rows; r++) { const tr = el('tr'); tr.append(el('th', '', r)); g.cols.forEach((_, i) => { const c = cells[col(i) + r], td = el('td', c?.cls || '', c?.make ? null : c?.text || ''); if (c?.make) td.append(c.make()); tr.append(td); }); tb.append(tr); }
  t.append(cg, th, tb); wrap.append(t); grid.replaceChildren(wrap);
  const places = g.charts.map(c => [tb.rows[c[1] - 1].cells[num(c[0]) + 1], c]);
  for (const [cell, c] of places) { const d = el('div', 'chart'); d.style.left = cell.offsetLeft + 'px'; d.style.top = cell.offsetTop + 'px'; d.append(chart(c)); wrap.append(d); }
  if (fresh) grid.scrollTo(0, 0); else grid.scrollTo(...at);
  if (focus) [...grid.querySelectorAll('[aria-label]')].find(e => e.getAttribute('aria-label') === focus)?.focus({ preventScroll:true });
  document.getElementById('tabs').replaceChildren(...Object.keys(TABS).map(n => { const e = el('button', '', n === 'Bank Review' && v.inbox.length ? `${n} (${v.inbox.length})` : n); if (n === tab) e.setAttribute('aria-current', 'page'); e.onclick = () => { tab = n; draw(true); }; return e; }));
}
draw(true);
