import { db, discord, json, HttpError, handleError, authUser } from './_lib.mjs';
import { redeemReward } from './_points.mjs';

export const handler = async (e) => {
  if (e.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  try {
    const me = await authUser(e, { required: true });
    if (me.role !== 'customer' || !me.active) throw new HttpError(403, 'Hanya customer yang bisa menukar poin');
    const { rewardId, phone, note } = JSON.parse(e.body || '{}');
    const r = await redeemReward(db(), { uid: me.uid, rewardId, phone, note });
    await discord({ title: '🎁 Penukaran poin baru', color: 0xa855f7, fields: [
      { name: 'Hadiah', value: r.rewardName, inline: true }, { name: 'Poin dipakai', value: String(r.cost), inline: true }, { name: 'Jenis', value: r.type === 'merch' ? 'Merchandise' : 'Item', inline: true },
      { name: 'Customer', value: `${r.userName} (${me.email})`, inline: false }, { name: 'WhatsApp', value: r.phone, inline: true }, { name: 'Alamat / catatan', value: r.note || '-', inline: false },
      { name: 'Selanjutnya', value: 'Proses di dashboard → Poin & hadiah → Penukaran.', inline: false }], timestamp: new Date().toISOString() });
    return json(200, { ok: true, id: r.id, balance: r.balance });
  } catch (err) { return handleError(err); }
};
