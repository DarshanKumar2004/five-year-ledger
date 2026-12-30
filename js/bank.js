// Read-only bank data through SimpleFIN. The access key is kept inside the encrypted vault.
import { sum, today } from './calc.js';
const HOSTS = ['beta-bridge.simplefin.org', 'bridge.simplefin.org'];
export const TEST = { base:'https://beta-bridge.simplefin.org/simplefin', user:'demo', pass:'demo' };
const okHost = u => u.protocol === 'https:' && HOSTS.includes(u.hostname);
const DAY = 86400;

export async function claim(token) {
  let u; try { u = new URL(atob(token.replace(/\s+/g, ''))); } catch { throw new Error('That is not a SimpleFIN setup token. Copy the whole token and try again.'); }
  if (!okHost(u) || !u.pathname.includes('/claim/')) throw new Error('That token does not point to SimpleFIN, so it was not used.');
  const r = await fetch(u.href, { method:'POST' }).catch(() => { throw new Error('Could not reach SimpleFIN. Check your connection and try again.'); });
  if (!r.ok) throw new Error('SimpleFIN refused this token. Each one works once, so create a new token there.');
  const a = new URL((await r.text()).trim()); if (!okHost(a)) throw new Error('SimpleFIN sent back an unexpected address.');
  return { base:a.origin + a.pathname.replace(/\/$/, ''), user:decodeURIComponent(a.username), pass:decodeURIComponent(a.password) };
}
export async function pull(c, days = 40) {
  const q = new URLSearchParams({ version:'2', 'start-date':String(Math.floor(Date.now() / 1000) - days * DAY) });
  const r = await fetch(`${c.base}/accounts?${q}`, { headers:{ Authorization:'Basic ' + btoa(`${c.user}:${c.pass}`) }, cache:'no-store', referrerPolicy:'no-referrer' }).catch(() => { throw new Error('Could not reach SimpleFIN. Check your connection and try again.'); });
  if (r.status === 401 || r.status === 403) throw new Error('SimpleFIN no longer accepts this connection. Disconnect, then connect with a new token.');
  if (r.status === 402) throw new Error('SimpleFIN says a payment is due on your subscription there.');
  if (!r.ok) throw new Error(`SimpleFIN had a problem (${r.status}). Try again later.`);
  const d = await r.json();
  const org = Object.fromEntries((d.connections || []).map(x => [x.conn_id, x.org_name || x.name]));
  return { errors:[...(d.errlist || []).map(e => e.msg || e.message || e.code), ...(d.errors || [])].filter(Boolean).map(String),
    accounts:(d.accounts || []).map(a => ({ id:String(a.id), name:a.name, org:a.org?.name || org[a.conn_id] || '', balance:+a.balance, date:when(a['balance-date']), tx:(a.transactions || []).filter(t => t.posted && !t.pending).map(t => ({ id:String(t.id), date:when(t.transacted_at || t.posted), amount:+t.amount, note:String(t.payee || t.description || '').replace(/\s+/g, ' ').trim(), raw:`${t.description || ''} ${t.memo || ''}`, mcc:t.mcc })) })) };
}
// Banks often stamp midnight or noon UTC. Those are plain dates, so don't shift them into yesterday.
export function when(s) { const d = new Date(s * 1000); if (s % 43200 === 0) return d.toISOString().slice(0, 10); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }

// The spreadsheet totals already hold everything up to the day it was copied, so start the day after.
export function defaultStart(v) {
  const last = Object.keys(v.base).sort().at(-1); if (!last) return today().slice(0, 8) + '01';
  const d = v.accounts.flatMap(a => a.values || []).map(x => x.date).filter(x => x.startsWith(last)).sort()[0] || last + '-31';
  const n = new Date(d.slice(0, 8) + '01T12:00Z'); n.setUTCDate(+d.slice(8) + 1); return n.toISOString().slice(0, 10);
}
const MCC = { 5411:'Groceries', 5422:'Groceries', 5499:'Groceries', 5812:'Eating out', 5813:'Eating out', 5814:'Eating out', 5541:'Car Expense', 5542:'Car Expense', 7523:'Car Expense', 7538:'Car Expense', 4900:'Housing', 6513:'Housing' };
const MOVE = /payment thank|autopay|card pay|online transfer|transfer (to|from)|epay|zelle|fidelity|vanguard|ascensus|brokerage|moneyline|\bhsa\b/i;
const key = s => s.toLowerCase().replace(/[^a-z ]/g, '').split(' ').filter(Boolean).slice(0, 2).join(' ');
const near = (a, b, n) => Math.abs(new Date(a) - new Date(b)) <= n * DAY * 1000;

