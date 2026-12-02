// Ordinexa ERP: domain logic (posting engine, inventory, documents). Original code.
import { r2, num, addDays, today } from './core.js';

export const ACCOUNTS = [
  ['1000', 'Cash & Bank', 'asset', 'cash'], ['1100', 'Accounts Receivable', 'asset', 'ar'], ['1150', 'Intercompany Receivable', 'asset', 'icar'],
  ['1200', 'Inventory', 'asset', 'inv'], ['1300', 'Input Tax Receivable', 'asset', 'taxin'], ['1500', 'Fixed Assets (cost)', 'asset', 'fa'], ['1510', 'Accumulated Depreciation', 'asset', 'accdep'],
  ['2000', 'Accounts Payable', 'liability', 'ap'], ['2050', 'Goods Received Not Invoiced', 'liability', 'grni'], ['2100', 'Output Tax Payable', 'liability', 'taxout'], ['2150', 'Intercompany Payable', 'liability', 'icap'],
  ['2200', 'Payroll Payable', 'liability', 'payroll'], ['2210', 'Payroll Taxes & Contributions Payable', 'liability', 'payrolltax'],
  ['3000', 'Share Capital', 'equity', 'capital'], ['3100', 'Retained Earnings', 'equity', 're'],
  ['4000', 'Sales Revenue', 'revenue', 'sales'], ['4900', 'Intercompany Revenue', 'revenue', 'icrev'],
  ['5000', 'Cost of Goods Sold', 'expense', 'cogs'], ['5100', 'Intercompany Purchases', 'expense', 'icpur'], ['5200', 'Production Overhead Absorbed', 'expense', 'ohabs'],
  ['6000', 'Salaries & Wages', 'expense', 'salary'], ['6010', 'Employer Contributions', 'expense', 'ercontrib'], ['6100', 'Depreciation Expense', 'expense', 'dep'], ['6200', 'Inventory Adjustments', 'expense', 'invadj'],
  ['6300', 'Operating Expenses', 'expense', 'opex'], ['6310', 'Rent & Utilities', 'expense', 'rent'], ['6320', 'Marketing & Selling', 'expense', 'mkt'],
];
export const IC_ACCTS = ['1150', '2150', '4900', '5100'];
export const pad = (n, w = 5) => String(n).padStart(w, '0');
export const DEBIT_NORMAL = t => t === 'asset' || t === 'expense';

