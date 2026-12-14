import { app, db, json, UserError, handleError } from './_lib.mjs';
import { findCustomer, checkCode } from './_reset.mjs';

export const handler = async (e) => {
  if (e.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  try {
    const { identifier, code, password } = JSON.parse(e.body || '{}');
    if (!password || String(password).length < 8) throw new UserError('Kata sandi minimal 8 karakter');
    const fs = db();
    const u = await findCustomer(fs, identifier);
    if (!u || !(await checkCode(fs, u.uid, code))) throw new UserError('Kode salah atau sudah kedaluwarsa');
    await app().auth().updateUser(u.uid, { password: String(password) });
    await app().auth().revokeRefreshTokens(u.uid).catch(() => {});
    return json(200, { ok: true });
  } catch (err) { return handleError(err); }
};
