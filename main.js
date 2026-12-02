import { h, createApp, toast } from './core.js';
import { db, ops, S, ROLES, routes, comps } from './ctx.js';
import './v-finance.js'; import './v-sales.js'; import './v-ops.js';

const logo = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"><path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/></svg>';
const nav = [
  { group: 'Overview', items: [{ to: '/', label: 'Dashboard', icon: '▦' }] },
  { group: 'Finance', items: [{ to: '/fin/journal', label: 'Journal Entries', icon: '≣' }, { to: '/fin/coa', label: 'Chart of Accounts', icon: '☷' }, { to: '/fin/payments', label: 'Payments Ledger', icon: '⇄' }, { to: '/fin/assets', label: 'Fixed Assets', icon: '▤' }, { to: '/reports', label: 'Financial Reports', icon: '◫' }] },
  { group: 'Sales', items: [{ to: '/sales', label: 'Sales Orders', icon: '↗' }, { to: '/sales/customers', label: 'Customers', icon: '☺' }] },
  { group: 'Procurement', items: [{ to: '/purchasing', label: 'Purchase Orders', icon: '↙' }, { to: '/purchasing/vendors', label: 'Vendors', icon: '⚑' }] },
  { group: 'Inventory', items: [{ to: '/inventory/items', label: 'Products & Items', icon: '▣' }, { to: '/inventory/stock', label: 'Stock on Hand', icon: '▥' }, { to: '/inventory/moves', label: 'Stock Movements', icon: '⇅' }, { to: '/inventory/warehouses', label: 'Warehouses', icon: '⌂' }] },
  { group: 'Manufacturing', items: [{ to: '/mfg/boms', label: 'Bills of Material', icon: '⚙' }, { to: '/mfg/orders', label: 'Production Orders', icon: '⛭' }, { to: '/mfg/mrp', label: 'Material Planning', icon: '◔' }] },
  { group: 'HR & Payroll', items: [{ to: '/hr/employees', label: 'Employees', icon: '☻' }, { to: '/hr/leave', label: 'Leave', icon: '✈' }, { to: '/hr/payroll', label: 'Payroll', icon: '＄' }] },
  { group: 'Group & Admin', items: [{ to: '/group/companies', label: 'Companies', icon: '⌘' }, { to: '/group/lines', label: 'Product Lines', icon: '❖' }, { to: '/group/settings', label: 'Settings & FX', icon: '⚒' }, { to: '/group/data', label: 'Data & Backup', icon: '⛁' }, { to: '/group/audit', label: 'Audit Log', icon: '✎' }, { to: '/about', label: 'About & Limits', icon: 'ⓘ' }] },
];
function header(app) {
  const co = h('select', { 'aria-label': 'Company view', onchange: e => { S.cf = e.target.value ? +e.target.value : null; localStorage.setItem('ord-co', e.target.value); app.render(); } }, h('option', { value: '' }, 'All companies (consolidated)'), comps().map(c => h('option', { value: c.id, selected: c.id === S.cf }, c.code + ' · ' + c.name)));
  const ro = h('select', { 'aria-label': 'Role', title: 'Demonstration role switch (not a security boundary)', onchange: e => { S.role = e.target.value; localStorage.setItem('ord-role', S.role); app.render(); toast('Role: ' + S.role); } }, Object.keys(ROLES).map(r => h('option', { value: r, selected: r === S.role }, r)));
  return h('div', { class: 'acts' }, co, ro);
}
async function boot() {
  await db.init();
  const app = createApp({ name: 'Ordinexa ERP', tagline: 'Group business suite', nav, routes, header, themeKey: 'ord-theme', logo, beforeRender: () => { db.listeners = db.listeners.filter(f => f.keep); } });
  const keep = () => { app.refreshTop(); app.render(); }; keep.keep = true; db.on(keep);
  window.__app = app; window.__dbg = { db, ops }; app.start();
}
boot().catch(e => { document.body.innerHTML = '<pre style="padding:20px">Failed to start: ' + e.message + '</pre>'; console.error(e); });