export class Ops {
  constructor(db) { this.db = db; this.cache = null; this.cacheLen = -1; }
  get S() { return this.db.col('settings')[0]; }
  acct(sub) { const a = this.db.col('accounts').find(x => x.sub === sub); if (!a) throw new Error('Account missing: ' + sub); return a.code; }
  company(id) { return this.db.get('companies', id); }
  rate(cur) { return cur === this.S.groupCurrency ? 1 : (this.S.rates[cur] || 1); }
  audit(action, entity, ref, user = 'system') { this.db.insert('audit', { ts: new Date().toISOString(), user: this.user || user, action, entity, ref }); }
  // ---------- journal ----------
  post(company, date, memo, lines, { src = 'manual', srcId = null, ref = '' } = {}) {
    if (!company) throw new Error('Company is required');
    if (!date) throw new Error('Posting date is required');
    if (this.S.lockDate && date <= this.S.lockDate) throw new Error(`Period is locked up to ${this.S.lockDate}. Posting date ${date} is not allowed.`);
    const L = lines.filter(l => l && (num(l.debit) || num(l.credit))).map(l => ({ acct: String(l.acct), debit: r2(num(l.debit)), credit: r2(num(l.credit)), pl: l.pl || null, memo: l.memo || '' }));
    if (L.length < 2) throw new Error('A journal entry needs at least two lines');
    for (const l of L) { if (!this.db.col('accounts').some(a => a.code === l.acct)) throw new Error('Unknown account ' + l.acct); if (l.debit < 0 || l.credit < 0) throw new Error('Negative amounts are not allowed'); if (l.debit && l.credit) throw new Error('A line cannot have both debit and credit'); }
    const d = r2(L.reduce((a, l) => a + l.debit, 0)), c = r2(L.reduce((a, l) => a + l.credit, 0));
    if (Math.abs(d - c) > 0.005) throw new Error(`Entry is not balanced: debit ${d.toFixed(2)} vs credit ${c.toFixed(2)}`);
    const je = this.db.insert('journals', { no: 'JV-' + pad(this.db.nextId('jvno'), 6), company, date, memo, ref, src, srcId, lines: L, reversed: false, reversalOf: null });
    return je;
  }
  reverse(jeId, date) {
    const je = this.db.get('journals', jeId); if (!je) throw new Error('Entry not found'); if (je.reversed) throw new Error('Already reversed'); if (je.reversalOf) throw new Error('A reversal entry cannot be reversed');
    const r = this.post(je.company, date, 'Reversal of ' + je.no + ' · ' + je.memo, je.lines.map(l => ({ acct: l.acct, debit: l.credit, credit: l.debit, pl: l.pl })), { src: 'reversal', srcId: je.id });
    r.reversalOf = je.id; je.reversed = true; this.db.touch('journals'); this.audit('reverse', 'journal', je.no); return r;
  }
  // ---------- inventory ----------
  _state() {
    const mv = this.db.col('stockMoves');
    if (this.cache && this.cacheLen === mv.length) return this.cache;
    const s = { q: {}, qc: {}, vc: {} };
    for (const m of mv) this._apply(s, m);
    this.cache = s; this.cacheLen = mv.length; return s;
  }
  _apply(s, m) {
    const k = m.company + '|' + m.wh + '|' + m.item, kc = m.company + '|' + m.item;
    s.q[k] = r2((s.q[k] || 0) + m.qty);
    s.qc[kc] = (s.qc[kc] || 0); s.vc[kc] = (s.vc[kc] || 0);
    s.qc[kc] += m.qty; s.vc[kc] += m.qty * m.unitCost;
    if (Math.abs(s.qc[kc]) < 1e-9) s.vc[kc] = 0;
  }
  onHand(company, wh, item) { return this._state().q[company + '|' + wh + '|' + item] || 0; }
  onHandCo(company, item) { return this._state().qc[company + '|' + item] || 0; }
  avgCost(company, item) { const s = this._state(), k = company + '|' + item; const q = s.qc[k] || 0; if (q > 1e-9) return s.vc[k] / q; const it = this.db.get('items', item); return it ? it.cost : 0; }
  stockValue(company, item) { const s = this._state(); return r2(s.vc[company + '|' + item] || 0); }
  addMove(m) { // m: company,wh,item,qty,date,kind,ref,unitCost?
    const s = this._state();
    if (m.qty < 0) m.unitCost = r2(this.avgCost(m.company, m.item) * 1e4) / 1e4; // issue at moving average
    m.unitCost = m.unitCost ?? this.avgCost(m.company, m.item);
    const rec = this.db.insert('stockMoves', m); this._apply(s, rec); this.cacheLen = this.db.col('stockMoves').length; return rec;
  }
  // ---------- totals ----------
  taxRate(company) { return num(this.company(company).taxRate); }
  docTotals(company, lines, disc = true) {
    let net = 0; for (const l of lines) net += num(l.qty) * num(l.price) * (1 - (disc ? num(l.disc) : 0) / 100);
    net = r2(net); const tax = r2(net * this.taxRate(company) / 100); return { net, tax, total: r2(net + tax) };
  }
  // ---------- sales ----------
  saveSO(rec) {
    if (!rec.lines || !rec.lines.length) throw new Error('Add at least one line');
    for (const l of rec.lines) { if (!l.item) throw new Error('Every line needs an item'); if (num(l.qty) <= 0) throw new Error('Quantity must be greater than zero'); if (num(l.price) < 0) throw new Error('Price cannot be negative'); }
    const t = this.docTotals(rec.company, rec.lines); Object.assign(rec, t);
    if (rec.id) { const o = this.db.get('salesOrders', rec.id); if (o.status !== 'draft') throw new Error('Only draft orders can be edited'); Object.assign(o, rec); this.db.touch('salesOrders'); return o; }
    return this.db.insert('salesOrders', { ...rec, no: 'SO-' + pad(this.db.nextId('sono')), status: 'draft', paid: 0, delivered: false, invoiceNo: null });
  }
  soAction(id, act, arg = {}) {
    const so = this.db.get('salesOrders', id); if (!so) throw new Error('Order not found');
    const date = arg.date || today();
    if (act === 'confirm') { if (so.status !== 'draft') throw new Error('Only draft orders can be confirmed'); so.status = 'confirmed'; }
    else if (act === 'cancel') { if (!['draft', 'confirmed'].includes(so.status)) throw new Error('Delivered or invoiced orders cannot be cancelled'); so.status = 'cancelled'; }
    else if (act === 'deliver') {
      if (so.status !== 'confirmed') throw new Error('Confirm the order first'); if (so.delivered) throw new Error('Already delivered');
      const stock = so.lines.filter(l => this.db.get('items', l.item).type !== 'service');
      for (const l of stock) { const have = this.onHand(so.company, so.wh, l.item); if (have + 1e-9 < l.qty) throw new Error(`Insufficient stock for ${this.db.get('items', l.item).sku}: ${have} available in this warehouse, ${l.qty} required`); }
      const byPl = {}; let tot = 0;
      for (const l of stock) { const m = this.addMove({ company: so.company, wh: so.wh, item: l.item, qty: -l.qty, date, kind: 'delivery', ref: so.no }); const v = r2(-m.qty * m.unitCost); const pl = this.db.get('items', l.item).line; byPl[pl] = r2((byPl[pl] || 0) + v); tot = r2(tot + v); }
      so.cogs = tot;
      if (tot > 0) this.post(so.company, date, 'COGS for ' + so.no, [...Object.entries(byPl).map(([pl, v]) => ({ acct: this.acct('cogs'), debit: v, pl: +pl })), { acct: this.acct('inv'), credit: tot }], { src: 'delivery', srcId: so.id, ref: so.no });
      so.delivered = true; so.deliveredOn = date; so.status = 'delivered';
    } else if (act === 'invoice') {
      if (so.status !== 'delivered' && !(so.status === 'confirmed' && so.lines.every(l => this.db.get('items', l.item).type === 'service'))) throw new Error('Deliver the goods before invoicing');
      const cust = this.db.get('partners', so.customer); const ic = cust.icCompany || null;
      const byPl = {}; for (const l of so.lines) { const pl = this.db.get('items', l.item).line; byPl[pl] = r2((byPl[pl] || 0) + l.qty * l.price * (1 - num(l.disc) / 100)); }
      const lines = [{ acct: ic ? this.acct('icar') : this.acct('ar'), debit: so.total }];
      for (const [pl, v] of Object.entries(byPl)) lines.push({ acct: ic ? this.acct('icrev') : this.acct('sales'), credit: r2(v), pl: +pl });
      // fix rounding between sum of rounded lines and net
      const sumNet = r2(Object.values(byPl).reduce((a, v) => a + r2(v), 0)); const diff = r2(so.net - sumNet); if (diff) lines[1].credit = r2(lines[1].credit + diff);
      if (so.tax) lines.push({ acct: this.acct('taxout'), credit: so.tax });
      const je = this.post(so.company, date, 'Invoice ' + so.no + ' · ' + cust.name, lines, { src: 'invoice', srcId: so.id, ref: so.no });
      so.invoiceNo = 'INV-' + pad(this.db.nextId('invno')); so.invoiceDate = date; so.dueDate = addDays(date, cust.terms || 30); so.status = 'invoiced'; so.jeInvoice = je.id;
      if (ic) { // mirror in buyer company: expense + intercompany payable (converted)
        const buyer = this.company(ic), seller = this.company(so.company);
        const f = this.rate(seller.currency) / this.rate(buyer.currency); const nb = r2(so.net * f), tb = r2(so.tax * f), amt = r2(nb + tb);
        const ml = [{ acct: this.acct('icpur'), debit: nb }, { acct: this.acct('icap'), credit: amt }]; if (tb) ml.splice(1, 0, { acct: this.acct('taxin'), debit: tb });
        this.post(ic, date, `Intercompany purchase ${so.invoiceNo} from ${seller.name}`, ml, { src: 'ic-mirror', srcId: so.id, ref: so.invoiceNo });
        so.icMirror = amt;
      }
    } else throw new Error('Unknown action');
    this.db.touch('salesOrders'); this.audit(act, 'sales order', so.no); return so;
  }
  // ---------- purchasing ----------
  savePO(rec) {
    if (!rec.lines || !rec.lines.length) throw new Error('Add at least one line');
    for (const l of rec.lines) { if (!l.item) throw new Error('Every line needs an item'); if (num(l.qty) <= 0) throw new Error('Quantity must be greater than zero'); if (num(l.price) < 0) throw new Error('Price cannot be negative'); }
    Object.assign(rec, this.docTotals(rec.company, rec.lines, false));
    if (rec.id) { const o = this.db.get('purchaseOrders', rec.id); if (!['draft', 'pending approval'].includes(o.status)) throw new Error('This order can no longer be edited'); Object.assign(o, rec); this.db.touch('purchaseOrders'); return o; }
    return this.db.insert('purchaseOrders', { ...rec, no: 'PO-' + pad(this.db.nextId('pono')), status: 'draft', paid: 0 });
  }
  usdEq(company, amt) { return amt * this.rate(this.company(company).currency); }
  poAction(id, act, arg = {}) {
    const po = this.db.get('purchaseOrders', id); if (!po) throw new Error('Order not found'); const date = arg.date || today();
    if (act === 'submit') { if (po.status !== 'draft') throw new Error('Only draft orders can be submitted'); po.status = this.usdEq(po.company, po.total) > this.S.poApprovalUsd ? 'pending approval' : 'approved'; }
    else if (act === 'approve') { if (po.status !== 'pending approval') throw new Error('Nothing to approve'); po.status = 'approved'; po.approvedOn = date; }
    else if (act === 'reject') { if (po.status !== 'pending approval') throw new Error('Nothing to reject'); po.status = 'draft'; }
    else if (act === 'cancel') { if (!['draft', 'pending approval', 'approved'].includes(po.status)) throw new Error('Received orders cannot be cancelled'); po.status = 'cancelled'; }
    else if (act === 'receive') {
      if (po.status !== 'approved') throw new Error('The order must be approved before goods can be received');
      let tot = 0; for (const l of po.lines) { const v = r2(l.qty * l.price); this.addMove({ company: po.company, wh: po.wh, item: l.item, qty: +l.qty, unitCost: +l.price, date, kind: 'receipt', ref: po.no }); tot = r2(tot + v); }
      this.post(po.company, date, 'Goods received ' + po.no, [{ acct: this.acct('inv'), debit: tot }, { acct: this.acct('grni'), credit: tot }], { src: 'receipt', srcId: po.id, ref: po.no });
      po.status = 'received'; po.receivedOn = date;
    } else if (act === 'bill') {
      if (po.status !== 'received') throw new Error('Receive the goods before posting the vendor bill'); const v = this.db.get('partners', po.vendor);
      const lines = [{ acct: this.acct('grni'), debit: po.net }, { acct: this.acct('ap'), credit: po.total }]; if (po.tax) lines.splice(1, 0, { acct: this.acct('taxin'), debit: po.tax });
      const je = this.post(po.company, date, 'Vendor bill ' + po.no + ' · ' + v.name, lines, { src: 'bill', srcId: po.id, ref: po.no });
      po.status = 'billed'; po.billDate = date; po.dueDate = addDays(date, v.terms || 30); po.jeBill = je.id;
    } else throw new Error('Unknown action');
    this.db.touch('purchaseOrders'); this.audit(act, 'purchase order', po.no); return po;
  }
  // ---------- payments ----------
  pay({ kind, docId, date, amount, method = 'Bank transfer', ref = '' }) {
    amount = r2(num(amount)); if (amount <= 0) throw new Error('Amount must be greater than zero');
    const so = kind === 'customer' ? this.db.get('salesOrders', docId) : this.db.get('purchaseOrders', docId); if (!so) throw new Error('Document not found');
    if (!['invoiced'].includes(so.status) && kind === 'customer') { if (so.status !== 'invoiced') throw new Error('Only invoiced orders can receive payments'); }
    if (kind === 'vendor' && so.status !== 'billed') throw new Error('Only billed purchase orders can be paid');
    const due = r2(so.total - so.paid); if (amount > due + 0.005) throw new Error(`Amount exceeds the open balance (${due.toFixed(2)})`);
    const part = kind === 'customer' ? this.db.get('partners', so.customer) : this.db.get('partners', so.vendor);
    const ic = !!part.icCompany;
    const lines = kind === 'customer' ? [{ acct: this.acct('cash'), debit: amount }, { acct: ic ? this.acct('icar') : this.acct('ar'), credit: amount }] : [{ acct: this.acct('ap'), debit: amount }, { acct: this.acct('cash'), credit: amount }];
    const je = this.post(so.company, date, (kind === 'customer' ? 'Receipt ' : 'Payment ') + so.no + ' · ' + part.name, lines, { src: 'payment', srcId: so.id, ref: ref || so.no });
    so.paid = r2(so.paid + amount); if (so.paid >= so.total - 0.005) so.status = 'paid';
    if (ic && kind === 'customer') { const buyer = this.company(part.icCompany), seller = this.company(so.company); const ba = r2(amount * this.rate(seller.currency) / this.rate(buyer.currency)); this.post(buyer.id, date, `Intercompany settlement ${so.invoiceNo || so.no} to ${seller.name}`, [{ acct: this.acct('icap'), debit: ba }, { acct: this.acct('cash'), credit: ba }], { src: 'ic-payment', srcId: so.id }); }
    this.db.touch(kind === 'customer' ? 'salesOrders' : 'purchaseOrders');
    const p = this.db.insert('payments', { company: so.company, kind, docType: kind === 'customer' ? 'SO' : 'PO', docId, docNo: so.no, partner: part.id, date, amount, method, ref, je: je.id });
    this.audit('payment', kind, so.no + ' ' + amount); return p;
  }
  // ---------- stock operations ----------
  transfer({ company, from, to, item, qty, date }) {
    qty = num(qty); if (qty <= 0) throw new Error('Quantity must be greater than zero'); if (from === to) throw new Error('Source and destination must differ');
    const wf = this.db.get('warehouses', from), wt = this.db.get('warehouses', to); if (wf.company !== company || wt.company !== company) throw new Error('Transfers are within one company');
    if (this.onHand(company, from, item) + 1e-9 < qty) throw new Error('Insufficient stock in source warehouse');
    const out = this.addMove({ company, wh: from, item, qty: -qty, date, kind: 'transfer-out', ref: 'TRF' });
    this.addMove({ company, wh: to, item, qty, unitCost: out.unitCost, date, kind: 'transfer-in', ref: 'TRF' }); this.audit('transfer', 'stock', `${qty} × ${this.db.get('items', item).sku}`);
  }
  adjust({ company, wh, item, counted, date, reason }) {
    counted = num(counted); const have = this.onHand(company, wh, item); const d = r2(counted - have); if (!d) throw new Error('Counted quantity equals system quantity: nothing to adjust');
    const it = this.db.get('items', item);
    if (d < 0) { const m = this.addMove({ company, wh, item, qty: d, date, kind: 'adjust', ref: reason || 'Count' }); const v = r2(-m.qty * m.unitCost); this.post(company, date, 'Stock adjustment ' + it.sku, [{ acct: this.acct('invadj'), debit: v, pl: it.line }, { acct: this.acct('inv'), credit: v }], { src: 'adjust', srcId: m.id }); }
    else { const c = this.avgCost(company, item) || it.cost; const m = this.addMove({ company, wh, item, qty: d, unitCost: c, date, kind: 'adjust', ref: reason || 'Count' }); const v = r2(d * c); this.post(company, date, 'Stock adjustment ' + it.sku, [{ acct: this.acct('inv'), debit: v }, { acct: this.acct('invadj'), credit: v, pl: it.line }], { src: 'adjust', srcId: m.id }); }
    this.audit('adjust', 'stock', it.sku + ' ' + d);
  }
  // ---------- manufacturing ----------
  produce(poId, date) {
    const mo = this.db.get('prodOrders', poId); if (!mo) throw new Error('Production order not found'); if (mo.status !== 'released') throw new Error('Release the order first');
    const bom = this.db.get('boms', mo.bom); const fg = this.db.get('items', bom.item);
    const need = bom.lines.map(l => ({ item: l.item, qty: r2(l.qty * mo.qty) }));
    for (const n of need) { const have = this.onHand(mo.company, mo.wh, n.item); if (have + 1e-9 < n.qty) throw new Error(`Shortage of ${this.db.get('items', n.item).sku}: need ${n.qty}, have ${have}`); }
    let comp = 0; for (const n of need) { const m = this.addMove({ company: mo.company, wh: mo.wh, item: n.item, qty: -n.qty, date, kind: 'prod-issue', ref: mo.no }); comp = r2(comp + (-m.qty * m.unitCost)); }
    const conv = r2((num(bom.labour) + num(bom.overhead)) * mo.qty); const total = r2(comp + conv);
    this.addMove({ company: mo.company, wh: mo.wh, item: bom.item, qty: mo.qty, unitCost: r2(total / mo.qty), date, kind: 'prod-receipt', ref: mo.no });
    const L = [{ acct: this.acct('inv'), debit: total }, { acct: this.acct('inv'), credit: comp }]; if (conv) L.push({ acct: this.acct('ohabs'), credit: conv });
    this.post(mo.company, date, 'Production ' + mo.no + ' · ' + fg.name, L, { src: 'production', srcId: mo.id, ref: mo.no });
    mo.status = 'done'; mo.doneOn = date; mo.unitCost = r2(total / mo.qty); mo.totalCost = total; this.db.touch('prodOrders'); this.audit('complete', 'production', mo.no); return mo;
  }
  mrp(company) { // shortages vs open sales demand + reorder levels
    const demand = {}; for (const so of this.db.col('salesOrders')) if (so.company === company && so.status === 'confirmed') for (const l of so.lines) demand[l.item] = (demand[l.item] || 0) + l.qty;
    const open = {}; for (const po of this.db.col('purchaseOrders')) if (po.company === company && ['approved', 'pending approval'].includes(po.status)) for (const l of po.lines) open[l.item] = (open[l.item] || 0) + l.qty;
    const prod = {}; for (const mo of this.db.col('prodOrders')) if (mo.company === company && ['planned', 'released'].includes(mo.status)) { const b = this.db.get('boms', mo.bom); prod[b.item] = (prod[b.item] || 0) + mo.qty; for (const l of b.lines) demand[l.item] = (demand[l.item] || 0) + l.qty * mo.qty; }
    const rows = [];
    for (const it of this.db.col('items')) { if (it.type === 'service') continue; const oh = this.onHandCo(company, it.id); const dem = demand[it.id] || 0; const inc = (open[it.id] || 0) + (prod[it.id] || 0); const proj = r2(oh - dem + inc); const need = Math.max(0, r2(num(it.reorder) - proj)); if (need > 0 || proj < 0) rows.push({ item: it, onHand: oh, demand: dem, incoming: inc, projected: proj, suggest: Math.max(need, proj < 0 ? -proj : 0) }); }
    return rows;
  }
  // ---------- payroll ----------
  runPayroll(company, month, date) { // month 'YYYY-MM'
    if (this.db.col('payrollRuns').some(r => r.company === company && r.month === month && r.status !== 'void')) throw new Error('Payroll for this company and month already exists');
    const c = this.company(company); const emps = this.db.col('employees').filter(e => e.company === company && e.status === 'active' && e.joined.slice(0, 7) <= month);
    if (!emps.length) throw new Error('No active employees in this company for that month');
    const lines = emps.map(e => { const gross = r2(num(e.basic) + num(e.allowance)); const tax = r2(gross * num(c.incomeTaxPct) / 100); const soc = r2(gross * num(c.empSocialPct) / 100); const er = r2(gross * num(c.erSocialPct) / 100); return { emp: e.id, gross, tax, soc, er, net: r2(gross - tax - soc) }; });
    const sum = k => r2(lines.reduce((a, l) => a + l[k], 0)); const gross = sum('gross'), tax = sum('tax'), soc = sum('soc'), er = sum('er'), net = sum('net');
    const je = this.post(company, date, 'Payroll ' + month, [{ acct: this.acct('salary'), debit: gross }, { acct: this.acct('ercontrib'), debit: er }, { acct: this.acct('payroll'), credit: net }, { acct: this.acct('payrolltax'), credit: r2(tax + soc + er) }], { src: 'payroll', ref: month });
    const run = this.db.insert('payrollRuns', { company, month, date, lines, gross, tax, soc, er, net, status: 'posted', paid: false, je: je.id }); je.srcId = run.id; this.audit('payroll', 'run', month + ' ' + c.code); return run;
  }
  payPayroll(runId, date) {
    const r = this.db.get('payrollRuns', runId); if (r.paid) throw new Error('Already paid');
    this.post(r.company, date, 'Net salaries paid ' + r.month, [{ acct: this.acct('payroll'), debit: r.net }, { acct: this.acct('cash'), credit: r.net }], { src: 'payroll-pay', srcId: r.id }); r.paid = true; r.paidOn = date; this.db.touch('payrollRuns'); this.audit('payroll-pay', 'run', r.month);
  }
  // ---------- fixed assets ----------
  acquireAsset(rec, date) {
    const a = this.db.insert('assets', { ...rec, accum: 0, lastDep: null, status: 'active', acquired: date });
    this.post(rec.company, date, 'Asset acquired · ' + rec.name, [{ acct: this.acct('fa'), debit: rec.cost }, { acct: this.acct('cash'), credit: rec.cost }], { src: 'asset', srcId: a.id }); this.audit('acquire', 'asset', rec.name); return a;
  }
  depreciate(company, ym, date) {
    let n = 0, tot = 0;
    for (const a of this.db.col('assets')) {
      if (a.company !== company || a.status !== 'active' || a.acquired.slice(0, 7) > ym || (a.lastDep && a.lastDep >= ym)) continue;
      const mdep = r2((a.cost - num(a.salvage)) / a.lifeMonths); const left = r2(a.cost - num(a.salvage) - a.accum); const d = Math.min(mdep, left); if (d <= 0) continue;
      this.post(company, date, `Depreciation ${ym} · ${a.name}`, [{ acct: this.acct('dep'), debit: d }, { acct: this.acct('accdep'), credit: d }], { src: 'depreciation', srcId: a.id });
      a.accum = r2(a.accum + d); a.lastDep = ym; n++; tot = r2(tot + d);
    }
    this.db.touch('assets'); if (!n) throw new Error('Nothing to depreciate for ' + ym); this.audit('depreciation', 'assets', ym + ' ' + tot); return { n, tot };
  }
  // ---------- reporting ----------
  balances({ company = null, from = null, to = null, cons = false } = {}) {
    // returns {acct:{debit,credit,net}} in company currency (single) or group currency (cons/all)
    const out = {}; const conv = company == null;
    for (const je of this.db.col('journals')) {
      if (company != null && je.company !== company) continue; if (from && je.date < from) continue; if (to && je.date > to) continue;
      const k = conv ? this.rate(this.company(je.company).currency) : 1;
      for (const l of je.lines) { const o = out[l.acct] || (out[l.acct] = { debit: 0, credit: 0 }); o.debit += l.debit * k; o.credit += l.credit * k; }
    }
    for (const a of Object.values(out)) { a.debit = r2(a.debit); a.credit = r2(a.credit); a.net = r2(a.debit - a.credit); }
    if (conv && cons) { let res = 0; for (const code of IC_ACCTS) if (out[code]) { res += out[code].net; delete out[code]; } out.__icResidual = r2(res); } // intercompany eliminated; residual = FX/rounding
    return out;
  }
  trialBalance(opts) {
    const b = this.balances(opts); const rows = this.db.col('accounts').filter(a => b[a.code]).map(a => ({ ...a, ...b[a.code] })).sort((x, y) => x.code.localeCompare(y.code));
    return rows;
  }
  statements(opts) {
    const from = opts.from, to = opts.to; const pl = this.balances({ ...opts, from, to }); const bs = this.balances({ ...opts, from: null, to });
    const accts = this.db.col('accounts'); const grp = t => accts.filter(a => a.type === t).map(a => ({ ...a, amt: (pl[a.code] ? (t === 'revenue' ? -pl[a.code].net : pl[a.code].net) : 0) })).filter(x => x.amt);
    const revenue = grp('revenue'), expense = grp('expense'); const rev = r2(revenue.reduce((a, x) => a + x.amt, 0)), exp = r2(expense.reduce((a, x) => a + x.amt, 0));
    const bsg = t => accts.filter(a => a.type === t).map(a => ({ ...a, amt: bs[a.code] ? (t === 'asset' ? bs[a.code].net : -bs[a.code].net) : 0 })).filter(x => x.amt);
    const assets = bsg('asset'), liab = bsg('liability'), eq = bsg('equity');
    if (opts.cons && bs.__icResidual) eq.push({ code: '—', name: 'Intercompany elimination residual (rounding)', amt: -bs.__icResidual });
    // elimination residual on P&L accounts (IC revenue/purchases) flows into earnings below
    // current earnings = all P&L accounts to date
    let earn = 0; for (const a of accts) if (a.type === 'revenue' || a.type === 'expense') earn += bs[a.code] ? -bs[a.code].net : 0; earn = r2(earn);
    return { revenue, expense, rev, exp, profit: r2(rev - exp), assets, liab, eq, earn, tA: r2(assets.reduce((a, x) => a + x.amt, 0)), tL: r2(liab.reduce((a, x) => a + x.amt, 0)), tE: r2(eq.reduce((a, x) => a + x.amt, 0)) };
  }
  byLine({ company = null, from = null, to = null } = {}) { // revenue, cogs by product line (group currency if all)
    const out = {}; const conv = company == null;
    for (const je of this.db.col('journals')) {
      if (company != null && je.company !== company) continue; if (from && je.date < from) continue; if (to && je.date > to) continue; const k = conv ? this.rate(this.company(je.company).currency) : 1;
      for (const l of je.lines) { if (!l.pl) continue; const a = this.db.col('accounts').find(x => x.code === l.acct); if (!a) continue; const o = out[l.pl] || (out[l.pl] = { rev: 0, cogs: 0, adj: 0 }); if (a.type === 'revenue') o.rev += (l.credit - l.debit) * k; else if (a.sub === 'cogs') o.cogs += (l.debit - l.credit) * k; else if (a.sub === 'invadj') o.adj += (l.debit - l.credit) * k; }
    }
    return out;
  }
  aging(kind, company = null, asOf = today()) {
    const rows = []; const col = kind === 'ar' ? 'salesOrders' : 'purchaseOrders';
    for (const d of this.db.col(col)) {
      const open = kind === 'ar' ? d.status === 'invoiced' : d.status === 'billed'; if (!open) continue; if (company != null && d.company !== company) continue;
      const bal = r2(d.total - d.paid); if (bal <= 0.004) continue; const due = d.dueDate; const days = Math.floor((new Date(asOf) - new Date(due)) / 864e5);
      const cur = this.company(d.company).currency; const k = company == null ? this.rate(cur) : 1;
      rows.push({ doc: d, partner: this.db.get('partners', kind === 'ar' ? d.customer : d.vendor), bal: r2(bal * k), days, bucket: days <= 0 ? 'Current' : days <= 30 ? '1-30' : days <= 60 ? '31-60' : days <= 90 ? '61-90' : '90+' });
    }
    return rows;
  }
  inventoryRows(company = null) {
    const rows = []; const comps = company != null ? [this.company(company)] : this.db.col('companies');
    for (const c of comps) for (const it of this.db.col('items')) { if (it.type === 'service') continue; const q = this.onHandCo(c.id, it.id); if (!q && !this.stockValue(c.id, it.id)) continue; rows.push({ company: c, item: it, qty: r2(q), avg: this.avgCost(c.id, it.id), value: this.stockValue(c.id, it.id) }); }
    return rows;
  }
}
