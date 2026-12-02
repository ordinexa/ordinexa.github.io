// Sample data generator for Ordinexa ERP. All names and numbers are fictional sample data.
import { DB, rng, addDays, r2 } from './core.js';
import { Ops, ACCOUNTS } from './logic.js';

export function buildSeed(todayStr = new Date().toISOString().slice(0, 10)) {
  const db = new DB('tmp'); db.idb = null; const ops = new Ops(db); ops.user = 'sample-data';
  const R = rng(20261203); const pick = a => a[Math.floor(R() * a.length)]; const between = (a, b) => a + R() * (b - a);
  db.data.settings = [{ id: 1, groupName: 'Sample Holdings Group', groupCurrency: 'USD', rates: { EUR: 1.08, MYR: 0.22, BDT: 0.0083, USD: 1 }, lockDate: '', poApprovalUsd: 25000 }];
  db.data.accounts = ACCOUNTS.map((a, i) => ({ id: i + 1, code: a[0], name: a[1], type: a[2], sub: a[3] }));
  db.seq.accounts = ACCOUNTS.length;
  db.data.companies = [
    { id: 1, code: 'AFD', name: 'Alder Foods GmbH', country: 'Germany', currency: 'EUR', taxRate: 19, incomeTaxPct: 18, empSocialPct: 9.3, erSocialPct: 9.3, taxId: 'SAMPLE-DE-001' },
    { id: 2, code: 'BPK', name: 'Borneo Packaging Sdn Bhd', country: 'Malaysia', currency: 'MYR', taxRate: 8, incomeTaxPct: 6, empSocialPct: 11, erSocialPct: 13, taxId: 'SAMPLE-MY-002' },
    { id: 3, code: 'CTX', name: 'Cascade Textiles Ltd', country: 'Bangladesh', currency: 'BDT', taxRate: 15, incomeTaxPct: 5, empSocialPct: 0, erSocialPct: 0, taxId: 'SAMPLE-BD-003' },
    { id: 4, code: 'DTI', name: 'Delta Trading Inc', country: 'United States', currency: 'USD', taxRate: 7, incomeTaxPct: 12, empSocialPct: 7.65, erSocialPct: 7.65, taxId: 'SAMPLE-US-004' },
  ];
  db.data.productLines = [{ id: 1, code: 'FNB', name: 'Food & Beverage' }, { id: 2, code: 'PKG', name: 'Packaging' }, { id: 3, code: 'TEX', name: 'Textiles & Apparel' }, { id: 4, code: 'ELC', name: 'Electronics' }, { id: 5, code: 'IND', name: 'Industrial Supplies' }];
  db.data.warehouses = [
    { id: 1, company: 1, name: 'Hamburg Central', city: 'Hamburg' }, { id: 2, company: 1, name: 'Munich Hub', city: 'Munich' },
    { id: 3, company: 2, name: 'Shah Alam Plant', city: 'Shah Alam' }, { id: 4, company: 2, name: 'Penang Depot', city: 'Penang' },
    { id: 5, company: 3, name: 'Gazipur Factory', city: 'Gazipur' }, { id: 6, company: 3, name: 'Chattogram Port WH', city: 'Chattogram' },
    { id: 7, company: 4, name: 'Newark DC', city: 'Newark' }, { id: 8, company: 4, name: 'Dallas DC', city: 'Dallas' },
  ];
  const P = (sku, name, line, type, cost, price, reorder, uom = 'pcs') => ({ sku, name, line, type, cost, price, reorder, uom });
  const items = [
    P('FNB-001', 'Basmati Rice 25kg bag', 1, 'stock', 21, 29.5, 200), P('FNB-002', 'Olive Oil 1L (case of 12)', 1, 'stock', 58, 79, 120, 'case'), P('FNB-003', 'Instant Noodles (carton 40)', 1, 'stock', 9.5, 14.2, 400, 'carton'), P('FNB-004', 'Tea Leaves 1kg', 1, 'stock', 6.8, 10.4, 300, 'kg'), P('FNB-005', 'Canned Tomato (carton 24)', 1, 'stock', 17, 24.8, 250, 'carton'), P('FNB-006', 'Sugar 50kg sack', 1, 'stock', 27, 36, 150, 'sack'),
    P('PKG-001', 'Corrugated Box 40x30x30', 2, 'stock', 0.62, 1.05, 4000), P('PKG-002', 'Stretch Film Roll', 2, 'stock', 6.4, 10.9, 500, 'roll'), P('PKG-003', 'Kraft Paper Bag (100)', 2, 'stock', 4.1, 7.2, 800, 'pack'), P('PKG-004', 'PET Bottle 500ml (1000)', 2, 'stock', 38, 61, 120, 'pack'), P('PKG-005', 'Pallet 1200x800', 2, 'stock', 7.5, 12.5, 600),
    P('TEX-001', 'Cotton T-shirt Basic', 3, 'stock', 2.1, 4.9, 3000), P('TEX-002', 'Denim Jeans Straight', 3, 'stock', 6.8, 14.5, 1500), P('TEX-003', 'Polo Shirt Pique', 3, 'stock', 3.4, 7.8, 2000), P('TEX-004', 'Hoodie Fleece', 3, 'stock', 7.9, 17.5, 1000), P('TEX-005', 'Cotton Fabric Roll 100m', 3, 'stock', 95, 140, 100, 'roll'),
    P('ELC-001', 'LED Panel Light 40W', 4, 'stock', 9.2, 17.9, 600), P('ELC-002', 'Power Strip 6-way', 4, 'stock', 3.8, 8.6, 900), P('ELC-003', 'Industrial Sensor Module', 4, 'stock', 24, 49, 300), P('ELC-004', 'Cable Reel 100m', 4, 'stock', 31, 52, 200, 'reel'), P('ELC-005', 'Wi-Fi Router AC1200', 4, 'stock', 18, 33, 400),
    P('IND-001', 'Safety Gloves (dozen)', 5, 'stock', 11, 19.5, 400, 'dozen'), P('IND-002', 'Hydraulic Hose 3m', 5, 'stock', 16, 29, 250), P('IND-003', 'Bearing 6204', 5, 'stock', 2.9, 6.4, 1500), P('IND-004', 'Steel Bolt Set M10 (100)', 5, 'stock', 5.2, 9.8, 700, 'set'), P('IND-005', 'Welding Wire 15kg', 5, 'stock', 39, 62, 150, 'spool'),
    P('MFG-001', 'Ready Meal Kit (boxed)', 1, 'manufactured', 0, 8.9, 300), P('MFG-002', 'Branded Retail Pack Assortment', 2, 'manufactured', 0, 16.8, 200), P('MFG-003', 'Uniform Set (shirt + trouser)', 3, 'manufactured', 0, 21, 200),
    P('SRV-001', 'Installation & Setup Service', 4, 'service', 0, 120, 0, 'job'), P('SRV-002', 'Logistics Handling Fee', 5, 'service', 0, 45, 0, 'job'),
  ];
  db.data.items = items.map((x, i) => ({ id: i + 1, ...x, active: true })); db.seq.items = items.length;
  const itBy = sku => db.data.items.find(i => i.sku === sku).id;
  db.data.boms = [
    { id: 1, item: itBy('MFG-001'), labour: 1.1, overhead: 0.5, lines: [{ item: itBy('FNB-001'), qty: 0.2 }, { item: itBy('FNB-005'), qty: 0.05 }, { item: itBy('PKG-003'), qty: 0.01 }] },
    { id: 2, item: itBy('MFG-002'), labour: 1.4, overhead: 0.6, lines: [{ item: itBy('PKG-001'), qty: 2 }, { item: itBy('PKG-003'), qty: 0.05 }, { item: itBy('PKG-002'), qty: 0.02 }] },
    { id: 3, item: itBy('MFG-003'), labour: 2.2, overhead: 0.9, lines: [{ item: itBy('TEX-005'), qty: 0.03 }, { item: itBy('TEX-001'), qty: 1 }] },
  ]; db.seq.boms = 3;
  // partners
  const cn = ['Harbor Wholesale', 'Metro Retail Group', 'GreenLeaf Supermarkets', 'Pacific Distributors', 'Summit Hardware', 'BlueRiver Hospitality', 'Nova Fashion House', 'Orion Electronics Mart', 'Pioneer Foods Co', 'Lakeside Trading', 'Crescent Supplies', 'Atlas Industrial', 'Sunrise Mini Marts', 'Eastern Garments Buying', 'Redwood Builders', 'Kite Online Store', 'Maple Catering', 'Zenith Stationers'];
  const vn = ['Prime Agro Traders', 'Global Resin Corp', 'Fiber & Thread Mills', 'Voltex Components', 'SteelWorks Supply', 'Oceanic Paper Mills', 'Greenfield Farms Co-op', 'Nimbus Plastics', 'Titan Fasteners', 'Sparkle Chemicals'];
  let pid = 0; const partners = [];
  for (const c of db.data.companies) { cn.forEach((n, i) => { if (i % 4 === c.id - 1 || i % 5 === 0) partners.push({ id: ++pid, type: 'customer', name: n + ' (' + c.code + ')', country: c.country, email: `sales${pid}@example.invalid`, terms: pick([15, 30, 45, 60]), company: c.id, icCompany: null }); }); }
  for (const c of db.data.companies) { vn.forEach((n, i) => { if (i % 3 === c.id % 3 || i % 4 === 0) partners.push({ id: ++pid, type: 'vendor', name: n + ' (' + c.code + ')', country: c.country, email: `buy${pid}@example.invalid`, terms: pick([30, 45, 60]), company: c.id, icCompany: null }); }); }
  for (const a of db.data.companies) for (const b of db.data.companies) if (a.id !== b.id) partners.push({ id: ++pid, type: 'customer', name: b.name + ' (intercompany)', country: b.country, email: '', terms: 30, company: a.id, icCompany: b.id });
  db.data.partners = partners; db.seq.partners = pid;
  // departments & employees
  db.data.departments = ['Finance', 'Sales', 'Procurement', 'Warehouse', 'Production', 'HR & Admin'].map((n, i) => ({ id: i + 1, name: n })); db.seq.departments = 6;
  const fn = ['Lena', 'Marco', 'Aiko', 'Farid', 'Sofia', 'Jonas', 'Nur', 'Arif', 'Maya', 'Tariq', 'Elena', 'Ravi', 'Hana', 'Omar', 'Greta', 'Liam', 'Sara', 'Khalid', 'Mina', 'Noah'];
  const ln = ['Berg', 'Tan', 'Rahim', 'Costa', 'Lee', 'Haque', 'Weber', 'Chen', 'Ali', 'Novak', 'Ortiz', 'Das', 'Kim', 'Brown', 'Singh', 'Park'];
  const emps = []; let eid = 0; const titles = ['Accountant', 'Sales Executive', 'Buyer', 'Warehouse Operator', 'Production Supervisor', 'HR Officer', 'Manager', 'Analyst'];
  const base = { 1: 1500, 2: 1800, 3: 20000, 4: 1800 };
  for (const c of db.data.companies) for (let i = 0; i < 9; i++) emps.push({ id: ++eid, company: c.id, code: c.code + '-' + String(i + 1).padStart(3, '0'), name: pick(fn) + ' ' + pick(ln), dept: 1 + (i % 6), title: titles[i % titles.length], joined: addDays(todayStr, -Math.floor(between(200, 1500))), basic: r2(base[c.id] * between(0.7, 1.8)), allowance: r2(base[c.id] * between(0.05, 0.2)), status: 'active' });
  db.data.employees = emps; db.seq.employees = eid;
  db.data.leaves = []; db.seq.leaves = 0;
  for (let i = 0; i < 14; i++) { const e = pick(emps); const s = addDays(todayStr, -Math.floor(between(-20, 120))); const d = 1 + Math.floor(R() * 5); db.data.leaves.push({ id: ++db.seq.leaves, employee: e.id, company: e.company, type: pick(['Annual', 'Sick', 'Casual']), from: s, to: addDays(s, d - 1), days: d, status: s > todayStr ? pick(['requested', 'approved']) : 'approved', reason: '' }); }
  for (const k of ['journals', 'stockMoves', 'salesOrders', 'purchaseOrders', 'payments', 'prodOrders', 'payrollRuns', 'assets', 'audit']) db.data[k] = [];
  // ---- history ----
  const start = addDays(todayStr, -270);
  for (const c of db.data.companies) { const cap = { 1: 900000, 2: 3000000, 3: 80000000, 4: 1000000 }[c.id]; ops.post(c.id, start, 'Opening capital (sample)', [{ acct: '1000', debit: cap }, { acct: '3000', credit: cap }], { src: 'opening' }); }
  const whs = c => db.data.warehouses.filter(w => w.company === c.id);
  const sc = c => 1.08 / ops.rate(c.currency);
  const stockItems = db.data.items.filter(i => i.type === 'stock');
  const mkt = (c, d) => { const t = r2(between(1800, 5200) * sc(c)); ops.post(c.id, d, 'Marketing campaign', [{ acct: '6320', debit: t }, { acct: '1000', credit: t }], { src: 'manual' }); };
  const addPO = (c, d, lines, w) => {
    const vend = pick(partners.filter(p => p.type === 'vendor' && p.company === c.id)); const po = ops.savePO({ company: c.id, vendor: vend.id, date: d, wh: w.id, lines });
    ops.poAction(po.id, 'submit', { date: d }); if (po.status === 'pending approval') ops.poAction(po.id, 'approve', { date: d });
    ops.poAction(po.id, 'receive', { date: addDays(d, 5) }); if (R() < .92) { ops.poAction(po.id, 'bill', { date: addDays(d, 6) }); if (R() < .75) ops.pay({ kind: 'vendor', docId: po.id, date: addDays(d, 6 + Math.floor(between(10, 40))) > todayStr ? todayStr : addDays(d, 6 + Math.floor(between(10, 40))), amount: po.total }); }
  };
  // opening purchases
  for (const c of db.data.companies) for (const w of whs(c)) { const lines = stockItems.filter(() => R() < .75).map(i => ({ item: i.id, qty: Math.round(i.reorder * between(2.5, 5)) || 100, price: r2(i.cost * sc(c) * between(.95, 1.05)) })); if (lines.length) { for (let k = 0; k < lines.length; k += 8) addPO(c, addDays(start, 2 + k), lines.slice(k, k + 8), w); } }
  for (let day = -265; day <= 0; day += 3) {
    const d = addDays(todayStr, day);
    for (const c of db.data.companies) {
      const cust = partners.filter(p => p.type === 'customer' && p.company === c.id);
      for (let n = 0; n < 4; n++) {
        if (R() > .8) continue; const w = pick(whs(c)); const cu = pick(cust); const ic = !!cu.icCompany; if (ic && R() < .6) continue;
        const cand = stockItems.filter(i => ops.onHand(c.id, w.id, i.id) > 30); if (!cand.length) continue;
        const lines = []; for (let k = 0; k < 1 + Math.floor(R() * 3); k++) { const i = pick(cand); if (lines.some(l => l.item === i.id)) continue; const avail = ops.onHand(c.id, w.id, i.id); const q = Math.max(1, Math.min(Math.floor(avail * between(.08, .3)), Math.round(i.reorder * .8) + 5)); lines.push({ item: i.id, qty: q, price: r2(i.price * sc(c) * between(.97, 1.04)), disc: pick([0, 0, 2, 5]) }); }
        if (!lines.length) continue;
        try {
          const so = ops.saveSO({ company: c.id, customer: cu.id, date: d, wh: w.id, lines }); ops.soAction(so.id, 'confirm'); ops.soAction(so.id, 'deliver', { date: addDays(d, 1) > todayStr ? d : addDays(d, 1) });
          const r = R(); const invd = addDays(d, 2) > todayStr ? todayStr : addDays(d, 2);
          if (r < .9) { ops.soAction(so.id, 'invoice', { date: invd }); const age = (new Date(todayStr) - new Date(invd)) / 864e5; const rr = R(); if (age > 20 && rr < .9) { const pd = addDays(invd, Math.floor(between(8, 50))); ops.pay({ kind: 'customer', docId: so.id, date: pd > todayStr ? todayStr : pd, amount: rr < .12 ? r2(so.total * .5) : so.total }); } }
        } catch (e) { /* skip when stock rules block */ }
      }
      if (day % 6 === 0 && day < 0) { // replenish
        const w = pick(whs(c)); const low = stockItems.filter(i => ops.onHand(c.id, w.id, i.id) < i.reorder * 2).slice(0, 14);
        if (low.length) addPO(c, d, low.map(i => ({ item: i.id, qty: Math.round(i.reorder * between(2, 4)), price: r2(i.cost * sc(c) * between(.95, 1.06)) })), w);
      }
    }
    if (day % 30 === 0) for (const c of db.data.companies) { mkt(c, d); const rent = r2(between(2500, 4200) * sc(c)); ops.post(c.id, d, 'Rent & utilities', [{ acct: '6310', debit: rent }, { acct: '1000', credit: rent }], { src: 'manual' }); }
  }
  // production
  for (const c of [db.data.companies[0], db.data.companies[1], db.data.companies[2]]) {
    const w = whs(c)[0]; const bomIds = c.id === 1 ? [1] : c.id === 2 ? [2] : [3];
    for (const b of bomIds) { const bom = db.data.boms.find(x => x.id === b); for (const l of bom.lines) { const have = ops.onHand(c.id, w.id, l.item); if (have < 500 * l.qty) { try { addPO(c, addDays(todayStr, -60), [{ item: l.item, qty: Math.ceil(800 * l.qty), price: r2(db.data.items.find(i => i.id === l.item).cost * sc(c)) }], w); } catch (e) { } } }
      for (let k = 0; k < 3; k++) { const mo = db.insert('prodOrders', { no: 'MO-' + String(db.nextId('mono')).padStart(5, '0'), company: c.id, bom: b, qty: 100 + k * 50, wh: w.id, date: addDays(todayStr, -50 + k * 15), status: 'released' }); try { ops.produce(mo.id, addDays(todayStr, -48 + k * 15)); } catch (e) { mo.status = 'released'; } }
      db.insert('prodOrders', { no: 'MO-' + String(db.nextId('mono')).padStart(5, '0'), company: c.id, bom: b, qty: 120, wh: w.id, date: todayStr, status: 'planned' });
    }
  }
  // assets, payroll, depreciation
  const assetDefs = [['Delivery Van', 38000, 60, 5000], ['Packing Line Machine', 120000, 96, 10000], ['Office IT Equipment', 24000, 36, 0], ['Warehouse Racking', 46000, 120, 4000]];
  for (const c of db.data.companies) assetDefs.forEach((a, i) => { if ((i + c.id) % 2 === 0 || i === 0) ops.acquireAsset({ company: c.id, name: a[0] + ' ' + c.code, cost: r2(a[1] * sc(c)), lifeMonths: a[2], salvage: r2(a[3] * sc(c)) }, addDays(start, 10 + i * 20)); });
  const months = []; for (let m = 8; m >= 1; m--) { const d = new Date(todayStr + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - m); months.push(d.toISOString().slice(0, 7)); }
  for (const ym of months) for (const c of db.data.companies) {
    const last = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).toISOString().slice(0, 10);
    try { const run = ops.runPayroll(c.id, ym, last); ops.payPayroll(run.id, last); } catch (e) { }
    try { ops.depreciate(c.id, ym, last); } catch (e) { }
  }
  // open pipeline
  for (const c of db.data.companies) { const w = whs(c)[0]; const cust = partners.filter(p => p.type === 'customer' && p.company === c.id && !p.icCompany);
    for (let k = 0; k < 4; k++) { const cand = stockItems.filter(i => ops.onHand(c.id, w.id, i.id) > 50); if (!cand.length) break; const i = pick(cand); const so = ops.saveSO({ company: c.id, customer: pick(cust).id, date: addDays(todayStr, -k), wh: w.id, lines: [{ item: i.id, qty: 10 + k * 5, price: r2(i.price * sc(c)), disc: 0 }] }); if (k < 3) ops.soAction(so.id, 'confirm'); }
    const ii = pick(stockItems); const vend = pick(partners.filter(p => p.type === 'vendor' && p.company === c.id)); const po = ops.savePO({ company: c.id, vendor: vend.id, date: todayStr, wh: w.id, lines: [{ item: ii.id, qty: 5000, price: r2(ii.cost * sc(c) * 3) }] }); ops.poAction(po.id, 'submit', { date: todayStr }); }
  const left = db.col('leaves'); void left;
  for (const k of Object.keys(db.data)) { const mx = db.data[k].reduce((m, r) => Math.max(m, +r.id || 0), 0); db.seq[k] = Math.max(db.seq[k] || 0, mx); }
  ops.audit('seed', 'system', 'Sample data generated', 'system'); db.data.audit.forEach((a, i) => a.id = i + 1);
  return { data: db.data, seq: db.seq };
}
