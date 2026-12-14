// Logika pesanan & stok. Menerima objek Firestore (fs) sebagai parameter agar bisa diuji tanpa Firebase asli.
import { priceFor, pointsFor, DEFAULT_POINT_RATE } from '../../shared/store.js';
import { randomBytes } from 'node:crypto';
import { UserError } from './_lib.mjs';

export const RESERVE_MS = 30 * 60e3;      // stok ditahan sejak pesanan dibuat
export const MANUAL_RESERVE_MS = 12 * 3600e3; // konfirmasi manual: stok ditahan 12 jam sejak pesanan dibuat
export const PAID = ['dibayar', 'siap_diunduh', 'selesai'];
const clean = (s) => String(s || '').trim().slice(0, 300);

/**
 * Membuat pesanan + MENAHAN stok dalam satu transaksi Firestore.
 * Dua pembeli yang berebut stok terakhir: transaksi kedua membaca stok 0 dan ditolak.
 * Harga ditentukan di sini dari data server + identitas terverifikasi (me); nominal dari browser tidak dipakai.
 */
export async function createOrder(fs, FV, { productId, variantIndex = 0, qty = 1, buyer = {}, me = null, now = Date.now(), reserveMs = RESERVE_MS }) {
  const b = { name: clean(buyer.name), wa: clean(buyer.wa), email: clean(buyer.email), discord: clean(buyer.discord), note: clean(buyer.note) };
  if (!productId) throw new UserError('Produk tidak ditemukan');
  if (!b.name) throw new UserError('Nama lengkap wajib diisi');
  if (!b.email || !/^\S+@\S+\.\S+$/.test(b.email)) throw new UserError('Email aktif wajib diisi dengan benar');

  const isSeller = !!me && me.role === 'seller';
  const isCustomer = !!me && me.role === 'customer';
  const pref = fs.collection('products').doc(String(productId));
  const oref = fs.collection('orders').doc();
  const cref = fs.collection('meta').doc('counter');
  const sref = fs.collection('sellerPrices').doc(String(productId));
  const kref = fs.collection('productCosts').doc(String(productId));
  const token = randomBytes(16).toString('hex');
  let result;

  await fs.runTransaction(async (t) => {
    const [ps, cs, sps, ks] = await Promise.all([t.get(pref), t.get(cref), isSeller ? t.get(sref) : Promise.resolve(null), t.get(kref)]);
    if (!ps.exists || ps.data().active === false) throw new UserError('Produk tidak tersedia');
    const p = ps.data();
    const isFile = p.type === 'file';
    if (!isFile && !b.wa) throw new UserError('Nomor WhatsApp wajib diisi');
    const q = isFile ? 1 : Math.min(20, Math.max(1, parseInt(qty, 10) || 1));

    const vcount = (p.variants || []).length;
    const vi = Number.isInteger(Number(variantIndex)) ? Number(variantIndex) : 0;
    if (vcount ? (vi < 0 || vi >= vcount) : vi !== 0) throw new UserError('Varian produk tidak valid');
    const v = vcount ? p.variants[vi] : null;

    const limited = p.stock != null;
    if (limited && Number(p.stock) <= 0) throw new UserError('Stok produk habis');
    if (limited && Number(p.stock) < q) throw new UserError(`Stok tidak mencukupi (tersisa ${p.stock})`);

    const price = priceFor(p, vi, sps && sps.exists ? sps.data() : null);
    if (!(price.base > 0)) throw new UserError('Harga produk belum diatur');
    const subtotal = price.base * q;
    const discountAmount = Math.round((subtotal * price.discount) / 100);
    const total = subtotal - discountAmount;
    const kd = ks && ks.exists ? ks.data() : null;
    const rawCost = kd ? (vcount ? kd.variantCosts?.[vi] ?? kd.cost : kd.cost) : null;
    const unitCost = rawCost === '' || rawCost == null || !Number.isFinite(Number(rawCost)) ? null : Number(rawCost);

    const n = (cs.exists ? cs.data().n : 0) + 1;
    const wib = new Date(now + 7 * 3600e3);
    const code = `NX-${isFile ? 'F' : 'R'}${String(wib.getUTCMonth() + 1).padStart(2, '0')}${String(wib.getUTCFullYear()).slice(2)}-${String(n).padStart(4, '0')}`;

    t.set(cref, { n });
    if (limited) t.update(pref, { stock: Number(p.stock) - q, updatedAt: now });
    t.set(oref, {
      code, type: isFile ? 'file' : 'regular', status: 'menunggu_bayar',
      product: { id: ps.id, name: p.name, icon: p.icon || 'Package', categoryName: p.categoryName || '', variantLabel: v ? v.label : '', unitPrice: price.base, unitCost },
      qty: q, subtotal, discountPercent: price.discount, discountAmount, total, buyer: b,
      buyerRole: price.tier === 'seller' ? 'seller' : 'customer', buyerUid: isSeller || isCustomer ? me.uid : null, buyerCode: isSeller ? me.profile?.sellerCode || null : null,
      stockReserved: limited, stockReleased: false, reservedUntilMs: now + reserveMs,
      claimedBy: null, claimedByName: null, payment: null, payAttempt: 0, createdMs: now, createdAt: FV.serverTimestamp(),
    });
    t.set(fs.collection('orderSecrets').doc(oref.id), { token });
    result = { orderId: oref.id, code, token, total, tier: price.tier };
  });
  return result;
}

