# Ordinexa ERP

A complete, self-contained ERP for a group of companies with multiple product
lines, running entirely in the browser. Live app: **https://ordinexa.github.io/**

No server, no account, no install: open the link and the system seeds itself
with clearly-labelled fictional sample data (4 companies, 5 product lines,
270 days of trading history) and is ready to use.

## What it does

**Group structure** — four legal entities (Alpha Foods Distribution/EUR,
Beta Packaging/MYR, Cortex Textiles/BDT, Delta Tech Industries/USD) across
five product lines, with per-company and consolidated views.

**Finance** — double-entry posting engine with balanced-journal enforcement,
period locking and document reversal; chart of accounts per company; journal
browser; payments/receipts against open documents; intercompany mirror entries
on cross-company trade; fixed assets with monthly depreciation; multi-currency
with FX table.

**Sales** — quotation-to-cash: sales order, confirm, delivery (books COGS),
invoice (with tax and intercompany mirror), receipt, customer aging.

**Purchasing** — procure-to-pay: purchase order, submit, approval with
approval limits, goods receipt (GRNI accrual), supplier bill, payment,
vendor aging.

**Inventory** — 31 items, 8 warehouses, moving-average costing, stock moves,
inter-warehouse transfers, adjustments, replenishment, negative-stock
prevention.

**Manufacturing** — bills of material, production orders (issue components,
receive finished goods at actual cost, overhead absorption), MRP run with
suggested purchase and production orders.

**HR & Payroll** — employees across all entities, leave records, payroll runs
with journal posting, payslips.

**Reporting** — group dashboard with KPIs and charts, trial balance (per
company and consolidated with intercompany elimination), balance sheet and
income statement, line-of-business reporting, receivable/payable aging,
inventory valuation, audit log, data backup/restore (JSON export).

## Honest scope notes

- Data lives in your browser (IndexedDB) on the device where you use it.
  This is a single-user system; a multi-company, multi-user deployment with
  server-side permissions would need a backend service.
- The role switcher (Group CFO / Company Manager / Operator) demonstrates
  role-based views; it is not a security boundary.
- All seed data is fictional sample data. It can be wiped and re-seeded from
  Settings.
- This is an independent product. It is not affiliated with, endorsed by, or
  derived from SAP or any other ERP vendor.

## Running locally

Any static file server works:

```
npx serve .
# or
python3 -m http.server
```

Then open http://localhost:8000/.

## Tech

Vanilla JavaScript (ES modules), hand-written CSS, IndexedDB for storage,
SVG charts. No build step, no dependencies, no tracking.

## License

Copyright (c) 2026 Ordinexa. All Rights Reserved. See LICENSE.
