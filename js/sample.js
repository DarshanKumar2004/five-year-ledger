// Invented numbers for the demo. Nothing here belongs to a real person.
import { emptyVault, today, shift, PERSONAL } from './calc.js';
export function sample() {
  const v = emptyVault(), now = today(), cur = now.slice(0, 7), day = +now.slice(8);
  v.settings.budgets = { Housing:1300, Groceries:320, 'Eating out':150, 'Cleaning/Misc':60, 'Car Expense':120, 'Car Payment':400, Discretionary:300 };
  v.settings.subscriptions = [{ name:'Music', amount:11 }, { name:'Gym', amount:32 }];
  v.accounts = [
    { id:'ira', name:'Roth IRA', type:'ira', provider:'Sample Brokerage', values:[] }, { id:'brk', name:'Brokerage', type:'brokerage', provider:'Sample Brokerage', values:[] },
    { id:'k', name:'Roth 401(k)', type:'k401', provider:'Sample Retirement', values:[] }, { id:'h', name:'HSA', type:'hsa', provider:'Sample Bank', values:[] }];
  const plan = { Housing:[1290], Groceries:[84,71,92,58], 'Eating out':[23,41,17,36], 'Cleaning/Misc':[28], 'Car Expense':[38,42], 'Car Payment':[400], Discretionary:[64,120,45] };
  let id = 0; const tot = { ira:9000, brk:14000, k:3000, h:900 };
  for (const a of v.accounts) v.deposits.push({ id:'d' + id++, date:shift(cur, -14) + '-02', account:a.id, amount:tot[a.id], source:'pay', imported:true });
  for (let k = 13; k >= 0; k--) {
    const ym = shift(cur, -k), w = 1 + 0.18 * Math.sin(k * 1.7), last = k ? 31 : day;
    const put = (d, o) => { if (d <= last) v.txns.push({ id:'t' + id++, date:`${ym}-${String(d).padStart(2,'0')}`, ...o }); };
    PERSONAL.forEach((c, i) => plan[c].forEach((x, j) => put(Math.min(28, 1 + j * 7 + i), { kind:'expense', cat:c, amount:Math.round(x * (c.startsWith('Car P') || c === 'Housing' ? 1 : w) * 100) / 100, note:['Corner market','Lakeside','Main street','Station'][j] })));
    put(10, { kind:'income', amount:1980, note:'Paycheck' }); put(25, { kind:'income', amount:1980, note:'Paycheck' });
    for (const [a, x] of [['ira',300],['k',210],['h',160]]) if (last >= 10) { v.deposits.push({ id:'d' + id++, date:ym + '-10', account:a, amount:x, source:'pay' }); tot[a] += x; }
    v.accounts.forEach((a, i) => { tot[a.id] *= 1 + 0.012 * Math.sin(k + i) + 0.006; a.values.push({ date:`${ym}-${String(Math.min(last, 28)).padStart(2,'0')}`, value:Math.round(tot[a.id] * 100) / 100 }); });
  }
  return v;
}
