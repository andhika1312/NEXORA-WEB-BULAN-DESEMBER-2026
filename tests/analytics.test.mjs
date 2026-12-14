import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize, series, growth, bucket } from '../src/admin/analytics.js';

const D = (s) => new Date(s + 'T12:00:00').getTime();
const o = (date, total, extra = {}) => ({ createdMs: D(date), total, qty: 1, status: 'dibayar', buyerRole: 'customer', buyer: { email: 'a@x.id' }, product: { id: 'p1', unitCost: null }, ...extra });
const rows = [
  o('2026-12-01', 4000), o('2026-12-01', 3000, { buyerRole: 'seller', buyer: { email: 's@x.id' }, qty: 2, product: { id: 'p1', unitCost: 1000 } }),
  o('2026-12-03', 5000, { buyer: { email: 'b@x.id' }, product: { id: 'p2', unitCost: 2000 } }), o('2026-12-04', 9999, { status: 'menunggu_bayar' }), o('2026-12-05', 8888, { status: 'batal' }),
];
const prods = [{ id: 'p1', name: 'A', stock: 2 }, { id: 'p2', name: 'B', stock: 0 }, { id: 'p3', name: 'C', stock: null }];

test('ringkasan: angka berasal dari pesanan nyata', () => {
  const s = summarize(rows, prods);
  assert.equal(s.revenue, 12000); assert.equal(s.revenueSeller, 3000); assert.equal(s.revenueCustomer, 9000);
  assert.equal(s.success, 3); assert.equal(s.pending, 1); assert.equal(s.failed, 1); assert.equal(s.ordersTotal, 5);
  assert.equal(s.customers, 2); // a@x.id & b@x.id (seller tidak dihitung pelanggan)
  assert.equal(s.stockTotal, 2); assert.equal(s.unlimitedStock, 1); assert.equal(s.soldOut, 1);
  assert.equal(s.profit, (3000 - 1000 * 2) + (5000 - 2000)); assert.equal(s.profitOrders, 2); assert.equal(s.noCostOrders, 1);
  assert.equal(s.top[0].id, 'p1'); assert.equal(s.least[0].id, 'p3'); // p3 belum pernah terjual
});
test('deret harian berkelanjutan + kumulatif', () => {
  const r = series(rows, D('2026-12-01'), D('2026-12-05'), 'day');
  assert.equal(r.length, 5); assert.equal(r[0].total, 7000); assert.equal(r[1].total, 0); assert.equal(r[2].total, 5000);
  assert.equal(r[4].cum, 12000); assert.equal(r[0].seller, 3000); assert.equal(r[0].customer, 4000);
});
test('mingguan & bulanan', () => {
  const w = series(rows, D('2026-11-30'), D('2026-12-06'), 'week'); assert.equal(w.length, 1); assert.equal(w[0].total, 12000);
  const m = series(rows, D('2026-11-01'), D('2026-12-31'), 'month'); assert.equal(m.length, 2); assert.equal(m[1].total, 12000);
  assert.equal(bucket(D('2026-12-13'), 'week').key, '2026-12-07'); // Senin
});
test('pertumbuhan vs periode sebelumnya', () => {
  const g = growth([...rows, o('2026-11-28', 6000)], D('2026-12-01'), D('2026-12-05'));
  assert.equal(g.cur, 12000); assert.equal(g.prev, 6000); assert.equal(g.pct, 100);
  assert.equal(growth(rows, D('2026-12-01'), D('2026-12-05')).pct, null);
});
