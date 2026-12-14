# NEXORA STORE

Toko digital: **pelanggan, seller, team, dan founder** dalam satu ekosistem + aplikasi PWA yang bisa di-install.
React + Vite + Tailwind · Firebase (Auth + Firestore, paket gratis Spark) · Netlify (hosting + Functions) · pembayaran manual via Discord / WhatsApp.

## Fitur utama
- **Satu produk, dua harga**: harga pelanggan & harga seller dalam satu katalog dan satu stok. Harga dihitung **di server** dari identitas terverifikasi.
- **Stok otomatis**: stok 0 → kartu menampilkan **STOK HABIS** (foto diredupkan), tombol beli nonaktif, tidak bisa checkout. Stok ditambah → otomatis tersedia lagi. Stok **ditahan secara atomik** saat pesanan dibuat (tidak bisa oversell); pesanan yang tidak dibayar dilepas otomatis.
- **Multirole**: Founder (akses penuh, akun utama dilindungi) · Team (izin per orang) · Pemroses pesanan/reseller · Seller.
- **Akun customer** (daftar sendiri via Google/email): riwayat transaksi + invoice, **poin** dari transaksi terverifikasi, tukar hadiah/merchandise, reset sandi via email atau kode WhatsApp. Founder punya **leaderboard** & pengaturan hadiah.
- **Dashboard responsif** (sidebar di desktop, bottom-nav di HP): analitik, grafik, filter tanggal, manajemen seller, tim & izin, log aktivitas.
- **PWA**: manifest, ikon, splash, service worker, install prompt, halaman offline, notifikasi update.

## Dokumentasi
| | |
|---|---|
| [docs/SETUP.md](docs/SETUP.md) | Instalasi lokal, Firebase, Netlify, variabel lingkungan |
| [docs/ROLES.md](docs/ROLES.md) | Role, izin, seller, harga ganda, struktur data |
| [docs/PWA.md](docs/PWA.md) | PWA & persiapan Capacitor/APK |
| [docs/GITHUB.md](docs/GITHUB.md) | Perintah Git untuk push sendiri |
| [docs/TESTING.md](docs/TESTING.md) | Apa yang sudah diuji otomatis & checklist uji manual |

## Perintah
```powershell
npm install
npm run dev        # tampilan saja (tanpa Functions)
npx netlify dev    # tampilan + Functions
npm test           # tes logika harga, stok, izin, analitik, render
npm run build
```

## Alur pembayaran (bawaan: konfirmasi manual via Discord / WhatsApp)
1. Pembeli isi nama, email, dll → **data pesanan langsung masuk log Discord** (webhook `DISCORD_ORDER_WEBHOOK_URL`). Stok ditahan 12 jam.
2. Pembeli diarahkan ke halaman pembayaran: total, (opsional) QRIS/info rekening, dan **2 tombol: Ticket Discord & WhatsApp** (pesan berisi no. pesanan sudah terisi). Menekan tombol mengirim notifikasi "pembeli menghubungi admin" ke Discord.
3. Admin mengecek pembayaran → **Admin → Transaksi → Konfirmasi pembayaran**. Status di web pembeli **berubah otomatis** (real-time); file digital langsung bisa diunduh. Konfirmasi dicatat ke log aktivitas + Discord.
4. Pesanan yang tidak dikonfirmasi dalam 12 jam dibatalkan & stok dilepas; admin masih bisa mengonfirmasi pesanan kedaluwarsa (stok ditahan lagi bila ada).
- Atur di **Pengaturan → Mode pembayaran**: tautan ticket Discord, WhatsApp, QRIS, info rekening. Semua pembayaran dikonfirmasi manual oleh admin.

## Keamanan singkat
- Role dibaca dari `users/{uid}` yang **hanya bisa ditulis server**. Rules Firestore + Functions memeriksa izin; menyembunyikan tombol bukan satu-satunya pagar.
- Harga seller **tidak** ada di dokumen produk publik (`sellerPrices`, hanya bisa dibaca seller/Founder/Team berizin).
- Perubahan status pesanan, pembuatan pesanan, dan stok hanya lewat Netlify Functions (Admin SDK).
- Tidak ada password di Firestore. Kredensial server hanya di environment Netlify. `.env` ada di `.gitignore`.
