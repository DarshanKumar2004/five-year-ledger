// Pure functions over the vault. No DOM, no storage, so the same file can run on the Pi later.
export const CATS = ['Housing','Groceries','Eating out','Cleaning/Misc','Car Expense','Car Payment','Discretionary','Business'];
export const PERSONAL = CATS.filter(c => c !== 'Business');
export const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export const TYPES = { ira:'Roth IRA', brokerage:'Brokerage', k401:'401(k)', hsa:'HSA', cash:'Cash savings' };

const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
export const sum = (a, f = x => x) => r2(a.reduce((t, x) => t + (+f(x) || 0), 0));
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
export const monthLabel = ym => `${MONTHS[+ym.slice(5) - 1]} ${ym.slice(0, 4)}`;
export const shift = (ym, n) => { const t = +ym.slice(0,4) * 12 + (+ym.slice(5) - 1) + n; return `${Math.floor(t/12)}-${String(t%12+1).padStart(2,'0')}`; };

export function emptyVault() {
  return { v:1,
    settings:{ budgets:Object.fromEntries(PERSONAL.map(c => [c, 0])), subscriptions:[], limits:{ k401:25500, ira:7500, hsa:4500 }, limitsYear:2027 },
    accounts:[], deposits:[], txns:[], base:{}, years:{} };
}

// A month is its imported totals (if any) plus every dated entry.
// Money moved from savings into an account counts as invested, but never touches income or net savings.
export function month(v, ym) {
  const b = v.base[ym], tx = v.txns.filter(t => t.date.startsWith(ym));
  const dep = v.deposits.filter(d => d.date.startsWith(ym) && !d.imported);
  const out = tx.filter(t => t.kind === 'expense'), inc = tx.filter(t => t.kind === 'income');
  const started = ym <= today().slice(0, 7);
  const subs = !b && started ? sum(v.settings.subscriptions, s => s.amount) : 0;
  const fromPay = sum(dep.filter(d => d.source !== 'savings'), d => d.amount);
  const cats = {};
  for (const c of CATS) {
    const x = sum(out.filter(t => t.cat === c), t => t.amount), y = b?.cats?.[c];
    cats[c] = y == null && !x ? (b ? null : 0) : r2((y || 0) + x);
  }
  const loose = sum(out.filter(t => !CATS.includes(t.cat)), t => t.amount);
  const income = r2((b?.income || 0) + sum(inc, t => t.amount) + fromPay);
  const spent = r2((b?.spent || 0) + sum(out, t => t.amount) + subs);
  const invested = r2((b?.invested || 0) + sum(dep, d => d.amount));
  const net = r2((b?.net || 0) + sum(inc, t => t.amount) - sum(out, t => t.amount) - subs);
  const bizIn = r2((b?.bizIncome || 0) + sum(inc.filter(t => t.biz), t => t.amount));
  const bizOut = r2((b?.bizSpent || 0) + sum(out.filter(t => t.cat === 'Business'), t => t.amount));
  const known = sum(Object.values(cats));
  return { ym, income, spent, invested, net, cats, subs, loose, bizIn, bizOut, bizProfit:r2(bizIn - bizOut),
    personal:r2(spent - bizOut), other:b && !b.cats ? null : r2(spent - known),
    fromSavings:r2(invested - (income - spent - net)), kept:income ? (income - spent) / income : null,
    portfolio:portfolioAt(v, ym), imported:!!b, has:!!b || tx.length > 0 || dep.length > 0 };
}

