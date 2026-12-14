# Mengunggah ke GitHub (lakukan sendiri)

Saya **tidak** melakukan push atau mengubah remote. Perintah:

```powershell
# 1) pastikan tidak ada rahasia yang ikut
git status
git check-ignore -v .env           # harus ter-ignore (jika .env ada)

# 2) repo baru (jika belum)
git init
git add .
git status                         # periksa sekali lagi: tidak boleh ada .env / service account
git commit -m "NEXORA STORE: seller, harga ganda, stok otomatis, multirole, PWA"
git branch -M main
git remote add origin https://github.com/USERNAME/nexora-store.git
git push -u origin main
```
Jika repo sudah ada: `git add . && git commit -m "..." && git push`.

Setelah push: Netlify → Import from Git → set environment variables (lihat `.env.example`) → deploy. Lalu publikasikan `firestore.rules` di Firebase Console.

**Jika sebelumnya ada kunci/webhook yang pernah ter-commit, anggap bocor:** buat ulang service account key dan webhook Discord.
