import admin from 'firebase-admin';
import { timingSafeEqual } from 'node:crypto';

import { can } from '../../shared/permissions.js';

export class UserError extends Error {}
export class SetupError extends Error {}
export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
export const json = (statusCode, body) => ({ statusCode, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

// Terima JSON satu baris, JSON dengan baris baru, atau base64 dari JSON tersebut.
function readServiceAccount() {
  const env = process.env;
  // Cara alternatif: tiga variabel terpisah (lebih mudah daripada menempel seluruh JSON)
  if (!env.FIREBASE_SERVICE_ACCOUNT && env.FIREBASE_PRIVATE_KEY && env.FIREBASE_CLIENT_EMAIL) {
    return { project_id: env.FIREBASE_PROJECT_ID, client_email: env.FIREBASE_CLIENT_EMAIL, private_key: String(env.FIREBASE_PRIVATE_KEY).replace(/\\n/g, '\n') };
  }
  let raw = (env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (!raw) throw new SetupError('Kredensial Firebase belum diisi di Netlify: isi FIREBASE_SERVICE_ACCOUNT (atau FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY) lalu deploy ulang.');
  raw = raw.replace(/^\uFEFF/, '').trim();
  // toleransi salah tempel: dibungkus tanda kutip (" atau ') di awal & akhir
  if (/^(["'`]).*\1$/s.test(raw)) raw = raw.slice(1, -1).trim();
  if (!raw.startsWith('{') && !raw.includes('{')) { try { raw = Buffer.from(raw, 'base64').toString('utf8').trim(); } catch { /* biarkan */ } }
  // buang teks sebelum { pertama / sesudah } terakhir (mis. sisa komentar atau nama variabel ikut tertempel)
  const a = raw.indexOf('{'); const b = raw.lastIndexOf('}');
  if (a > -1 && b > a) raw = raw.slice(a, b + 1);
  let sa;
  const attempts = [raw, raw.replace(/\r?\n/g, '\\n'), raw.replace(/\\"/g, '"')];
  for (const t of attempts) { try { sa = JSON.parse(t); if (typeof sa === 'string') sa = JSON.parse(sa); if (sa && typeof sa === 'object') break; } catch { sa = null; } }
  if (!sa) throw new SetupError('FIREBASE_SERVICE_ACCOUNT bukan JSON yang valid. Tempel ulang seluruh isi file service account (diawali { dan diakhiri }), atau pakai tiga variabel: FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY.');
  if (!sa.private_key || !sa.client_email) throw new SetupError('FIREBASE_SERVICE_ACCOUNT tidak lengkap (private_key / client_email tidak ada).');
  sa.private_key = String(sa.private_key).replace(/\\n/g, '\n');
  return sa;
}

export function app() {
  if (!admin.apps.length) admin.initializeApp({ credential: admin.credential.cert(readServiceAccount()) });
  return admin;
}
export const db = () => app().firestore();

export async function discord(embed) {
  const url = process.env.DISCORD_ORDER_WEBHOOK_URL;
  if (!url) return;
  try {
    await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'Nexora Store', embeds: [embed] }) });
  } catch (e) { console.error('discord webhook gagal', e); }
}
export const rupiah = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID');
export const handleError = (e) => {
  if (e instanceof HttpError) return json(e.status, { error: e.message });
  if (e instanceof UserError) return json(400, { error: e.message });
  console.error(e);
  const detail = e instanceof SetupError ? e.message : `${e.code ? e.code + ': ' : ''}${e.message || e}`.slice(0, 300);
  return json(500, { error: 'Server bermasalah: ' + detail });
};

// ---------- Util ----------
export const safeEq = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

// ---------- Autentikasi & izin (diverifikasi dari ID token Firebase + dokumen users, bukan dari klien) ----------
/** Mengembalikan null bila tidak ada header Authorization. Token yang ada tapi tidak valid/dicabut = 401. */
export async function authUser(e, { required = false } = {}) {
  const h = e.headers?.authorization || e.headers?.Authorization || '';
  const token = h.replace(/^Bearer /i, '').trim();
  if (!token) { if (required) throw new HttpError(401, 'Belum login'); return null; }
  const dec = await app().auth().verifyIdToken(token, true).catch(() => null);
  if (!dec) throw new HttpError(401, 'Sesi tidak valid, silakan masuk ulang');
  const s = await db().collection('users').doc(dec.uid).get();
  const profile = s.exists ? s.data() : null;
  return { uid: dec.uid, email: dec.email || '', profile, role: String(profile?.role || '').toLowerCase(), active: profile ? profile.active !== false : false, name: profile?.name || dec.email || '' };
}
export const hasPerm = (me, key) => !!me && can(me.profile, key);
export function requirePerm(me, key) { if (!hasPerm(me, key)) throw new HttpError(403, 'Kamu tidak punya izin untuk aksi ini'); }

/** Log aktivitas dari server (tidak bisa dipalsukan klien). Gagal log tidak boleh menggagalkan aksi utama. */
export async function logActivity(fs, me, action, target = '') {
  try { await fs.collection('activity').add({ actorUid: me.uid, actorName: me.name, role: me.role, action, target: String(target).slice(0, 200), ms: Date.now() }); }
  catch (er) { console.error('log aktivitas gagal', er); }
}
