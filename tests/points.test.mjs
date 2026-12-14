import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFs, FV } from './fakefs.mjs';
import { createOrder, cancelOrder, markPaid } from '../netlify/functions/_orders.mjs';
import { redeemReward, setRedemptionStatus } from '../netlify/functions/_points.mjs';
import { findCustomer, checkCode, newCode, hashCode, RESET_TTL, MAX_TRY } from '../netlify/functions/_reset.mjs';
import { pointsFor, normPhone, invoiceNo } from '../shared/store.js';

const buyer = { name: 'Sari', email: 'sari@mail.com', wa: '0812' };
const cust = { uid: 'C1', role: 'customer', profile: {} };
const setup = (extra = () => {}) => {
  const fs = makeFs();
  fs.seed('products', 'p1', { name: 'Premium', type: 'regular', price: 25000, discount: 0, stock: 50, active: true, variants: [] });
  fs.seed('users', 'C1', { role: 'customer', name: 'Sari', email: 'sari@mail.com', phone: '0812', phoneNorm: '62812', points: 0, totalSpent: 0, totalOrders: 0, active: true });
  extra(fs); return fs;
};
const buy = (fs, o = {}) => createOrder(fs, FV, { productId: 'p1', buyer, me: cust, ...o });
const ledger = (fs) => [...fs._store].filter(([k]) => k.startsWith('pointLedger/')).map(([, r]) => r.d);