// Applies balances and returns new rows to review. Links: {bankId: {to: 'spend' | 'skip' | accountId}}
export function absorb(v, got) {
  const b = v.bank, learned = {}, inbox = b.inbox || [], had = new Set(inbox.map(r => r.bank)), rows = []; let values = 0;
  for (const t of v.txns) if (t.note && t.cat) learned[key(t.note)] = t.cat;
  const outs = got.accounts.filter(a => b.links[a.id]?.to === 'spend').flatMap(a => a.tx).filter(t => t.amount < 0);
  b.accounts = got.accounts.map(a => ({ id:a.id, name:a.name, org:a.org, balance:a.balance, date:a.date, recent:[...a.tx].sort((x, y) => y.date.localeCompare(x.date)).slice(0, 5).map(t => ({ date:t.date, amount:t.amount, note:t.note })) }));
  for (const a of got.accounts) {
    const to = b.links[a.id]?.to; if (!to || to === 'skip') continue;
    const mine = to !== 'spend' && v.accounts.find(x => x.id === to); if (to !== 'spend' && !mine) continue;
    if (mine && Number.isFinite(a.balance)) {
      const share = got.accounts.filter(x => b.links[x.id]?.to === to), value = sum(share, x => x.balance);
      mine.values = (mine.values || []).filter(s => s.date !== a.date); mine.values.push({ date:a.date, value, live:true }); values++;
    }
    for (const t of a.tx) {
      const id = `sf:${a.id}:${t.id}`; if (!t.amount || t.date < b.start || b.seen[id] || had.has(id)) continue;
      const amount = Math.abs(sum([t.amount])), text = `${t.note} ${t.raw}`, r = { bank:id, date:t.date, amount, note:t.note, from:a.name };
      if (mine) {
        if (!/contribut|deposit|electronic funds|\beft\b|transfer|payroll|employer|withdraw|distribution/i.test(text) || /dividend|interest|reinvest/i.test(text)) { b.seen[id] = t.date; continue; }
        const dup = v.deposits.some(d => d.account === to && d.amount === sum([t.amount]) && near(d.date, t.date, 5));
        rows.push({ ...r, kind:'deposit', account:to, amount:sum([t.amount]), pick:dup ? 'skip' : outs.some(o => sum([-o.amount]) === amount && near(o.date, t.date, 5)) ? 'savings' : 'pay', why:dup ? 'Looks like one you already logged' : '' });
      } else {
        const kind = t.amount < 0 ? 'expense' : 'income', dup = v.txns.some(x => x.kind === kind && x.amount === amount && near(x.date, t.date, 3));
        const subs = kind === 'expense' && v.settings.subscriptions.find(s => s.name && text.toLowerCase().includes(s.name.toLowerCase().split(' ')[0]) && Math.abs(s.amount - amount) < 3);
        const why = dup ? 'Looks like one you already logged' : subs ? 'Already counted in your subscriptions' : MOVE.test(text) ? 'Looks like money moving between accounts' : '';
        rows.push({ ...r, kind, pick:why ? 'skip' : kind === 'income' ? 'keep' : learned[key(t.note)] || MCC[t.mcc] || '', why });
      }
    }
  }
  b.inbox = [...inbox, ...rows].sort((x, y) => y.date.localeCompare(x.date)); b.last = Date.now(); b.errors = got.errors;
  return { rows:rows.length, values };
}
