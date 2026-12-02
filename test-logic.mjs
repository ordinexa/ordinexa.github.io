import { buildSeed } from './seed.js';
import { DB } from './core.js';
import { Ops } from './logic.js';
const t0 = Date.now(); const s = buildSeed(); console.log('seed ms', Date.now() - t0);
const db = new DB('x'); db.data = s.data; db.seq = s.seq; const ops = new Ops(db);
for (const k of Object.keys(db.data)) console.log(k, db.data[k].length);
// invariants
const tb = ops.trialBalance({ company: null }); const d = tb.reduce((a, r) => a + r.debit, 0), c = tb.reduce((a, r) => a + r.credit, 0); console.log('group TB diff', (d - c).toFixed(2));
for (const co of db.data.companies) { const t = ops.trialBalance({ company: co.id }); const dd = t.reduce((a, r) => a + r.debit, 0), cc = t.reduce((a, r) => a + r.credit, 0); const st = ops.statements({ company: co.id, from: '2000-01-01', to: '2099-01-01' }); const inv = ops.inventoryRows(co.id).reduce((a, r) => a + r.value, 0); const glInv = (ops.balances({ company: co.id })['1200'] || { net: 0 }).net; console.log(co.code, 'TB diff', (dd - cc).toFixed(2), 'BS A-L-E-earn', (st.tA - st.tL - st.tE - st.earn).toFixed(2), 'stock vs GL', inv.toFixed(2), glInv.toFixed(2), 'profit', st.profit.toFixed(0)); }
const cons = ops.statements({ company: null, from: '2000-01-01', to: '2099-01-01', cons: true }); console.log('cons BS diff', (cons.tA - cons.tL - cons.tE - cons.earn).toFixed(2), 'rev', cons.rev.toFixed(0), 'profit', cons.profit.toFixed(0));
const cb = ops.balances({ company: null }); console.log('IC net (should be ~0 USD)', ['1150', '2150', '4900', '5100'].map(a => a + ':' + ((cb[a] || { net: 0 }).net).toFixed(2)).join(' '));
console.log('SO status', Object.entries(db.col('salesOrders').reduce((m, o) => (m[o.status] = (m[o.status] || 0) + 1, m), {})));
console.log('PO status', Object.entries(db.col('purchaseOrders').reduce((m, o) => (m[o.status] = (m[o.status] || 0) + 1, m), {})));
console.log('neg stock', ops.inventoryRows().filter(r => r.qty < 0).length, 'MO', db.col('prodOrders').map(m => m.status).join());
console.log('json KB', Math.round(JSON.stringify(db.data).length / 1024));
