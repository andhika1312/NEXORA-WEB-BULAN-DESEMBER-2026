import { db, json, UserError, HttpError, handleError, authUser, hasPerm, logActivity, discord, rupiah } from './_lib.mjs';
import { cancelOrder, markPaid, TRANSITIONS } from './_orders.mjs';

// Semua perubahan status pesanan lewat sini (diverifikasi server): izin, transisi yang sah, dan pengembalian stok saat batal.
//  - Founder / Team berizin orders.manage : dibayar (manual), selesai, batal
//  - Pemroses pesanan (reseller)          : hanya dibayar → selesai pada pesanan yang ia ambil sendiri
export const handler = async (e) => {
  if (e.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  try {
    const me = await authUser(e, { required: true });
    if (!me.active) throw new HttpError(403, 'Akun dinonaktifkan');
    const { orderId, status } = JSON.parse(e.body || '{}');
    if (!orderId || !status) throw new UserError('Data tidak lengkap');
    const fs = db();
    const os = await fs.collection('orders').doc(String(orderId)).get();
    if (!os.exists) throw new UserError('Pesanan tidak ditemukan');
    const o = os.data();

    const manager = hasPerm(me, 'orders.manage');
    const isProcessor = me.role === 'reseller' && o.type === 'regular' && o.claimedBy === me.uid && o.status === 'dibayar' && status === 'selesai';
    if (!manager && !isProcessor) throw new HttpError(403, 'Kamu tidak punya izin mengubah pesanan ini');
    const revive = o.status === 'batal' && o.cancelReason === 'kedaluwarsa' && status === 'dibayar' && manager;
    if (!revive && !(TRANSITIONS[o.status] || []).includes(status)) throw new UserError(`Status "${o.status}" tidak bisa diubah ke "${status}"`);

    if (status === 'batal') await cancelOrder(fs, orderId, { reason: 'dibatalkan' });
    else if (status === 'dibayar') {
      const r = await markPaid(fs, orderId, { manual: true, paidBy: me.uid });
      if (!r.paid) throw new UserError('Pesanan tidak dapat ditandai dibayar');
      await discord({ title: '✅ Pembayaran dikonfirmasi admin', color: 0x22c55e, fields: [
        { name: 'No. pesanan', value: o.code, inline: true }, { name: 'Total', value: rupiah(o.total), inline: true }, { name: 'Dikonfirmasi oleh', value: me.name, inline: true },
        { name: 'Produk', value: `${o.product.name} ×${o.qty}`, inline: false },
        ...(r.stockIssue ? [{ name: '⚠️ Stok', value: 'Stok tidak cukup saat dikonfirmasi — hubungi pembeli / refund.', inline: false }] : [])], timestamp: new Date().toISOString() });
    } else await os.ref.update({ status, updatedAt: Date.now() });

    await logActivity(fs, me, `Ubah status pesanan → ${status}`, o.code);
    return json(200, { ok: true });
  } catch (err) { return handleError(err); }
};
