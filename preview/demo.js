// Invented numbers only. Two years of a made-up person.
import { emptyVault, today, shift } from '../js/calc.js';
export function demo() {
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, near = (x, k = .3) => Math.round(x * (1 - k / 2 + k * rnd()) * 100) / 100;
  const v = emptyVault(), now = today(), cur = now.slice(0, 7), first = `${+now.slice(0, 4) - 1}-01`;
  v.settings.budgets = { Housing:1250, Groceries:350, 'Eating out':180, 'Cleaning/Misc':60, 'Car Expense':130, 'Car Payment':340, Discretionary:300 };
  v.settings.subscriptions = [{ name:'Music', amount:12 }, { name:'Gym', amount:30 }];
  v.plan = { Investing:900, 'Emergency Savings':250, 'Health Contributions':80 };
  v.accounts = [['ira','Roth IRA','ira'],['brk','Brokerage','brokerage'],['k','Roth 401k','k401'],['h','HSA','hsa']].map(([id, name, type]) => ({ id, name, type, values:[] }));
  let id = 0; const tot = { ira:0, brk:0, k:0, h:0 };
  const put = (date, o) => { if (date <= now) v.txns.push({ id:'t' + id++, date, ...o }); };
  const dep = (date, account, amount) => { if (date <= now) { v.deposits.push({ id:'d' + id++, date, account, amount, source:'pay' }); tot[account] += amount; } };
  for (let ym = first, n = 0; ym <= cur; ym = shift(ym, 1), n++) {
    const d = x => `${ym}-${String(x).padStart(2, '0')}`, buy = (x, cat, a, k) => put(d(x), { kind:'expense', cat, amount:near(a, k) });
    put(d(1), { kind:'expense', cat:'Housing', amount:1250 }); put(d(3), { kind:'expense', cat:'Car Payment', amount:340 });
    [4, 11, 18, 25].forEach(x => buy(x, 'Groceries', 82)); [6, 13, 21].forEach(x => buy(x, 'Eating out', 48, .8));
    buy(9, 'Cleaning/Misc', 45, .9); buy(12, 'Car Expense', 55); buy(24, 'Car Expense', 48); buy(15, 'Discretionary', 130, 1.2); buy(27, 'Discretionary', 110, 1.4);
    put(d(10), { kind:'income', amount:near(2050, .06) }); put(d(25), { kind:'income', amount:near(2050, .06) });
    if (n > 14) { buy(8, 'Business', 140, 1); put(d(20), { kind:'income', biz:true, amount:near(190, 1.2) }); }
    dep(d(10), 'ira', 300); if (n % 3 === 1) dep(d(14), 'brk', 600); if (n === 9) dep(d(22), 'brk', -400); if (n > 5) dep(d(25), 'k', 220); if (n > 10) dep(d(25), 'h', 120);
    v.accounts.forEach((a, i) => { tot[a.id] *= 1.007 + .03 * (rnd() - .5) - (i === 3 ? .003 : 0); a.values.push({ date:ym === cur ? now : d(28), value:Math.round(tot[a.id] * 100) / 100 }); });
  }
  const bank = (back, amount, kind, from, note, cat, why = '') => { const x = new Date(now + 'T12:00'); x.setDate(x.getDate() - back); return { id:'b' + id++, date:`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`, amount, kind, from, note, cat, why }; };
  v.inbox = [bank(0, 41.17, 'expense', 'Sample Checking', 'Corner Market', 'Groceries'), bank(1, 18.5, 'expense', 'Sample Card', 'Noodle House', 'Eating out'), bank(1, 64.02, 'expense', 'Sample Card', 'Harbor Goods', ''),
    bank(2, 300, 'expense', 'Sample Checking', 'Transfer to brokerage', 'Skip', 'Looks like money moving between accounts'), bank(3, 2047.6, 'income', 'Sample Checking', 'Payroll', 'Income'), bank(4, 30, 'expense', 'Sample Card', 'City Gym', 'Skip', 'Already counted in your subscriptions')];
  return v;
}
