import { app, db, json } from './_lib.mjs';

const hint = (e) => {
  const m = `${e.code || ''} ${e.message || e}`;
  if (/NOT_FOUND|^5 /.test(m)) return 'Database Firestore belum dibuat (Firebase Console > Firestore Database > Create database).';
  if (/PERMISSION_DENIED|^7 |has not been used|disabled/i.test(m)) return 'Cloud Firestore API belum aktif / service account tidak punya izin untuk project ini.';
  if (/invalid_grant|DECODER|private key|PEM/i.test(m)) return 'Private key tidak valid. Generate ulang service account & tempel utuh.';
  return m.slice(0, 200);
};

// GET atau POST /.netlify/functions/health  → cek konfigurasi server.
// POST {discord:true} + Authorization: Bearer <token devweb> → kirim pesan tes ke Discord.
export const handler = async (e) => {
  let body = {}; try { body = JSON.parse(e.body || '{}'); } catch { /* kosong */ }
  const out = { functions: 'ok', webhookDiset: !!process.env.DISCORD_ORDER_WEBHOOK_URL };
  try { app(); out.kredensial = 'ok'; } catch (er) { out.kredensial = 'GAGAL: ' + er.message; return json(200, out); }
  try { await db().collection('meta').doc('ping').get(); out.firestore = 'ok'; } catch (er) { out.firestore = 'GAGAL: ' + hint(er); }

  if (body.discord) {
    try {
      const token = (e.headers?.authorization || '').replace(/^Bearer /i, '');
      const me = await app().auth().verifyIdToken(token);
      const prof = await db().collection('users').doc(me.uid).get();
      if (!prof.exists || String(prof.data().role).toLowerCase() !== 'devweb') throw new Error('hanya devweb');
      if (!process.env.DISCORD_ORDER_WEBHOOK_URL) { out.discordTes = 'GAGAL: DISCORD_ORDER_WEBHOOK_URL belum diisi'; }
      else {
        const r = await fetch(process.env.DISCORD_ORDER_WEBHOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'Nexora Store', content: '✅ Tes webhook Nexora Store berhasil.' }) });
        out.discordTes = r.ok ? 'ok (cek channel Discord)' : `GAGAL: Discord membalas HTTP ${r.status} — periksa URL webhook`;
      }
    } catch (er) { out.discordTes = 'GAGAL: ' + er.message; }
  }
  return json(200, out);
};
