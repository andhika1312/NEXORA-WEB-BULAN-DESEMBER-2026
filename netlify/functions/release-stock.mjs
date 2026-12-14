import { db } from './_lib.mjs';
import { releaseExpired } from './_orders.mjs';

// Terjadwal (Netlify Scheduled Function, gratis): tiap 15 menit membatalkan pesanan yang tidak dibayar
// sampai masa tahan stoknya habis, dan mengembalikan stoknya ke katalog.
export const config = { schedule: '*/15 * * * *' };

export default async () => {
  try {
    const n = await releaseExpired(db());
    console.log(`release-stock: ${n} pesanan kedaluwarsa dibatalkan`);
  } catch (e) { console.error('release-stock gagal', e); }
  return new Response('ok');
};
