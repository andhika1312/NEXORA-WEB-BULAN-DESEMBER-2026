# Role, izin, seller, dan struktur data

> Hanya akun master yang dibuat manual (lihat SETUP.md langkah 5). Sisanya dari dashboard.

## Role (`users/{uid}.role`)
| Role | Label | Akses |
|---|---|---|
| `devweb` | **Founder** | Semua. Akun **Founder utama** (`isOwner`) tidak bisa dihapus/dinonaktifkan/diturunkan siapa pun; Founder lain hanya dibuat oleh Founder utama. |
| `staff` | **Team** | Hanya izin yang diberikan Founder (lihat bawah). |
| `reseller` | Pemroses pesanan | Mengambil pesanan reguler lalu menyelesaikannya. (Fitur lama dipertahankan; **bukan** seller.) |
| `customer` | **Customer** | Daftar sendiri (Google / email). Riwayat transaksi & invoice, poin, tukar hadiah. Tidak ada akses admin. |
| `seller` | **Seller** | Membeli dengan harga seller; dashboard `/seller`. Tidak bisa masuk `/admin`. |

## Izin Team
`orders.view` · `orders.manage` · `products.view` · `products.stock` · `products.edit` · `products.price` · `finance.view` · `finance.profit` · `sellers.view` · `activity.view`

Jabatan siap pakai: Administrator, Customer Service, Staff Produk, Staff Transaksi, Staff Keuangan, Staff Support — izin tetap bisa diubah per orang di **Tim & akses**.
Staff lama tanpa field `permissions` memakai izin bawaan lama: lihat/ubah transaksi + lihat produk + ubah stok.
Izin dicek di: Firestore Rules (`perm()`), Netlify Functions (`hasPerm`), dan UI (hanya tampilan).

## Seller
- Dibuat Founder di **Seller → Tambah seller** (Auth + dokumen `users`, kode unik `SLR-XXXXX`). Kata sandi ditampilkan sekali, **tidak disimpan**.
- Nonaktifkan: akun Auth dinonaktifkan, token dicabut, `active=false` → tidak bisa login/membeli dengan harga seller.
- "Hapus akses": akun login dihapus, riwayat transaksi tetap ada.
- Seller hanya bisa membaca pesanan miliknya (`buyerUid == uid`) dan koleksi `sellerPrices`.
- Dashboard seller menampilkan **pembelian seller dari NEXORA** (transaksi di harga seller). Sistem tidak melacak penjualan ulang seller ke pelanggan mereka. Saldo/komisi belum diaktifkan (tidak ada fitur palsu).

## Harga ganda
| Data | Lokasi | Siapa bisa baca |
|---|---|---|
| Harga & diskon pelanggan | `products/{id}`: `price`, `discount`, `variants[].price` | publik |
| Harga & diskon seller | `sellerPrices/{id}`: `price`, `discount`, `variantPrices[]` | seller, Founder, izin `products.price`/`sellers.view` |
| Modal (untuk keuntungan) | `productCosts/{id}`: `cost`, `variantCosts[]` | Founder, izin `finance.profit` |

Satu produk = satu dokumen `products` + satu stok. `sellerPrices` hanyalah tabel harga berkunci ID produk yang sama (bukan katalog kedua); dipisah karena Firestore tidak bisa menyembunyikan satu field dari dokumen yang publik.
Form produk Founder menulis semuanya sekaligus. Jika harga seller kosong, seller membayar harga pelanggan. Diskon seller terpisah dari diskon pelanggan.

## Transaksi (`orders/{id}`)
Snapshot saat beli: `code`, `product{id,name,variantLabel,unitPrice,unitCost}`, `qty`, `discountPercent`, `total`, `buyer{…}`, `buyerRole` (`customer`/`seller`), `buyerUid`, `buyerCode`, `status`, `createdMs`. Mengubah harga produk **tidak** mengubah transaksi lama.

## Stok
`products.stock`: `null` = tanpa batas, `0` = habis (otomatis). Stok dikurangi (ditahan) di transaksi Firestore saat `create-order`; kembali saat dibatalkan/kedaluwarsa (`release-stock` tiap 15 menit + saat ada pesanan baru produk sama). Pembayaran yang masuk setelah kedaluwarsa menghidupkan pesanan jika stok masih ada; jika tidak, dicatat lunas + peringatan Discord untuk refund.

## Koleksi
`products` · `sellerPrices` · `productCosts` · `productFiles` · `categories` · `settings` · `orders` · `orderSecrets` · `users` · `activity` · `meta`. Tidak ada koleksi yang menggandakan data produk. Supabase sudah dihapus seluruhnya.

## Poin & hadiah
- Poin hanya diberikan untuk **customer yang login** saat pembayaran **diverifikasi** (konfirmasi admin). Aturan: `settings/store.pointsRate` (Rp per 1 poin, bawaan 1.000) dan `pointsEnabled` — diatur Founder di **Poin & hadiah → Aturan poin**. Seller & pembeli tanpa akun tidak mendapat poin.
- Pesanan yang dibatalkan setelah lunas **menarik kembali poin** (dan statistik). Saldo poin hanya ditulis server dalam transaksi Firestore; setiap perubahan dicatat di `pointLedger` (earn / revoke / redeem / refund).
- `rewards` (katalog hadiah: item/merchandise, harga poin, stok) dikelola Founder atau izin `rewards.manage`. Penukaran (`redemptions`): menunggu → diproses → selesai, atau batal (poin & stok kembali). Merchandise mewajibkan alamat.
- **Leaderboard** (Founder): poin / jumlah transaksi / total belanja — field `points`, `totalOrders`, `totalSpent` di `users/{uid}` (tanpa indeks komposit; 20 baca per pemuatan).
- Koleksi baru: `rewards`, `redemptions`, `pointLedger`, `resetRequests` (server saja).
