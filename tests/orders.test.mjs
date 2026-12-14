import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFs, FV } from './fakefs.mjs';
import { createOrder, cancelOrder, markPaid, releaseExpired, RESERVE_MS } from '../netlify/functions/_orders.mjs';
import { priceFor, isSoldOut } from '../shared/store.js';
import { can, POSITIONS, sanitizePermissions } from '../shared/permissions.js';

const buyer = { name: 'Budi', email: 'budi@mail.com', wa: '0812345678' };
const prod = (o = {}) => ({ name: 'Premium Account', type: 'regular', price: 4000, discount: 0, stock: 5, active: true, variants: [], icon: 'Package', categoryName: 'Akun', ...o });
const setup = (p = prod(), extra = () => {}) => { const fs = makeFs(); fs.seed('products', 'p1', p); extra(fs); return fs; };
const seller = { uid: 'S1', role: 'seller', profile: { sellerCode: 'SLR-ABC123' } };
const order = (fs, o = {}) => createOrder(fs, FV, { productId: 'p1', buyer, ...o });

// ---------- harga ----------
test('pelanggan biasa memakai harga pelanggan', async () => {
  const fs = setup(prod(), (f) => f.seed('sellerPrices', 'p1', { price: 3000, discount: 0 }));
  const r = await order(fs);
  assert.equal(fs.peek('orders', r.orderId).total, 4000);
  assert.equal(fs.peek('orders', r.orderId).buyerRole, 'customer');
});
test('seller terverifikasi memakai harga seller & tersimpan sebagai snapshot', async () => {
  const fs = setup(prod(), (f) => f.seed('sellerPrices', 'p1', { price: 3000, discount: 0 }));
  const r = await order(fs, { me: seller, qty: 2 });
  const o = fs.peek('orders', r.orderId);
  assert.equal(o.total, 6000); assert.equal(o.product.unitPrice, 3000);
  assert.equal(o.buyerRole, 'seller'); assert.equal(o.buyerUid, 'S1'); assert.equal(o.buyerCode, 'SLR-ABC123');
  // ubah harga setelah transaksi: snapshot tidak berubah
  fs.seed('sellerPrices', 'p1', { price: 9999 });
  assert.equal(fs.peek('orders', r.orderId).total, 6000);
});
test('harga seller kosong -> seller membayar harga pelanggan', async () => {
  const fs = setup();
  const r = await order(fs, { me: seller });
  assert.equal(fs.peek('orders', r.orderId).total, 4000); assert.equal(r.tier, 'customer');
});
test('diskon pelanggan & diskon seller terpisah', async () => {
  const fs = setup(prod({ discount: 10 }), (f) => f.seed('sellerPrices', 'p1', { price: 3000, discount: 50 }));
  assert.equal(fs.peek('orders', (await order(fs)).orderId).total, 3600);
  assert.equal(fs.peek('orders', (await order(fs, { me: seller })).orderId).total, 1500);
});
test('varian: harga seller per varian', async () => {
  const fs = setup(prod({ variants: [{ label: '30 hari', price: 45000 }, { label: '90 hari', price: 100000 }] }), (f) => f.seed('sellerPrices', 'p1', { variantPrices: [30000, 80000] }));
  assert.equal(fs.peek('orders', (await order(fs, { variantIndex: 1 })).orderId).total, 100000);
  assert.equal(fs.peek('orders', (await order(fs, { variantIndex: 1, me: seller })).orderId).total, 80000);
  await assert.rejects(order(fs, { variantIndex: 7 }), /Varian/);
  await assert.rejects(order(fs, { variantIndex: -1 }), /Varian/);
});
test('manipulasi dari browser: nominal/tier palsu diabaikan (tidak ada parameter harga)', async () => {
  const fs = setup(prod(), (f) => f.seed('sellerPrices', 'p1', { price: 3000 }));
  const r = await createOrder(fs, FV, { productId: 'p1', buyer, price: 1, total: 1, role: 'seller', tier: 'seller', me: null });
  assert.equal(fs.peek('orders', r.orderId).total, 4000);
});
test('modal (unitCost) tersalin ke pesanan untuk laporan keuntungan', async () => {
  const fs = setup(prod(), (f) => f.seed('productCosts', 'p1', { cost: 2500 }));
  assert.equal(fs.peek('orders', (await order(fs)).orderId).product.unitCost, 2500);
});

