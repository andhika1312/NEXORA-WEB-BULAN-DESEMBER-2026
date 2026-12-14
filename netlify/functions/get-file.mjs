import { db, safeEq, json, UserError, handleError } from './_lib.mjs';

// Memberikan tautan file HANYA jika pesanan sudah lunas dan token pembeli benar.
export const handler = async (e) => {
  if (e.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  try {
    const { orderId, token } = JSON.parse(e.body || '{}');
    if (!orderId || !token) throw new UserError('Tautan pesanan tidak lengkap');
    const fs = db();
    const [os, ss] = await Promise.all([fs.collection('orders').doc(String(orderId)).get(), fs.collection('orderSecrets').doc(String(orderId)).get()]);
    if (!os.exists || !ss.exists || !safeEq(ss.data().token, token)) throw new UserError('Pesanan tidak ditemukan atau tautan tidak valid');
    const o = os.data();
    if (o.type !== 'file') throw new UserError('Pesanan ini bukan produk file');
    if (!['dibayar', 'siap_diunduh', 'selesai'].includes(o.status)) throw new UserError('Pembayaran belum terkonfirmasi');
    const f = await fs.collection('productFiles').doc(o.product.id).get();
    if (!f.exists || !f.data().url) throw new UserError('File belum tersedia. Hubungi admin dengan menyebut nomor pesananmu.');
    if (o.status !== 'selesai') await os.ref.update({ status: 'selesai', downloadedMs: Date.now(), updatedAt: Date.now() });
    const d = f.data();
    return json(200, { url: d.url, fileName: d.fileName || '', version: d.version || '', size: d.size || '', license: d.license || '' });
  } catch (err) { return handleError(err); }
};
