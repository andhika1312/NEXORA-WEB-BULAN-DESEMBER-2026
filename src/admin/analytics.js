// Perhitungan dashboard dari data pesanan nyata (tanpa data dummy). Murni & bisa diuji.
const PAID = ['dibayar', 'siap_diunduh', 'selesai'];
export const isPaid = (o) => PAID.includes(o.status);
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
function weekStart(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const day = (x.getDay() + 6) % 7; x.setDate(x.getDate() - day); return x; }
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function bucket(ms, gran) {
  const d = new Date(ms);
  if (gran === 'month') return { key: monthKey(d), label: `${MON[d.getMonth()]} ${String(d.getFullYear()).slice(2)}` };
  if (gran === 'week') { const w = weekStart(d); return { key: dayKey(w), label: `${w.getDate()} ${MON[w.getMonth()]}` }; }
  return { key: dayKey(d), label: `${d.getDate()} ${MON[d.getMonth()]}` };
}

/** Deret waktu berkelanjutan (hari tanpa transaksi tetap 0) + kumulatif pendapatan. */
export function series(rows, from, to, gran = 'day') {
  const map = new Map();
  const step = (d) => { const x = new Date(d); if (gran === 'month') x.setMonth(x.getMonth() + 1, 1); else x.setDate(x.getDate() + (gran === 'week' ? 7 : 1)); return x; };
  let cur = new Date(from); cur.setHours(0, 0, 0, 0);
  if (gran === 'week') cur = weekStart(cur); if (gran === 'month') cur.setDate(1);
  for (let i = 0; cur.getTime() <= to && i < 800; i++, cur = step(cur)) { const b = bucket(cur.getTime(), gran); map.set(b.key, { key: b.key, label: b.label, total: 0, customer: 0, seller: 0, orders: 0 }); }
  for (const o of rows) {
    if (!isPaid(o) || o.createdMs < from || o.createdMs > to) continue;
    const b = map.get(bucket(o.createdMs, gran).key); if (!b) continue;
    b.total += o.total; b.orders += 1; if (o.buyerRole === 'seller') b.seller += o.total; else b.customer += o.total;
  }
  let cum = 0;
  return [...map.values()].map((b) => ({ ...b, cum: (cum += b.total) }));
}

export function summarize(rows, products = []) {
  const paid = rows.filter(isPaid);
  const sum = (a, f) => a.reduce((n, o) => n + f(o), 0);
  const sellerPaid = paid.filter((o) => o.buyerRole === 'seller');
  const custPaid = paid.filter((o) => o.buyerRole !== 'seller');
  const withCost = paid.filter((o) => o.product?.unitCost != null);
  const customers = new Set(rows.filter((o) => o.buyerRole !== 'seller').map((o) => (o.buyer?.email || o.buyer?.wa || '').toLowerCase()).filter(Boolean)).size;
  const qty = new Map();
  paid.forEach((o) => qty.set(o.product.id, (qty.get(o.product.id) || 0) + o.qty));
  const ranked = products.map((p) => ({ id: p.id, name: p.name, sold: qty.get(p.id) || 0 })).sort((a, b) => b.sold - a.sold);
  const numericStock = products.filter((p) => p.stock != null);
  return {
    revenue: sum(paid, (o) => o.total), revenueCustomer: sum(custPaid, (o) => o.total), revenueSeller: sum(sellerPaid, (o) => o.total),
    ordersTotal: rows.length, ordersCustomer: rows.filter((o) => o.buyerRole !== 'seller').length, ordersSeller: rows.filter((o) => o.buyerRole === 'seller').length,
    success: paid.length, pending: rows.filter((o) => o.status === 'menunggu_bayar').length, failed: rows.filter((o) => o.status === 'batal').length,
    profit: sum(withCost, (o) => o.total - o.product.unitCost * o.qty), profitOrders: withCost.length, noCostOrders: paid.length - withCost.length,
    customers, products: products.length, stockTotal: sum(numericStock, (p) => Math.max(0, Number(p.stock))), unlimitedStock: products.length - numericStock.length,
    soldOut: products.filter((p) => p.stock != null && Number(p.stock) <= 0).length,
    top: ranked.filter((r) => r.sold > 0).slice(0, 5), least: [...ranked].reverse().slice(0, 5),
  };
}

/** Pertumbuhan pendapatan dibanding periode sebelumnya yang sama panjang. null bila periode lalu 0. */
export function growth(rows, from, to) {
  const span = to - from; const prevFrom = from - span - 1; const prevTo = from - 1;
  const cur = rows.filter((o) => isPaid(o) && o.createdMs >= from && o.createdMs <= to).reduce((n, o) => n + o.total, 0);
  const prev = rows.filter((o) => isPaid(o) && o.createdMs >= prevFrom && o.createdMs <= prevTo).reduce((n, o) => n + o.total, 0);
  return { cur, prev, pct: prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null };
}
