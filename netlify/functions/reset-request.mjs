import { db, discord, json, handleError } from './_lib.mjs';
import { findCustomer, newCode, RESET_TTL } from './_reset.mjs';

// Lupa sandi lewat WhatsApp (gratis, semi-manual): kode dikirim ke ADMIN lewat Discord, admin meneruskan ke nomor WhatsApp yang
// TERDAFTAR di akun (bukan ke peminta). Respons selalu sama agar tidak bisa dipakai menebak akun yang terdaftar.
export const handler = async (e) => {
  if (e.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  try {
    const { identifier } = JSON.parse(e.body || '{}');
    const fs = db(); const now = Date.now();
    const u = await findCustomer(fs, identifier);
    if (u && u.phoneNorm && u.active !== false) {
      const ref = fs.collection('resetRequests').doc(u.uid);
      const old = await ref.get();
      if (!(old.exists && now - old.data().createdMs < 60e3)) {
        const { salt, code, hash } = newCode();
        await ref.set({ salt, hash, exp: now + RESET_TTL, attempts: 0, createdMs: now });
        const msg = `Kode reset sandi NEXORA STORE: ${code}. Berlaku 15 menit. Jangan bagikan ke siapa pun.`;
        await discord({ title: '🔑 Permintaan reset sandi (WhatsApp)', color: 0x6366f1, description: `Kirim kode ke **nomor WhatsApp terdaftar** (bukan ke peminta):\n[Buka WhatsApp → ${u.phone}](https://wa.me/${u.phoneNorm}?text=${encodeURIComponent(msg)})`,
          fields: [{ name: 'Nama', value: u.name, inline: true }, { name: 'Email', value: u.email, inline: true }, { name: 'Kode', value: `||${code}||`, inline: true }], timestamp: new Date().toISOString() });
      }
    }
    return json(200, { ok: true });
  } catch (err) { return handleError(err); }
};
