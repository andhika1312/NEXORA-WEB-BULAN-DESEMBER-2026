# Setup

## 1. Lokal (Windows PowerShell)
```powershell
npm install
copy .env.example .env      # isi VITE_FIREBASE_*
npm run dev
npx netlify dev             # untuk menjalankan Functions (npm i -g netlify-cli)
```

## 2. Firebase (Spark / gratis)
1. console.firebase.google.com → buat project → **Firestore Database** (production) dan **Authentication → Email/Password**.
2. **Project settings → Your apps → Web** → salin config ke `.env` (`VITE_FIREBASE_*`).
3. **Firestore → Rules** → tempel isi `firestore.rules` → **Publish**. (Wajib diulang setiap rules berubah.)
4. **Project settings → Service accounts → Generate new private key** → isi satu baris ke env Netlify `FIREBASE_SERVICE_ACCOUNT`. **Jangan** commit file JSON-nya.
5. **Akun master (satu-satunya yang dibuat manual):** Firebase **Authentication → Add user** (email + sandi). Isi env Netlify `OWNER_EMAIL` dengan email itu, deploy, lalu buka `/admin/masuk` dan login. Profil Founder utama dibuat otomatis (function `bootstrap-master`, hanya jalan sekali dan hanya untuk email tersebut). Tidak perlu membuat dokumen Firestore manual.
6. Semua akun lain (Team, pemroses pesanan, seller, Founder tambahan) dibuat dari dashboard: **Tim & akses** dan **Seller**.
   Login admin **tidak ditautkan di mana pun** di toko; alamatnya `/admin/masuk` (buka langsung). `/admin` tanpa login diarahkan ke beranda.
7. Spark tidak butuh Cloud Functions: semua proses server memakai Netlify Functions.

### Indeks Firestore
Semua query memakai satu field atau beberapa `==` sehingga **tidak butuh indeks komposit**. Jika konsol menampilkan tautan "create index", itu satu klik.

### Kuota gratis (Spark): 50.000 baca/hari
Dashboard hanya membaca pesanan pada rentang tanggal terpilih (default 30 hari, maks 1.500 dokumen) + periode sebelumnya untuk pertumbuhan. Jika traffic besar, pertimbangkan dokumen agregat harian.

### Login customer: Google & email
**Authentication → Sign-in method**: aktifkan **Email/Password** dan **Google** (gratis). **Settings → Authorized domains**: tambahkan domain tokomu (`xxx.netlify.app` biasanya sudah ada).
Customer mendaftar sendiri di `/masuk`; server membuatkan profil `customer` otomatis (`ensure-profile`). Login Google di aplikasi APK (WebView) bisa ditolak Google — di APK gunakan email/sandi, atau pakai PWA/Chrome.
**Lupa sandi**: (1) email → tautan reset Firebase (gratis, cek spam); (2) WhatsApp → kode 6 angka dikirim **admin** (lewat tautan di log Discord) ke nomor WA yang terdaftar. Pengiriman WhatsApp otomatis penuh memerlukan WhatsApp Business API / gateway berbayar sehingga tidak dipakai agar tetap gratis.

## 3. Netlify
- Build `npm run build`, publish `dist` (sudah di `netlify.toml`). Push ke GitHub → Netlify **Import project**.
- Environment variables (Site settings → Environment variables): lihat `.env.example`.
- Setelah mengubah env: **Deploys → Trigger deploy**.
- Functions hanya aktif bila deploy lewat Git/CLI (bukan drag-drop `dist`).
- `release-stock` adalah **Scheduled Function** (tiap 15 menit) untuk melepas stok pesanan yang tidak dibayar. Cek di **Functions** setelah deploy.
- SPA routing: `/admin`, `/seller`, dll. bisa dibuka langsung.
- Cek **Admin → Pengaturan → Cek sistem** setelah deploy.

## 4. Pembayaran manual
Tidak perlu payment gateway. Atur tautan ticket Discord, nomor WhatsApp, QRIS, dan info rekening di **Admin → Pengaturan**. Pembeli mengisi data, membayar, lalu konfirmasi lewat Discord/WhatsApp; admin menekan **Konfirmasi pembayaran** di Transaksi.

## 5. Discord
Server Settings → Integrations → Webhooks → salin URL ke `DISCORD_ORDER_WEBHOOK_URL`.
