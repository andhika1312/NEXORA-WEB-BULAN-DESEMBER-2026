# Pengujian

## Otomatis (`npm test`, 43 tes)
- **Harga**: pelanggan vs seller, snapshot tersimpan, harga seller kosong → harga pelanggan, diskon terpisah, harga per varian, indeks varian tidak valid ditolak, parameter harga palsu dari browser diabaikan.
- **Stok**: ditahan saat order, 0 = ditolak, kurang = ditolak, **10 pembeli rebutan stok terakhir → hanya 1 berhasil** (simulasi optimistic-concurrency; tes terbukti gagal bila deteksi konflik dimatikan), stok kembali tersedia saat ditambah, batal mengembalikan stok sekali (idempoten), penyapu kedaluwarsa, bayar telat (stok ada / sudah diambil), pesanan lama.
- **Poin & hadiah**: poin hanya setelah verifikasi (tidak ganda), aturan rate/nonaktif, tamu & seller tanpa poin, batal menarik poin, tukar poin (saldo/stok/alamat), 6 penukaran bersamaan dengan poin untuk 1 → hanya 1 berhasil, batal penukaran mengembalikan poin & stok.
- **Reset sandi WA**: cari akun via email/nomor, kode sekali pakai, batas percobaan, kedaluwarsa.
- **Izin**: Founder, staff lama, preset jabatan, akun nonaktif, role lain.
- **Analitik**: total, seller vs pelanggan, laba dari modal, deret harian/mingguan/bulanan, pertumbuhan.
- **Render**: kartu produk stok habis (overlay, tombol nonaktif) vs tersedia.
- Build produksi & bundling semua Netlify Function berhasil.

## BELUM bisa diuji di lingkungan pengerjaan (harus kamu cek)
Tidak ada Firebase asli, emulator, browser di sana. Karena itu **belum terbukti**:
1. **Firestore Rules** (`firestore.rules`) — sintaks & perilaku belum dijalankan. Publikasikan lalu uji dengan **Rules Playground** (Firebase Console) atau emulator: seller membaca `orders` milik orang lain (harus ditolak), seller menulis `products`/`sellerPrices` (ditolak), staff tanpa `products.price` mengubah `price` (ditolak), pelanggan membaca `sellerPrices` (ditolak).
2. Transaksi Firestore sungguhan, Auth (buat/nonaktifkan seller), Scheduled Function di Netlify.
3. Tampilan di browser / HP, install PWA, service worker, update.

## Checklist uji manual (customer & poin)
- [ ] Aktifkan Google & Email/Password di Firebase. Daftar di `/masuk` (email dan Google) → profil customer terbentuk.
- [ ] Beli saat login → admin Konfirmasi pembayaran → poin bertambah, invoice muncul di Akun → Riwayat transaksi.
- [ ] Batalkan pesanan lunas → poin ditarik. Buat hadiah → tukar → status berubah; batalkan → poin kembali.
- [ ] Lupa sandi via email & via WhatsApp (kode muncul di Discord).
- [ ] Rules Playground: customer membaca `orders` orang lain / menulis `users.points` (harus ditolak).

## Checklist uji manual
- [ ] Founder: buat kategori, produk (foto, harga pelanggan Rp4.000, harga seller Rp3.000, stok 1).
- [ ] Tamu: produk tampil Rp4.000; checkout membuat order Rp4.000.
- [ ] Stok jadi 0 → kartu **STOK HABIS**, tombol nonaktif; tambah stok → tersedia lagi.
- [ ] Buat seller → login `/seller/masuk` → produk tampil Rp3.000 → order tersimpan Rp3.000 dengan kode seller.
- [ ] Ubah harga lewat DevTools/permintaan manual ke `create-order` → server tetap memakai harga server.
- [ ] Team Customer Service: tidak melihat Produk-harga/Tim; tidak bisa ubah harga (UI & rules).
- [ ] Seller membuka `/admin` → diarahkan ke `/seller`. Seller dinonaktifkan → tidak bisa login.
- [ ] Batalkan pesanan → stok kembali. Tunggu >30 menit tanpa bayar → stok dilepas.
- [ ] Dashboard di HP: tanpa scroll horizontal, bottom-nav, modal sebagai sheet.
- [ ] Install PWA di Android; matikan internet → halaman offline.
