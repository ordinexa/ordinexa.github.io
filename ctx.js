// Shared application context for Ordinexa ERP.
import { DB, h, r2, fmtM, toast, confirmBox, openForm, dataTable, badge } from './core.js';
import { Ops } from './logic.js';
import { buildSeed } from './seed.js';

export const db = new DB('ordinexa-erp', () => buildSeed(), 1);
export const ops = new Ops(db);
export const ROLES = { Administrator: '*', Finance: ['fin', 'reports'], Sales: ['sales'], Procurement: ['purchasing'], Warehouse: ['inventory', 'mfg'], 'HR & Payroll': ['hr'], 'Viewer (read only)': [] };
export const S = { role: localStorage.getItem('ord-role') || 'Administrator', cf: localStorage.getItem('ord-co') ? +localStorage.getItem('ord-co') : null };
if (!ROLES[S.role]) S.role = 'Administrator';
Object.defineProperty(ops, 'user', { get: () => S.role, set: () => { } });
export const can = m => ROLES[S.role] === '*' || (ROLES[S.role] || []).includes(m);
export const routes = {};
export const comps = () => db.col('companies');
export const C = id => db.get('companies', id) || {};
export const P = id => db.get('partners', id) || {};
export const IT = id => db.get('items', id) || {};
export const WH = id => db.get('warehouses', id) || {};
export const PL = id => db.get('productLines', id) || {};
export const curOf = id => C(id).currency || '';
export const M = (v, co) => fmtM(v, co == null ? '' : curOf(co));
export const GM = v => fmtM(v, db.col('settings')[0].groupCurrency, 0);
export const inCo = r => S.cf == null || r.company === S.cf;
export const coOpts = () => comps().map(c => ({ v: c.id, l: c.code + ' · ' + c.name }));
export const err = e => toast(e.message || String(e), 'err');
export const guard = fn => async (...a) => { try { const r = await fn(...a); db.emit(); return r; } catch (e) { err(e); return false; } };
export const wrapBtn = (mod, label, fn, cls = '') => can(mod) ? h('button', { class: 'btn ' + cls, onclick: fn }, label) : null;
export const cfLabel = () => S.cf == null ? 'All companies (consolidated, ' + db.col('settings')[0].groupCurrency + ')' : C(S.cf).name;
export const money = v => S.cf == null ? GM(v) : M(v, S.cf);
export const sampleBanner = () => h('div', { class: 'sample-banner' }, '⚠ All companies, people, products and figures shown are fictional SAMPLE DATA generated for demonstration. Data stays in this browser only.');
export const basePrice = (co, item, kind) => { const it = IT(item); const base = kind === 'cost' ? (it.cost || it.price * 0.6) : it.price; return r2(base * ops.rate('EUR') / ops.rate(curOf(co))); };
export function usage(col, id) {
  const chk = (c, f, label) => db.col(c).some(r => typeof f === 'function' ? f(r) : r[f] == id) ? label : null;
  if (col === 'partners') return chk('salesOrders', 'customer', 'used on sales orders') || chk('purchaseOrders', 'vendor', 'used on purchase orders');
  if (col === 'items') return chk('stockMoves', 'item', 'has stock movements') || chk('salesOrders', r => r.lines.some(l => l.item == id), 'used on sales orders') || chk('purchaseOrders', r => r.lines.some(l => l.item == id), 'used on purchase orders') || chk('boms', r => r.item == id || r.lines.some(l => l.item == id), 'used in a BOM');
  if (col === 'warehouses') return chk('stockMoves', 'wh', 'has stock movements');
  if (col === 'employees') return chk('payrollRuns', r => r.lines.some(l => l.emp == id), 'included in payroll');
  if (col === 'productLines') return chk('items', 'line', 'has items');
  if (col === 'companies') return chk('journals', 'company', 'has journal entries') || chk('employees', 'company', 'has employees');
  if (col === 'departments') return chk('employees', 'dept', 'has employees');
  if (col === 'boms') return chk('prodOrders', 'bom', 'used in production orders');
  return null;
}
// generic master-data CRUD page
export function master({ title, sub, col, fields, cols, mod, filters, csv, defaults = {}, rowFilter, validate, extra, noNew }) {
  return () => {
    const wrap = h('div');
    const tbl = dataTable({ cols, rows: () => db.col(col).filter(r => (rowFilter ? rowFilter(r) : true) && (r.company == null || col === 'companies' || inCo(r))), csv: csv || col, filters, onRow: r => edit(r), pageSize: 20 });
    const edit = r => {
      if (!can(mod)) { toast('Your role is read-only for this area', 'err'); return; }
      let dlg;
      dlg = openForm((r ? 'Edit ' : 'New ') + title.toLowerCase(), typeof fields === 'function' ? fields(r) : fields, r ? { ...r } : { ...defaults, ...(S.cf != null ? { company: S.cf } : {}) }, guard(async v => { if (validate) validate(v, r); if (r) db.update(col, r.id, v); else db.insert(col, v); ops.audit(r ? 'update' : 'create', title, v.name || v.code || v.sku || ''); toast('Saved'); }), {
        wide: false, extra: r ? h('button', { type: 'button', class: 'btn danger', onclick: guard(async () => { if (await confirmBox('Delete this record? This cannot be undone.', 'Delete')) { const used = usage(col, r.id); if (used) throw new Error('Cannot delete: ' + used); db.remove(col, r.id); ops.audit('delete', title, r.name || r.code || ''); dlg.m.close(); toast('Deleted'); } }) }, 'Delete') : null,
      });
    };
    wrap.append(h('div', { class: 'page-h' }, h('div', null, h('h2', null, title), sub ? h('p', { class: 'muted' }, sub) : ''), h('div', { class: 'acts' }, extra ? extra() : '', noNew ? '' : wrapBtn(mod, '+ New', () => edit(null), 'primary'))), sampleBanner(), tbl);
    db.on(() => { if (tbl.isConnected) tbl.redraw(); });
    return wrap;
  };
}