export function valueAt(acct, date) {
  let best = null;
  for (const s of acct.values || []) if (s.date <= date && (!best || s.date >= best.date)) best = s;
  return best;
}
export function portfolioAt(v, ym) {
  const inMonth = v.accounts.some(a => (a.values || []).some(s => s.date.startsWith(ym)));
  if (!inMonth) return v.base[ym]?.portfolio ?? null;
  return sum(v.accounts, a => valueAt(a, ym + '-31')?.value || 0);
}
export function account(v, a) {
  const principal = sum(v.deposits.filter(d => d.account === a.id), d => d.amount);
  const last = valueAt(a, '9999-12-31'), value = last ? last.value : principal;
  return { ...a, principal, value, asOf:last?.date || null, gain:r2(value - principal), pct:principal ? (value - principal) / principal : null };
}
export function portfolio(v) {
  const list = v.accounts.map(a => account(v, a));
  const principal = sum(list, a => a.principal), value = sum(list, a => a.value);
  return { list, principal, value, gain:r2(value - principal), pct:principal ? (value - principal) / principal : null };
}
export function contributed(v, type, year) {
  const ids = v.accounts.filter(a => a.type === type).map(a => a.id);
  return sum(v.deposits.filter(d => ids.includes(d.account) && d.date.startsWith(year)), d => d.amount);
}
export function yearsIn(v) {
  const s = new Set([...Object.keys(v.base), ...v.txns.map(t => t.date), ...v.deposits.map(d => d.date)].map(x => x.slice(0, 4)));
  Object.keys(v.years).forEach(y => s.add(y)); s.add(today().slice(0, 4));
  return [...s].sort();
}
export function yearRow(v, y) {
  const ms = MONTHS.map((_, i) => month(v, `${y}-${String(i+1).padStart(2,'0')}`)).filter(m => m.has || m.subs);
  const t = k => sum(ms, m => m[k]);
  const invested = sum(v.deposits.filter(d => d.date.startsWith(y)), d => d.amount);
  return { y, tracked:ms.some(m => m.has), income:t('income'), spent:t('spent'), net:t('net'), bizIn:t('bizIn'), bizOut:t('bizOut'), invested };
}
export function investYears(v) {
  let prev = 0;
  return yearsIn(v).map(y => {
    const invested = sum(v.deposits.filter(d => d.date.startsWith(y)), d => d.amount);
    let end = v.years[y]?.eoy ?? null;
    if (end == null) for (let m = 12; m > 0 && end == null; m--) end = portfolioAt(v, `${y}-${String(m).padStart(2,'0')}`);
    if (end == null) return { y, invested, end:null, profit:null, roi:null };
    const profit = r2(end - prev - invested), roi = prev + invested ? profit / Math.abs(prev + invested) : null;
    prev = end;
    return { y, invested, end, profit, roi };
  });
}
// Average of each calendar month across years. Unfinished months are left out, blanks are skipped.
export function trends(v, year = 'avg') {
  const now = today().slice(0, 7), ys = year === 'avg' ? yearsIn(v) : [year];
  const avg = a => { const x = a.filter(n => n != null); return x.length ? r2(x.reduce((p, c) => p + c, 0) / x.length) : null; };
  return MONTHS.map((name, i) => {
    const mm = String(i + 1).padStart(2, '0');
    const ms = ys.map(y => month(v, `${y}-${mm}`)).filter(m => m.has && (year !== 'avg' || m.ym < now || m.imported));
    const cats = Object.fromEntries(CATS.map(c => [c, avg(ms.map(m => c === 'Business' && !m.cats[c] ? null : m.cats[c]))]));
    const kept = ms.map(m => m.kept).filter(k => k != null);
    return { name, n:ms.length, income:avg(ms.map(m => m.income)), personal:avg(ms.map(m => m.personal)), net:avg(ms.map(m => m.net)),
      portfolio:avg(ms.map(m => m.portfolio)), cats, other:avg(ms.map(m => m.other)), kept:kept.length ? kept.reduce((a, b) => a + b, 0) / kept.length : null };
  });
}

// ---- bank CSV ----
export function parseCSV(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i+1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else if (c !== '\r') cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
const isoDate = s => {
  let m = s.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[1].padStart(2,'0')}-${m[2].padStart(2,'0')}`;
  m = s.trim().match(/^(\d{4}-\d{2}-\d{2})/); return m ? m[1] : null;
};
const money = s => { const t = String(s).replace(/[$,\s]/g, ''); if (!t) return NaN; return t.startsWith('(') ? -parseFloat(t.slice(1)) : parseFloat(t); };
export function readBank(text, v) {
  const rows = parseCSV(text.replace(/^\uFEFF/, ''));
  const at = rows.findIndex(r => r.some(c => /date/i.test(c)) && r.some(c => /^(amount|debit)/i.test(c.trim())));
  if (at < 0) throw new Error('No date and amount columns found. Download the CSV version of your activity and try again.');
  const h = rows[at].map(c => c.trim().toLowerCase()), col = (...n) => { for (const x of n) { const i = h.indexOf(x); if (i >= 0) return i; } return -1; };
  const d = col('transaction date','posting date','date','post date','run date') >= 0 ? col('transaction date','posting date','date','post date','run date') : h.findIndex(c => c.includes('date'));
  const n = col('description','merchant','name','payee','action'), a = h.findIndex(c => c.startsWith('amount')), db = col('debit'), cr = col('credit');
  const learned = {}; for (const t of v.txns) if (t.note && t.cat) learned[key(t.note)] = t.cat;
  const seen = {}; for (const t of v.txns) if (t.bank) seen[t.bank] = (seen[t.bank] || 0) + 1;
  const out = []; let dupes = 0;
  for (const r of rows.slice(at + 1)) {
    const date = isoDate(r[d] || ''); let amt = a >= 0 ? money(r[a]) : (money(r[cr]) || 0) - Math.abs(money(r[db]) || 0);
    if (!date || !amt) continue;
    const note = (r[n] || '').replace(/\s+/g, ' ').trim(), bank = `${date}|${amt.toFixed(2)}|${note}`;
    if (seen[bank]) { seen[bank]--; dupes++; continue; }
    const moved = /payment thank|autopay|online transfer|transfer (to|from)|epay|fidelity|vanguard|brokerage|hsa/i.test(note);
    out.push({ date, amount:Math.abs(r2(amt)), kind:amt < 0 ? 'expense' : 'income', note, bank, cat:amt < 0 ? learned[key(note)] || '' : null, skip:moved });
  }
  return { rows:out, dupes };
}
const key = s => s.toLowerCase().replace(/[^a-z ]/g, '').split(' ').filter(Boolean).slice(0, 2).join(' ');