test('helper: poin, nomor, invoice', () => {
  assert.equal(pointsFor(25000, 1000), 25); assert.equal(pointsFor(999, 1000), 0); assert.equal(pointsFor(5000, 0), 0);
  assert.equal(normPhone('0812-3456'), '628123456'); assert.equal(normPhone('+62 812 3456'), '628123456'); assert.equal(normPhone('8123456'), '628123456');
  assert.match(invoiceNo({ createdMs: Date.UTC(2026, 11, 14), code: 'NX-R1226-0042' }), /^INV-20261214-0042$/);
});
test('pesanan customer terhubung ke akun; poin BARU diberikan saat pembayaran diverifikasi', async () => {
  const fs = setup(); const r = await buy(fs);
  assert.equal(fs.peek('orders', r.orderId).buyerUid, 'C1'); assert.equal(fs.peek('orders', r.orderId).buyerRole, 'customer');
  assert.equal(fs.peek('users', 'C1').points, 0); // belum diverifikasi → belum ada poin
  const i = await markPaid(fs, r.orderId, { manual: true });
  assert.equal(i.points, 25); const u = fs.peek('users', 'C1');
  assert.equal(u.points, 25); assert.equal(u.totalSpent, 25000); assert.equal(u.totalOrders, 1);
  assert.equal(ledger(fs).length, 1); assert.equal(ledger(fs)[0].type, 'earn');
  await markPaid(fs, r.orderId, { manual: true }); // konfirmasi ganda tidak menambah poin
  assert.equal(fs.peek('users', 'C1').points, 25);
});
test('aturan poin dari Founder: rate & nonaktif', async () => {
  let fs = setup((f) => f.seed('settings', 'store', { pointsRate: 5000 }));
  await markPaid(fs, (await buy(fs)).orderId, { manual: true }); assert.equal(fs.peek('users', 'C1').points, 5);
  fs = setup((f) => f.seed('settings', 'store', { pointsEnabled: false }));
  await markPaid(fs, (await buy(fs)).orderId, { manual: true }); assert.equal(fs.peek('users', 'C1').points, 0); assert.equal(fs.peek('users', 'C1').totalOrders, 1);
});
test('tamu & seller tidak mendapat poin', async () => {
  const fs = setup(); const g = await createOrder(fs, FV, { productId: 'p1', buyer });
  await markPaid(fs, g.orderId, { manual: true }); assert.equal(fs.peek('users', 'C1').points, 0);
  fs.seed('users', 'S1', { role: 'seller', points: 0 });
  const s = await createOrder(fs, FV, { productId: 'p1', buyer, me: { uid: 'S1', role: 'seller', profile: { sellerCode: 'SLR-1' } } });
  await markPaid(fs, s.orderId, { manual: true }); assert.equal(fs.peek('users', 'S1').points, 0);
});
test('batal setelah lunas menarik poin & statistik; idempoten', async () => {
  const fs = setup(); const r = await buy(fs); await markPaid(fs, r.orderId, { manual: true });
  await cancelOrder(fs, r.orderId); await cancelOrder(fs, r.orderId);
  const u = fs.peek('users', 'C1'); assert.equal(u.points, 0); assert.equal(u.totalSpent, 0); assert.equal(u.totalOrders, 0);
  assert.deepEqual(ledger(fs).map((l) => l.type), ['earn', 'revoke']);
});
const withPoints = (n, reward = {}) => setup((f) => { f.seed('users', 'C1', { ...f.peek('users', 'C1'), points: n }); f.seed('rewards', 'r1', { name: 'Kaos Nexora', type: 'merch', pointsCost: 100, stock: 2, active: true, ...reward }); });
test('tukar poin: saldo & stok berkurang, penukaran + ledger tercatat', async () => {
  const fs = withPoints(150);
  const r = await redeemReward(fs, { uid: 'C1', rewardId: 'r1', note: 'Jl. Merdeka 1, Depok' });
  assert.equal(r.balance, 50); assert.equal(fs.peek('users', 'C1').points, 50); assert.equal(fs.peek('rewards', 'r1').stock, 1);
  assert.equal(fs.peek('redemptions', r.id).status, 'menunggu'); assert.equal(ledger(fs).at(-1).points, -100);
});
test('tukar poin ditolak: poin kurang, stok habis, tidak aktif, merch tanpa alamat', async () => {
  await assert.rejects(redeemReward(withPoints(99), { uid: 'C1', rewardId: 'r1', note: 'alamat lengkap sekali' }), /Poin tidak cukup/);
  await assert.rejects(redeemReward(withPoints(500, { stock: 0 }), { uid: 'C1', rewardId: 'r1', note: 'alamat lengkap sekali' }), /Stok hadiah habis/);
  await assert.rejects(redeemReward(withPoints(500, { active: false }), { uid: 'C1', rewardId: 'r1', note: 'alamat lengkap sekali' }), /tidak tersedia/);
  await assert.rejects(redeemReward(withPoints(500), { uid: 'C1', rewardId: 'r1', note: 'x' }), /alamat/i);
});
test('REBUTAN: poin cukup untuk 1 hadiah, 6 permintaan bersamaan → hanya 1 berhasil, saldo tidak negatif', async () => {
  const fs = withPoints(100, { stock: null });
  const res = await Promise.allSettled(Array.from({ length: 6 }, () => redeemReward(fs, { uid: 'C1', rewardId: 'r1', note: 'alamat lengkap sekali' })));
  assert.equal(res.filter((x) => x.status === 'fulfilled').length, 1); assert.equal(fs.peek('users', 'C1').points, 0);
});
test('membatalkan penukaran mengembalikan poin & stok; status akhir tidak bisa diubah', async () => {
  const fs = withPoints(100); const r = await redeemReward(fs, { uid: 'C1', rewardId: 'r1', note: 'alamat lengkap sekali' });
  await setRedemptionStatus(fs, r.id, 'diproses');
  await setRedemptionStatus(fs, r.id, 'batal');
  assert.equal(fs.peek('users', 'C1').points, 100); assert.equal(fs.peek('rewards', 'r1').stock, 2);
  await assert.rejects(setRedemptionStatus(fs, r.id, 'selesai'), /tidak bisa diubah/); await assert.rejects(setRedemptionStatus(fs, r.id, 'batal'), /tidak bisa diubah/);
  assert.equal(fs.peek('users', 'C1').points, 100);
});
// ---------- reset sandi via kode WhatsApp ----------
test('cari customer via email atau nomor (format berbeda); tidak ketemu/ambigu → null', async () => {
  const fs = setup(); fs.seed('users', 'C2', { role: 'customer', email: 'dua@mail.com', phoneNorm: '62999' }); fs.seed('users', 'C3', { role: 'customer', email: 'tiga@mail.com', phoneNorm: '62999' });
  assert.equal((await findCustomer(fs, 'SARI@mail.com')).uid, 'C1'); assert.equal((await findCustomer(fs, '0812')).uid, 'C1');
  assert.equal(await findCustomer(fs, '0999'), null); assert.equal(await findCustomer(fs, 'x@y.z'), null); assert.equal(await findCustomer(fs, ''), null);
});
test('kode reset: benar sekali pakai; salah dihitung; batas percobaan; kedaluwarsa', async () => {
  const fs = setup(); const now = 1000; const { salt, code, hash } = newCode();
  const put = (o = {}) => fs.seed('resetRequests', 'C1', { salt, hash, exp: now + RESET_TTL, attempts: 0, createdMs: now, ...o });
  put(); assert.equal(await checkCode(fs, 'C1', '000000', now), false); assert.equal(fs.peek('resetRequests', 'C1').attempts, 1);
  assert.equal(await checkCode(fs, 'C1', code, now), true); assert.equal(await checkCode(fs, 'C1', code, now), false); // sekali pakai
  put({ attempts: MAX_TRY }); assert.equal(await checkCode(fs, 'C1', code, now), false); // terkunci walau kode benar
  put(); assert.equal(await checkCode(fs, 'C1', code, now + RESET_TTL + 1), false); // kedaluwarsa
  assert.notEqual(hashCode('a', '123456'), hashCode('b', '123456'));
});
