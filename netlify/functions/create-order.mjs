import { db, app, json, HttpError, handleError, authUser, discord, rupiah } from './_lib.mjs';
import { createOrder, releaseExpired, MANUAL_RESERVE_MS } from './_orders.mjs';

// Membuat pesanan (status menunggu_bayar) dan menahan stok secara atomik.
// Harga & diskon dihitung di server dari data produk + role terverifikasi (ID token), BUKAN dari browser.
export const handler = async (e) => {
  if (e.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  try {
    const { productId, variantIndex = 0, qty = 1, buyer = {} } = JSON.parse(e.body || '{}');
    const me = await authUser(e); // null = pelanggan biasa; token tidak valid = 401
    if (me && ['seller', 'customer'].includes(me.role) && !me.active) throw new HttpError(403, 'Akun dinonaktifkan. Hubungi admin.');
    const fs = db();
    if (productId) await releaseExpired(fs, { productId }).catch((er) => console.error('sapu kedaluwarsa gagal', er));
    const r = await createOrder(fs, app().firestore.FieldValue, { productId, variantIndex, qty, buyer, me: me && ['seller', 'customer'].includes(me.role) ? me : null, reserveMs: MANUAL_RESERVE_MS });
    // Log data pesanan ke Discord (admin tahu ada pesanan baru, lengkap dengan data pembeli)
    const o = (await fs.collection('orders').doc(r.orderId).get()).data();
    const f = (name, value, inline = true) => ({ name, value: String(value || '-').slice(0, 1000), inline });
    await discord({ title: '🛒 Pesanan baru — menunggu pembayaran', color: 0xf59e0b, fields: [
      f('No. pesanan', o.code), f('Jenis', o.type === 'file' ? 'File digital' : 'Layanan reguler'),
      f('Produk', `${o.product.name}${o.product.variantLabel ? ' — ' + o.product.variantLabel : ''} ×${o.qty}`, false),
      f('Total', rupiah(o.total)), f('Tipe pembeli', o.buyerRole === 'seller' ? `Seller ${o.buyerCode || ''}`.trim() : 'Pelanggan'),
      f('Nama', o.buyer.name), f('Email', o.buyer.email), f('WhatsApp', o.buyer.wa), f('Discord', o.buyer.discord), f('Catatan', o.buyer.note, false),
      f('Selanjutnya', 'Pembeli diarahkan ke ticket Discord / WhatsApp. Setelah pembayaran dicek, tekan **Konfirmasi pembayaran** di dashboard → status di web berubah otomatis.', false)],
      timestamp: new Date().toISOString() });
    return json(200, { orderId: r.orderId, code: r.code, token: r.token, tier: r.tier });
  } catch (err) { return handleError(err); }
};
