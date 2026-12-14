import { db, json, UserError, HttpError, handleError, authUser, hasPerm, logActivity } from './_lib.mjs';
import { setRedemptionStatus } from './_points.mjs';

export const handler = async (e) => {
  if (e.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  try {
    const me = await authUser(e, { required: true });
    if (!me.active || !hasPerm(me, 'rewards.manage')) throw new HttpError(403, 'Kamu tidak punya izin mengelola penukaran poin');
    const { id, status } = JSON.parse(e.body || '{}');
    if (!id || !status) throw new UserError('Data tidak lengkap');
    const d = await setRedemptionStatus(db(), id, status);
    await logActivity(db(), me, `Penukaran poin → ${status}`, `${d.rewardName} / ${d.userName}`);
    return json(200, { ok: true });
  } catch (err) { return handleError(err); }
};
