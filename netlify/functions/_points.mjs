// Penukaran poin → hadiah. Saldo poin HANYA diubah server (dalam transaksi), tidak pernah dari browser.
import { UserError } from './_lib.mjs';

export const REDEEM_FLOW = { menunggu: ['diproses', 'selesai', 'batal'], diproses: ['selesai', 'batal'], selesai: [], batal: [] };

export async function redeemReward(fs, { uid, rewardId, phone = '', note = '', now = Date.now() }) {
  const rref = fs.collection('rewards').doc(String(rewardId));
  const uref = fs.collection('users').doc(String(uid));
  const redRef = fs.collection('redemptions').doc();
  let out;
  await fs.runTransaction(async (t) => {
    const [rs, us] = await Promise.all([t.get(rref), t.get(uref)]);
    if (!rs.exists || rs.data().active === false) throw new UserError('Hadiah tidak tersedia');
    if (!us.exists || us.data().role !== 'customer' || us.data().active === false) throw new UserError('Akun tidak valid');
    const r = rs.data(); const u = us.data(); const cost = Number(r.pointsCost) || 0;
    if (cost <= 0) throw new UserError('Hadiah belum memiliki harga poin');
    if (r.stock != null && Number(r.stock) <= 0) throw new UserError('Stok hadiah habis');
    if ((u.points || 0) < cost) throw new UserError(`Poin tidak cukup (butuh ${cost}, kamu punya ${u.points || 0})`);
    const contact = String(phone || u.phone || '').trim().slice(0, 40); const n = String(note || '').trim().slice(0, 400);
    if (!contact) throw new UserError('Nomor WhatsApp wajib diisi');
    if (r.type === 'merch' && n.length < 8) throw new UserError('Isi alamat pengiriman lengkap untuk merchandise');
    const bal = (u.points || 0) - cost;
    t.update(uref, { points: bal });
    if (r.stock != null) t.update(rref, { stock: Number(r.stock) - 1 });
    t.set(redRef, { uid, userName: u.name, email: u.email, phone: contact, note: n, rewardId: String(rewardId), rewardName: r.name, rewardType: r.type || 'item', cost, status: 'menunggu', createdMs: now, updatedAt: now });
    t.set(fs.collection('pointLedger').doc(), { uid, type: 'redeem', points: -cost, redemptionId: redRef.id, label: r.name, balanceAfter: bal, ms: now });
    out = { id: redRef.id, balance: bal, rewardName: r.name, cost, userName: u.name, phone: contact, note: n, type: r.type || 'item' };
  });
  return out;
}

/** Ubah status penukaran. 'batal' mengembalikan poin & stok hadiah (idempoten karena batal adalah status akhir). */
export async function setRedemptionStatus(fs, id, status, now = Date.now()) {
  let out;
  await fs.runTransaction(async (t) => {
    const ref = fs.collection('redemptions').doc(String(id));
    const rs = await t.get(ref);
    if (!rs.exists) throw new UserError('Penukaran tidak ditemukan');
    const d = rs.data();
    if (!(REDEEM_FLOW[d.status] || []).includes(status)) throw new UserError(`Status "${d.status}" tidak bisa diubah ke "${status}"`);
    let us = null; let rws = null; let uref; let rref;
    if (status === 'batal') { uref = fs.collection('users').doc(d.uid); rref = fs.collection('rewards').doc(d.rewardId); [us, rws] = await Promise.all([t.get(uref), t.get(rref)]); }
    if (status === 'batal') {
      if (us.exists) { const bal = (us.data().points || 0) + d.cost; t.update(uref, { points: bal }); t.set(fs.collection('pointLedger').doc(), { uid: d.uid, type: 'refund', points: d.cost, redemptionId: String(id), label: d.rewardName, balanceAfter: bal, ms: now }); }
      if (rws.exists && rws.data().stock != null) t.update(rref, { stock: Number(rws.data().stock) + 1 });
    }
    t.update(ref, { status, updatedAt: now });
    out = { ...d, status };
  });
  return out;
}
