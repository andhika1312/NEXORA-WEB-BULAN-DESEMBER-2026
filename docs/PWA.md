# PWA & aplikasi Android

## Yang sudah ada
`public/manifest.webmanifest` (nama NEXORA STORE, tema `#6D45E8`, shortcut Katalog/Pesanan/Seller/Admin) · ikon 192/512/maskable/apple-touch · splash (layar sambutan di `index.html`; Android membuat splash otomatis dari manifest) · `public/sw.js` · `public/offline.html` · tombol **Pasang aplikasi** (sidebar/header) · panduan iOS · notifikasi **"Versi baru tersedia → Perbarui"**.

## Strategi cache (`sw.js`)
- `/assets/*`, `/icons/*`, logo: cache-first (file ber-hash Vite).
- Halaman (navigasi): jaringan dulu, offline → `offline.html`.
- **Tidak pernah** di-cache: `/.netlify/functions/*` (order), Firebase — harga & stok selalu segar.
- Versi baru menunggu sampai pengguna menekan Perbarui (form checkout tidak hilang). Ubah `VERSION` di `sw.js` bila logika SW berubah.
- SW hanya aktif di build produksi (`npm run build`), bukan `npm run dev`.

## Menguji install setelah deploy
Chrome Android: buka situs HTTPS → menu ⋮ → **Install app** (atau tombol Pasang). Chrome DevTools → Application → Manifest / Service Workers. Lighthouse → PWA.
iOS: Safari → Bagikan → Tambah ke Layar Utama (iOS tidak punya prompt otomatis).
Syarat: HTTPS (Netlify sudah).

## Dashboard di aplikasi
Aplikasi (PWA maupun APK) adalah situs yang sama, jadi UI, login, dan data identik. Login seller: menu/tombol Seller. **Login admin tersembunyi**: di aplikasi, **ketuk logo NEXORA di sidebar/menu 5x cepat** → halaman login admin. (Di browser cukup buka `/admin/masuk`.) Setelah login, dashboard memakai layout HP.

## Sinkron dengan web
Semua perubahan (produk, stok, harga, pesanan, akun) disimpan ke Firebase yang sama dan tampil **real-time** di web dan aplikasi (Firestore onSnapshot). Perubahan **kode/tampilan**: setelah push GitHub → Netlify deploy, aplikasi PWA menampilkan "Versi baru tersedia → Perbarui"; APK (mode di bawah) langsung memuat versi terbaru tanpa build ulang.

## APK lewat GitHub (belum pernah dijalankan/diuji)
`.github/workflows/android-apk.yml` + `capacitor.config.json` membuat APK pembungkus yang memuat situs live (`server.url`).
1. GitHub repo → Settings → Secrets and variables → Actions → **Variables** → `SITE_URL` = `https://domain-tokomu.com`.
2. Actions → **Build APK Android** → Run workflow → unduh `app-debug.apk` dari Artifacts → pasang di Android (izinkan sumber tidak dikenal).
Catatan: APK debug cukup untuk dipakai sendiri/tim; untuk Play Store perlu APK/AAB release bertanda tangan + ikon native (`@capacitor/assets`). Aplikasi butuh internet. Workflow ini belum saya jalankan (tidak ada Android SDK di lingkungan saya), jadi kemungkinan perlu penyesuaian kecil pada run pertama.