/** Batalkan pesanan, kembalikan stok yang ditahan & tarik poin yang sudah diberikan (idempoten). requireExpired: untuk penyapu kedaluwarsa. */
export async function cancelOrder(fs, orderId, { reason = 'dibatalkan', now = Date.now(), requireExpired = false } = {}) {
  return fs.runTransaction(async (t) => {
    const oref = fs.collection('orders').doc(String(orderId));
    const os = await t.get(oref);
    if (!os.exists) throw new UserError('Pesanan tidak ditemukan');
    const o = os.data();
    if (o.status === 'batal') return { skipped: true };
    if (requireExpired && !(o.status === 'menunggu_bayar' && o.reservedUntilMs && o.reservedUntilMs < now)) return { skipped: true };
    const needRelease = o.stockReserved === true && o.stockReleased !== true;
    const needRevoke = o.pointsAwarded === true && o.pointsRevoked !== true && !!o.buyerUid;
    const pref = needRelease ? fs.collection('products').doc(o.product.id) : null;
    const uref = needRevoke ? fs.collection('users').doc(o.buyerUid) : null;
    const [ps, us] = await Promise.all([pref ? t.get(pref) : null, uref ? t.get(uref) : null]);
    if (needRelease && ps.exists && ps.data().stock != null) t.update(pref, { stock: Number(ps.data().stock) + o.qty, updatedAt: now });
    const patch = { status: 'batal', cancelReason: reason, stockReleased: needRelease ? true : !!o.stockReleased, canceledMs: now, updatedAt: now };
    if (needRevoke) {
      patch.pointsRevoked = true;
      if (us.exists) {
        const u = us.data(); const pts = o.pointsEarned || 0; const bal = (u.points || 0) - pts;
        t.update(uref, { points: bal, totalSpent: Math.max(0, (u.totalSpent || 0) - o.total), totalOrders: Math.max(0, (u.totalOrders || 0) - 1) });
        t.set(fs.collection('pointLedger').doc(), { uid: o.buyerUid, type: 'revoke', points: -pts, orderId: String(orderId), code: o.code, balanceAfter: bal, ms: now });
      }
    }
    t.update(oref, patch);
    return { released: needRelease, revoked: needRevoke };
  });
}

/**
 * Tandai pesanan lunas (idempoten). Dipakai tombol Konfirmasi pembayaran di dashboard (manual: true).
 * - Pesanan baru: stok sudah ditahan saat dibuat, tidak dikurangi lagi.
 * - Pesanan lama (sebelum ada penahanan stok): stok dikurangi di sini seperti perilaku semula.
 * - Pembayaran masuk setelah pesanan kedaluwarsa: coba tahan stok lagi; jika habis, tetap dicatat lunas + peringatan stockIssue.
 */
