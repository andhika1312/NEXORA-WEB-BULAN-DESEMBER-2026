import { randomBytes } from 'node:crypto';
import { app, db, json, UserError, HttpError, handleError, authUser, logActivity } from './_lib.mjs';
import { ROLES } from '../../shared/store.js';
import { POSITIONS, sanitizePermissions, toMap } from '../../shared/permissions.js';

const MANAGEABLE = ['devweb', 'staff', 'reseller']; // seller tidak bisa berganti peran (hapus & buat ulang)
const str = (s, n = 120) => String(s || '').trim().slice(0, n);
const checkPw = (pw) => { if (!pw || String(pw).length < 8) throw new UserError('Kata sandi minimal 8 karakter'); };

async function newSellerCode(fs) {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let i = 0; i < 8; i++) {
    const code = 'SLR-' + Array.from(randomBytes(5), (b) => A[b % A.length]).join('');
    const dup = await fs.collection('users').where('sellerCode', '==', code).limit(1).get();
    if (dup.empty) return code;
  }
  throw new Error('Gagal membuat kode seller unik');
}

// Hanya Founder. Pemilik utama (isOwner) tidak bisa dihapus, dinonaktifkan, atau diturunkan oleh siapa pun.
export const handler = async (e) => {
  if (e.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  try {
    const me = await authUser(e, { required: true });
    if (me.role !== 'devweb' || !me.active) throw new HttpError(403, 'Hanya Founder yang boleh mengelola pengguna');
    const adm = app(); const fs = db();
    const body = JSON.parse(e.body || '{}');
    const { action } = body;

    // Pemilik utama: akun Founder pertama yang mengelola pengguna (atau OWNER_EMAIL bila diisi) ditetapkan sekali, permanen.
    const own = await fs.collection('users').where('isOwner', '==', true).limit(1).get();
    let ownerUid = own.empty ? null : own.docs[0].id;
    const ownerEmail = String(process.env.OWNER_EMAIL || '').trim().toLowerCase();
    if (!ownerUid && (!ownerEmail || ownerEmail === me.email.toLowerCase())) { await fs.collection('users').doc(me.uid).update({ isOwner: true }); ownerUid = me.uid; }
    const iAmOwner = ownerUid === me.uid;
    if (action === 'claimOwner') return json(200, { ownerUid, iAmOwner });

    const target = async () => {
      const uid = str(body.uid, 128);
      if (!uid) throw new UserError('Pengguna tidak ditemukan');
      const s = await fs.collection('users').doc(uid).get();
      if (!s.exists) throw new UserError('Pengguna tidak ditemukan');
      const d = s.data();
      return { uid, d, ref: s.ref, isOwner: uid === ownerUid || d.isOwner === true };
    };
    const protect = (t, why) => { if (t.isOwner) throw new HttpError(403, `Akun Founder utama dilindungi: tidak bisa ${why}`); if (t.d.role === 'devweb' && !iAmOwner && t.uid !== me.uid) throw new HttpError(403, `Hanya Founder utama yang boleh ${why} akun Founder lain`); };

    if (action === 'create') {
      const role = body.role;
      if (!ROLES.includes(role)) throw new UserError('Peran tidak valid');
      if (role === 'devweb' && !iAmOwner) throw new HttpError(403, 'Hanya Founder utama yang boleh membuat akun Founder');
      const email = str(body.email, 200).toLowerCase(); const name = str(body.name) || email;
      if (!/^\S+@\S+\.\S+$/.test(email)) throw new UserError('Email tidak valid');
      checkPw(body.password);
      const doc = { email, name, role, active: true, createdMs: Date.now(), createdBy: me.uid };
      if (body.phone) doc.phone = str(body.phone, 30);
      if (role === 'staff') { doc.position = str(body.position, 60) || 'Staff Support'; doc.permissions = body.permissions ? sanitizePermissions(body.permissions) : toMap(POSITIONS[doc.position] || POSITIONS['Staff Support']); }
      if (role === 'seller') doc.sellerCode = await newSellerCode(fs);
      const u = await adm.auth().createUser({ email, password: String(body.password), displayName: name }).catch((er) => { throw new UserError(er.message); });
      try { await fs.collection('users').doc(u.uid).set(doc); }
      catch (er) { await adm.auth().deleteUser(u.uid).catch(() => {}); throw er; }
      await logActivity(fs, me, `Buat akun ${role}`, email);
      return json(200, { uid: u.uid, sellerCode: doc.sellerCode || null });
    }

    const t = await target();
    if (action === 'update') {
      const patch = {};
      if (body.name != null) patch.name = str(body.name) || t.d.email;
      if (body.phone != null) patch.phone = str(body.phone, 30);
      if (t.d.role === 'staff') {
        if (body.position != null) patch.position = str(body.position, 60);
        if (body.permissions != null) patch.permissions = sanitizePermissions(body.permissions);
      }
      if (patch.name) await adm.auth().updateUser(t.uid, { displayName: patch.name }).catch(() => {});
      await t.ref.update(patch);
      await logActivity(fs, me, 'Ubah data / izin akun', t.d.email);
      return json(200, { ok: true });
    }
    if (action === 'setRole') {
      const role = body.role;
      if (!MANAGEABLE.includes(role) || !MANAGEABLE.includes(t.d.role)) throw new UserError('Peran tidak valid (akun seller tidak bisa diubah perannya; hapus lalu buat ulang)');
      if (t.uid === me.uid) throw new UserError('Tidak bisa mengubah peranmu sendiri');
      protect(t, 'mengubah peran');
      if (role === 'devweb' && !iAmOwner) throw new HttpError(403, 'Hanya Founder utama yang boleh menjadikan Founder');
      const patch = { role };
      if (role === 'staff' && !t.d.permissions) { patch.position = t.d.position || 'Staff Support'; patch.permissions = toMap(POSITIONS[patch.position] || POSITIONS['Staff Support']); }
      await t.ref.update(patch);
      await adm.auth().revokeRefreshTokens(t.uid).catch(() => {});
      await logActivity(fs, me, `Ubah peran → ${role}`, t.d.email);
      return json(200, { ok: true });
    }
    if (action === 'setActive') {
      const active = body.active === true;
      if (t.uid === me.uid) throw new UserError('Tidak bisa menonaktifkan akunmu sendiri');
      if (!active) protect(t, 'menonaktifkan');
      await adm.auth().updateUser(t.uid, { disabled: !active }).catch((er) => { throw new UserError(er.message); });
      if (!active) await adm.auth().revokeRefreshTokens(t.uid).catch(() => {});
      await t.ref.update({ active });
      await logActivity(fs, me, active ? 'Aktifkan akun' : 'Nonaktifkan akun', t.d.email);
      return json(200, { ok: true });
    }
    if (action === 'setPassword') {
      checkPw(body.password);
      if (t.isOwner) throw new HttpError(403, 'Kata sandi Founder utama diubah lewat "Lupa kata sandi" Firebase, bukan dari sini');
      protect(t, 'mengatur ulang sandi');
      await adm.auth().updateUser(t.uid, { password: String(body.password) }).catch((er) => { throw new UserError(er.message); });
      await adm.auth().revokeRefreshTokens(t.uid).catch(() => {});
      await logActivity(fs, me, 'Atur ulang kata sandi', t.d.email);
      return json(200, { ok: true });
    }
    if (action === 'delete') {
      if (t.uid === me.uid) throw new UserError('Tidak bisa menghapus akunmu sendiri');
      protect(t, 'menghapus');
      await adm.auth().deleteUser(t.uid).catch(() => {});
      await t.ref.delete();
      await logActivity(fs, me, 'Hapus akun', t.d.email);
      return json(200, { ok: true });
    }
    throw new UserError('Aksi tidak dikenal');
  } catch (err) { return handleError(err); }
};
