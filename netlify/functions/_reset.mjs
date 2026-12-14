import { createHash, randomBytes, randomInt } from 'node:crypto';
import { safeEq } from './_lib.mjs';
import { normPhone } from '../../shared/store.js';

export const RESET_TTL = 15 * 60e3; export const MAX_TRY = 5;
export const hashCode = (salt, code) => createHash('sha256').update(salt + ':' + code).digest('hex');
export const newCode = () => { const salt = randomBytes(8).toString('hex'); const code = String(randomInt(100000, 1000000)); return { salt, code, hash: hashCode(salt, code) }; };

/** Cari customer lewat email atau nomor WhatsApp. Ambigu / tidak ketemu → null (tanpa membocorkan alasannya). */
export async function findCustomer(fs, identifier) {
  const id = String(identifier || '').trim();
  if (!id) return null;
  const q = id.includes('@') ? fs.collection('users').where('email', '==', id.toLowerCase()) : fs.collection('users').where('phoneNorm', '==', normPhone(id));
  const s = await q.limit(2).get();
  const docs = s.docs.filter((d) => d.data().role === 'customer');
  return docs.length === 1 ? { uid: docs[0].id, ...docs[0].data() } : null;
}

export async function checkCode(fs, uid, code, now = Date.now()) {
  const ref = fs.collection('resetRequests').doc(uid);
  const s = await ref.get();
  if (!s.exists) return false;
  const r = s.data();
  if (r.exp < now || r.attempts >= MAX_TRY) { await ref.delete(); return false; }
  if (!safeEq(hashCode(r.salt, String(code).trim()), r.hash)) { await ref.update({ attempts: r.attempts + 1 }); return false; }
  await ref.delete();
  return true;
}
