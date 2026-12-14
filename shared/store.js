// Logika bersama (dipakai browser DAN Netlify Functions) agar tampilan & server selalu sepakat.
// Server tetap satu-satunya penentu harga final saat transaksi; browser hanya menampilkan.

export const ROLES = ['devweb', 'staff', 'reseller', 'seller', 'customer'];
export const ROLE_LABEL = { devweb: 'Founder', staff: 'Team', reseller: 'Pemroses pesanan', seller: 'Seller', customer: 'Customer' };

/** Stok null/undefined = tanpa batas. Stok <= 0 = habis (otomatis, tanpa ubah status manual). */
export const isSoldOut = (p) => p?.stock != null && Number(p.stock) <= 0;
export const isUnavailable = (p) => !p || p.active === false || isSoldOut(p);

const pct = (n) => Math.min(100, Math.max(0, Number(n) || 0));

/**
 * Hitung harga satu unit.
 * - p: dokumen produk (price/discount/variants = harga PELANGGAN)
 * - vi: indeks varian
 * - sp: dokumen sellerPrices/{id} ({price, discount, variantPrices[]}) — hanya diberikan jika pembeli seller terverifikasi
 * Jika harga seller untuk produk/varian itu belum diisi, dipakai harga pelanggan (tier tetap 'customer').
 */
export function priceFor(p, vi = 0, sp = null) {
  const v = p?.variants?.[vi];
  let base = Number(v ? v.price : p?.price) || 0;
  let discount = pct(p?.discount);
  let tier = 'customer';
  if (sp) {
    const raw = v ? sp.variantPrices?.[vi] : sp.price;
    const sellerBase = raw === '' || raw == null ? NaN : Number(raw);
    if (Number.isFinite(sellerBase) && sellerBase > 0) { base = sellerBase; discount = pct(sp.discount); tier = 'seller'; }
  }
  return { base, discount, final: Math.round((base * (100 - discount)) / 100), tier };
}

// ---------- akun customer, poin, invoice ----------
/** 08xx / +62 8xx / 8xx → 628xx (kunci pencarian & kirim WhatsApp). */
export const normPhone = (s) => { const d = String(s || '').replace(/\D/g, ''); if (d.startsWith('0')) return '62' + d.slice(1); if (d.startsWith('8')) return '62' + d; return d; };
export const DEFAULT_POINT_RATE = 1000; // Rp per 1 poin (bisa diubah Founder)
export const pointsFor = (total, rate = DEFAULT_POINT_RATE) => (Number(rate) > 0 ? Math.floor(Number(total) / Number(rate)) : 0);
export const invoiceNo = (o) => `INV-${new Date(o.createdMs).toISOString().slice(0, 10).replaceAll('-', '')}-${String(o.code).split('-').pop()}`;
