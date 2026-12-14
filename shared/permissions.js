// Daftar izin Team. Founder (devweb) selalu punya semua izin.
export const PERMISSIONS = [
  ['orders.view', 'Lihat transaksi & data pelanggan', 'Transaksi'],
  ['orders.manage', 'Ubah status / batalkan pesanan', 'Transaksi'],
  ['products.view', 'Lihat produk', 'Produk'],
  ['products.stock', 'Ubah stok & aktif/nonaktif produk', 'Produk'],
  ['products.edit', 'Tambah & ubah info produk (nama, foto, deskripsi)', 'Produk'],
  ['products.price', 'Ubah harga, diskon & harga seller', 'Produk'],
  ['finance.view', 'Lihat pendapatan, pembayaran & laporan', 'Keuangan'],
  ['finance.profit', 'Lihat & isi modal / keuntungan', 'Keuangan'],
  ['sellers.view', 'Lihat seller & penjualannya', 'Seller'],
  ['rewards.manage', 'Kelola hadiah & penukaran poin', 'Poin'],
  ['activity.view', 'Lihat log aktivitas tim', 'Lainnya'],
];
export const PERMISSION_KEYS = PERMISSIONS.map((p) => p[0]);

// Perilaku staff lama (sebelum ada sistem izin): akun staff tanpa field `permissions` memakai ini.
export const LEGACY_STAFF = ['orders.view', 'orders.manage', 'products.view', 'products.stock'];

export const POSITIONS = {
  'Administrator': ['orders.view', 'orders.manage', 'products.view', 'products.stock', 'products.edit', 'finance.view', 'sellers.view', 'rewards.manage', 'activity.view'],
  'Customer Service': ['orders.view', 'orders.manage', 'products.view'],
  'Staff Produk': ['products.view', 'products.stock', 'products.edit'],
  'Staff Transaksi': ['orders.view', 'orders.manage', 'products.view'],
  'Staff Keuangan': ['orders.view', 'products.view', 'finance.view'],
  'Staff Support': ['orders.view', 'products.view'],
};

export const toMap = (keys) => Object.fromEntries(PERMISSION_KEYS.map((k) => [k, keys.includes(k)]));

/** profile = dokumen users/{uid}. */
export function can(profile, key) {
  if (!profile || profile.active === false) return false;
  const role = String(profile.role || '').toLowerCase();
  if (role === 'devweb') return true;
  if (role !== 'staff') return false;
  if (profile.permissions == null) return LEGACY_STAFF.includes(key);
  return profile.permissions[key] === true;
}

/** Bersihkan input permissions dari klien: hanya kunci dikenal, nilai boolean. */
export const sanitizePermissions = (obj) => toMap(Object.entries(obj || {}).filter(([k, v]) => v === true && PERMISSION_KEYS.includes(k)).map(([k]) => k));
