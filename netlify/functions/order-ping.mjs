import { db, discord, rupiah, safeEq, json, UserError, handleError } from './_lib.mjs';

// Dipanggil saat pembeli menekan tombol Discord / WhatsApp di halaman pembayaran → admin tahu pembeli sudah menghubungi.
// Diverifikasi dengan token pesanan (hanya pembeli yang punya). Satu notifikasi per kanal per pesanan.
export const handler = async (e) => {
  if (e.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  try {
    const { orderId, token, channel } = JSON.parse(e.body || '{}');
    if (!orderId || !token || !['discord', 'wa'].includes(channel)) throw new UserError('Data tidak lengkap');
    const fs = db();
    const [os, ss] = await Promise.all([fs.collection('orders').doc(String(orderId)).get(), fs.collection('orderSecrets').doc(String(orderId)).get()]);
    if (!os.exists || !ss.exists || !safeEq(ss.data().token, token)) throw new UserError('Pesanan tidak valid');
    const o = os.data();
    const flag = `ping_${channel}`;
    if (o.status !== 'menunggu_bayar' || o[flag]) return json(200, { ok: true });
    await os.ref.update({ [flag]: Date.now() });
    await discord({ title: channel === 'wa' ? '💬 Pembeli membuka WhatsApp' : '🎫 Pembeli membuka ticket Discord', color: 0x3b82f6,
      description: `Pembeli **${o.buyer.name}** menghubungi admin untuk konfirmasi pesanan **${o.code}** (${rupiah(o.total)}). Cek pembayaran lalu tekan *Konfirmasi pembayaran* di dashboard.`, timestamp: new Date().toISOString() });
    return json(200, { ok: true });
  } catch (err) { return handleError(err); }
};