export async function markPaid(fs, orderId, { amount, manual = false, paymentCode = '', reference = '', paidBy = '', now = Date.now() } = {}) {
  let info = {};
  await fs.runTransaction(async (t) => {
    const oref = fs.collection('orders').doc(String(orderId));
    const os = await t.get(oref);
    if (!os.exists) { info = { missing: true }; return; }
    const o = os.data();
    if (!manual && Number(amount) !== o.total) { info = { mismatch: true, o }; return; }
    const revive = o.status === 'batal' && o.cancelReason === 'kedaluwarsa'; // admin boleh mengonfirmasi pembayaran yang masuk setelah kedaluwarsa
    if (o.status !== 'menunggu_bayar' && !revive) { info = { already: true, o }; return; }
    const needDecrement = revive ? (o.stockReserved === true && o.stockReleased === true) : o.stockReserved === undefined;
    const earn = !!o.buyerUid && o.buyerRole !== 'seller' && o.pointsAwarded !== true;
    // semua READ dulu, baru WRITE
    const pref = needDecrement ? fs.collection('products').doc(o.product.id) : null;
    const uref = earn ? fs.collection('users').doc(o.buyerUid) : null;
    const sref = earn ? fs.collection('settings').doc('store') : null;
    const [ps, us, ss] = await Promise.all([pref ? t.get(pref) : null, uref ? t.get(uref) : null, sref ? t.get(sref) : null]);
    let stockIssue = false;
    if (needDecrement && ps.exists && ps.data().stock != null) {
      if (Number(ps.data().stock) >= o.qty) t.update(pref, { stock: Number(ps.data().stock) - o.qty, updatedAt: now }); else stockIssue = true;
    }
    const status = o.type === 'file' ? 'siap_diunduh' : 'dibayar';
    const patch = { status, paidMs: now, updatedAt: now, stockIssue };
    if (manual) { patch.paidVia = 'manual'; patch.paidBy = paidBy; } else { patch.paidVia = paymentCode || ''; patch.paidReference = reference || ''; }
    if (revive) { patch.cancelReason = null; patch.stockReleased = stockIssue ? true : false; }
    let points = 0;
    if (earn && us.exists && us.data().role === 'customer') {
      const cfg = ss && ss.exists ? ss.data() : {};
      const rate = Number(cfg.pointsRate) > 0 ? Number(cfg.pointsRate) : DEFAULT_POINT_RATE;
      points = cfg.pointsEnabled === false ? 0 : pointsFor(o.total, rate);
      const u = us.data(); const bal = (u.points || 0) + points;
      t.update(uref, { points: bal, totalSpent: (u.totalSpent || 0) + o.total, totalOrders: (u.totalOrders || 0) + 1, lastOrderMs: now });
      if (points > 0) t.set(fs.collection('pointLedger').doc(), { uid: o.buyerUid, type: 'earn', points, orderId: String(orderId), code: o.code, balanceAfter: bal, ms: now });
      patch.pointsAwarded = true; patch.pointsEarned = points;
    }
    t.update(oref, patch);
    info = { paid: true, o, stockIssue, revived: revive, points };
  });
  return info;
}

/** Sapu pesanan menunggu_bayar yang masa tahan stoknya habis. Dipanggil terjadwal + saat ada pesanan baru untuk produk yang sama. */
export async function releaseExpired(fs, { productId = null, now = Date.now(), limit = 200 } = {}) {
  let q = fs.collection('orders').where('status', '==', 'menunggu_bayar');
  if (productId) q = q.where('product.id', '==', String(productId));
  const snap = await q.limit(limit).get();
  let n = 0;
  for (const d of snap.docs) {
    const o = d.data();
    if (o.reservedUntilMs && o.reservedUntilMs < now) { const r = await cancelOrder(fs, d.id, { reason: 'kedaluwarsa', now, requireExpired: true }); if (!r.skipped) n++; }
  }
  return n;
}

// Transisi status yang diizinkan lewat manage-order.
export const TRANSITIONS = { menunggu_bayar: ['dibayar', 'batal'], dibayar: ['selesai', 'batal'], siap_diunduh: ['selesai', 'batal'], selesai: [], batal: [] };
