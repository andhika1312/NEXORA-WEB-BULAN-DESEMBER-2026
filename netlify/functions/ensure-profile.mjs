import { app, db, json, HttpError, handleError } from './_lib.mjs';
import { normPhone } from '../../shared/store.js';

// Dipanggil setelah login/daftar bila akun belum punya profil.
//  - Email = OWNER_EMAIL & belum ada Founder utama → profil MASTER (sekali saja).
//  - Selain itu → profil CUSTOMER (daftar sendiri via email/sandi atau Google). Customer tidak punya akses admin.
export const handler = async (e) => {
  if (e.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  try {
    const token = (e.headers?.authorization || '').replace(/^Bearer /i, '').trim();
    if (!token) throw new HttpError(401, 'Belum login');
    const dec = await app().auth().verifyIdToken(token).catch(() => null);
    if (!dec) throw new HttpError(401, 'Sesi tidak valid');
    const fs = db();
    const ref = fs.collection('users').doc(dec.uid);
    if ((await ref.get()).exists) return json(200, { ok: true, existing: true });
    const body = JSON.parse(e.body || '{}');
    const email = String(dec.email || '').toLowerCase();
    const owner = String(process.env.OWNER_EMAIL || '').trim().toLowerCase();
    if (owner && email === owner && (await fs.collection('users').where('isOwner', '==', true).limit(1).get()).empty) {
      await ref.set({ email, name: dec.name || email, role: 'devweb', active: true, isOwner: true, createdMs: Date.now() });
      return json(200, { ok: true, created: 'master' });
    }
    if (!email) throw new HttpError(400, 'Akun tanpa email tidak didukung');
    const phone = String(body.phone || '').trim().slice(0, 30);
    await ref.set({
      email, name: String(body.name || dec.name || email.split('@')[0]).trim().slice(0, 80), phone, phoneNorm: phone ? normPhone(phone) : '',
      role: 'customer', active: true, points: 0, totalSpent: 0, totalOrders: 0, createdMs: Date.now(), provider: dec.firebase?.sign_in_provider || 'password',
    });
    return json(200, { ok: true, created: 'customer' });
  } catch (err) { return handleError(err); }
};