// ---------- stok ----------
test('stok ditahan saat pesanan dibuat; 0 = habis & ditolak', async () => {
  const fs = setup(prod({ stock: 2 }));
  await order(fs, { qty: 2 });
  assert.equal(fs.peek('products', 'p1').stock, 0); assert.ok(isSoldOut(fs.peek('products', 'p1')));
  await assert.rejects(order(fs), /habis/);
});
test('stok tidak cukup ditolak dengan pesan jelas', async () => {
  const fs = setup(prod({ stock: 1 }));
  await assert.rejects(order(fs, { qty: 3 }), /tidak mencukupi/);
  assert.equal(fs.peek('products', 'p1').stock, 1);
});
test('REBUTAN STOK TERAKHIR: 10 pembeli bersamaan, hanya 1 berhasil, stok tidak negatif', async () => {
  const fs = setup(prod({ stock: 1 }));
  const res = await Promise.allSettled(Array.from({ length: 10 }, () => order(fs)));
  assert.equal(res.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(fs.peek('products', 'p1').stock, 0);
});
test('REBUTAN: stok 3, 8 pembeli bersamaan -> tepat 3 pesanan', async () => {
  const fs = setup(prod({ stock: 3 }));
  const res = await Promise.allSettled(Array.from({ length: 8 }, () => order(fs)));
  assert.equal(res.filter((r) => r.status === 'fulfilled').length, 3);
  assert.equal(fs.peek('products', 'p1').stock, 0);
});
test('stok null = tanpa batas, tidak berubah', async () => {
  const fs = setup(prod({ stock: null }));
  await order(fs); await order(fs, { qty: 20 });
  assert.equal(fs.peek('products', 'p1').stock, null);
});
test('produk nonaktif / tidak ada ditolak', async () => {
  await assert.rejects(order(setup(prod({ active: false }))), /tidak tersedia/);
  await assert.rejects(order(setup(), { productId: 'zzz' }), /tidak tersedia/);
});
test('stok ditambah kembali -> otomatis tersedia lagi', async () => {
  const fs = setup(prod({ stock: 1 }));
  await order(fs); await assert.rejects(order(fs), /habis/);
  fs.seed('products', 'p1', { ...fs.peek('products', 'p1'), stock: 4 });
  await order(fs); assert.equal(fs.peek('products', 'p1').stock, 3);
});
test('batal mengembalikan stok sekali saja (idempoten)', async () => {
  const fs = setup(prod({ stock: 2 }));
  const r = await order(fs, { qty: 2 });
  await cancelOrder(fs, r.orderId); await cancelOrder(fs, r.orderId);
  assert.equal(fs.peek('products', 'p1').stock, 2);
  assert.equal(fs.peek('orders', r.orderId).status, 'batal');
});
test('penyapu kedaluwarsa mengembalikan stok; pesanan yang belum kedaluwarsa tidak disentuh', async () => {
  const fs = setup(prod({ stock: 3 }));
  const a = await order(fs, { now: 1000 }); const b = await order(fs, { now: 1000 + RESERVE_MS });
  assert.equal(fs.peek('products', 'p1').stock, 1);
  const n = await releaseExpired(fs, { now: 1000 + RESERVE_MS + 1 });
  assert.equal(n, 1);
  assert.equal(fs.peek('orders', a.orderId).status, 'batal'); assert.equal(fs.peek('orders', a.orderId).cancelReason, 'kedaluwarsa');
  assert.equal(fs.peek('orders', b.orderId).status, 'menunggu_bayar');
  assert.equal(fs.peek('products', 'p1').stock, 2);
});

// ---------- pembayaran ----------
test('bayar: tidak mengurangi stok lagi (sudah ditahan), idempoten, nominal salah ditolak', async () => {
  const fs = setup(prod({ stock: 3 }));
  const r = await order(fs);
  assert.ok((await markPaid(fs, r.orderId, { amount: 1 })).mismatch);
  assert.ok((await markPaid(fs, r.orderId, { amount: 4000, reference: 'R1' })).paid);
  assert.ok((await markPaid(fs, r.orderId, { amount: 4000, reference: 'R1' })).already);
  assert.equal(fs.peek('products', 'p1').stock, 2); assert.equal(fs.peek('orders', r.orderId).status, 'dibayar');
});
test('produk file -> status siap_diunduh', async () => {
  const fs = setup(prod({ type: 'file', stock: null }));
  const r = await order(fs); await markPaid(fs, r.orderId, { amount: 4000 });
  assert.equal(fs.peek('orders', r.orderId).status, 'siap_diunduh');
});
test('bayar telat setelah kedaluwarsa: stok masih ada -> dihidupkan & stok ditahan lagi', async () => {
  const fs = setup(prod({ stock: 1 }));
  const r = await order(fs, { now: 1000 }); await releaseExpired(fs, { now: 1000 + RESERVE_MS + 1 });
  assert.equal(fs.peek('products', 'p1').stock, 1);
  const i = await markPaid(fs, r.orderId, { amount: 4000 });
  assert.ok(i.paid && i.revived && !i.stockIssue);
  assert.equal(fs.peek('products', 'p1').stock, 0); assert.equal(fs.peek('orders', r.orderId).status, 'dibayar');
});
test('bayar telat tetapi stok sudah diambil orang lain -> dicatat lunas + stockIssue (untuk refund)', async () => {
  const fs = setup(prod({ stock: 1 }));
  const r = await order(fs, { now: 1000 }); await releaseExpired(fs, { now: 1000 + RESERVE_MS + 1 });
  await order(fs); // pembeli lain mengambil stok yang dilepas
  const i = await markPaid(fs, r.orderId, { amount: 4000 });
  assert.ok(i.paid && i.stockIssue); assert.equal(fs.peek('products', 'p1').stock, 0);
});
test('pesanan lama (tanpa stockReserved) tetap mengurangi stok saat bayar', async () => {
  const fs = setup(prod({ stock: 5 }));
  fs.seed('orders', 'old', { status: 'menunggu_bayar', type: 'regular', total: 4000, qty: 2, product: { id: 'p1' } });
  await markPaid(fs, 'old', { amount: 4000 });
  assert.equal(fs.peek('products', 'p1').stock, 3);
});

// ---------- shared ----------
test('priceFor: dasar', () => {
  assert.deepEqual(priceFor({ price: 4000, discount: 25 }), { base: 4000, discount: 25, final: 3000, tier: 'customer' });
  assert.equal(priceFor({ price: 4000 }, 0, { price: 3000 }).final, 3000);
  assert.equal(priceFor({ price: 4000 }, 0, { price: '' }).tier, 'customer');
  assert.equal(priceFor({ price: 4000, discount: 500 }).final, 0); // diskon dibatasi 100%
});
test('permission: founder semua; staff lama = default lama; staff baru sesuai izin; nonaktif = tidak ada', () => {
  assert.ok(can({ role: 'devweb' }, 'finance.profit'));
  assert.ok(can({ role: 'staff' }, 'products.stock')); assert.ok(!can({ role: 'staff' }, 'products.price'));
  const cs = { role: 'staff', permissions: sanitizePermissions(Object.fromEntries(POSITIONS['Customer Service'].map((k) => [k, true]))) };
  assert.ok(can(cs, 'orders.view')); assert.ok(!can(cs, 'products.price')); assert.ok(!can(cs, 'finance.view'));
  const fin = { role: 'staff', permissions: sanitizePermissions(Object.fromEntries(POSITIONS['Staff Keuangan'].map((k) => [k, true]))) };
  assert.ok(can(fin, 'finance.view')); assert.ok(!can(fin, 'products.edit'));
  assert.ok(!can({ role: 'devweb', active: false }, 'orders.view'));
  assert.ok(!can({ role: 'seller' }, 'orders.view')); assert.ok(!can({ role: 'reseller' }, 'orders.view'));
  assert.deepEqual(Object.keys(sanitizePermissions({ hack: true, 'orders.view': true })).includes('hack'), false);
});

test('konfirmasi manual admin atas pesanan kedaluwarsa menghidupkannya & menahan stok lagi', async () => {
  const fs = setup(prod({ stock: 1 }));
  const r = await order(fs, { now: 1000 }); await releaseExpired(fs, { now: 1000 + RESERVE_MS + 1 });
  const i = await markPaid(fs, r.orderId, { manual: true, paidBy: 'ADM' });
  assert.ok(i.paid && i.revived); assert.equal(fs.peek('products', 'p1').stock, 0); assert.equal(fs.peek('orders', r.orderId).paidVia, 'manual');
});
test('mode manual: reservasi stok lebih lama (reserveMs)', async () => {
  const fs = setup(prod({ stock: 2 }));
  const r = await order(fs, { now: 1000, reserveMs: 12 * 3600e3 });
  assert.equal(fs.peek('orders', r.orderId).reservedUntilMs, 1000 + 12 * 3600e3);
  assert.equal(await releaseExpired(fs, { now: 1000 + RESERVE_MS + 5 }), 0);
});
