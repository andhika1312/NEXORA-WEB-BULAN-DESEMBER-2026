import { db, json, UserError, HttpError, handleError, authUser } from './_lib.mjs';
import { normPhone } from '../../shared/store.js';

// Customer mengubah nama & nomor WhatsApp-nya sendiri (profil hanya bisa ditulis server).
export const handler = async (e) => {
  if (e.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  try {
    const me = await authUser(e, { required: true });
    if (me.role !== 'customer' || !me.active) throw new HttpError(403, 'Hanya untuk akun customer');
    const { name, phone } = JSON.parse(e.body || '{}');
    const patch = {};
    if (name != null) { patch.name = String(name).trim().slice(0, 80); if (!patch.name) throw new UserError('Nama wajib diisi'); }
    if (phone != null) { const p = String(phone).trim().slice(0, 30); if (p && normPhone(p).length < 10) throw new UserError('Nomor WhatsApp tidak valid'); patch.phone = p; patch.phoneNorm = p ? normPhone(p) : ''; }
    await db().collection('users').doc(me.uid).update(patch);
    return json(200, { ok: true });
  } catch (err) { return handleError(err); }
};
