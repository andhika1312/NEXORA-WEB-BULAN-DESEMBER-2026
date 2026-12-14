import { useEffect, useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { Plus } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../auth';
import { useStore } from '../data';
import { btn, btn2, card, Field, inputCls } from '../lib/util';
import { PageHead } from './hooks';

const LABEL = { functions: 'Netlify Functions aktif', kredensial: 'Kredensial Firebase (server)', firestore: 'Koneksi Firestore dari server', webhookDiset: 'URL webhook Discord terisi', discordTes: 'Tes kirim ke Discord' };

export default function Settings() {
  const { settings } = useStore();
  const { user } = useAuth();
  const [s, setS] = useState({ waNumber: '', discordInvite: '', discordTicketUrl: '', qrisUrl: '', payInfo: '', banners: [] });
  const [msg, setMsg] = useState('');
  useEffect(() => setS({ waNumber: '', discordInvite: '', discordTicketUrl: '', qrisUrl: '', payInfo: '', banners: [], ...settings }), [settings]);

  const save = async () => {
    setMsg('');
    try { await setDoc(doc(db, 'settings', 'store'), { ...s, banners: s.banners.filter((b) => b.title) }); setMsg('Tersimpan.'); } catch (e) { setMsg(e.message); }
  };
  const bn = (i, k) => (e) => setS({ ...s, banners: s.banners.map((b, j) => (j === i ? { ...b, [k]: e.target.value } : b)) });
  const [diag, setDiag] = useState(null);
  const [diagBusy, setDiagBusy] = useState(false);
  const runDiag = async (discord) => {
    setDiagBusy(true);
    try {
      const r = await fetch('/.netlify/functions/health', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (await user.getToken()) }, body: JSON.stringify({ discord }) });
      setDiag(await r.json());
    } catch { setDiag({ functions: 'GAGAL: Functions tidak ditemukan. Deploy lewat Git / netlify dev (bukan drag-drop dist / npm run dev).' }); }
    setDiagBusy(false);
  };

  return (
    <div className="space-y-5">
      <PageHead kicker="Workspace / Pengaturan" title="Detail kecil. Toko lebih baik." sub="Kontak admin, banner beranda, dan pengguna dashboard." />
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-bold">Cek sistem</h3><p className="text-[11px] text-slate-400">Pastikan server, Firebase, dan webhook Discord siap sebelum toko dibuka.</p></div>
          <div className="flex gap-2"><button className={btn2} disabled={diagBusy} onClick={() => runDiag(false)}>{diagBusy ? 'Memeriksa…' : 'Cek koneksi'}</button><button className={btn2} disabled={diagBusy} onClick={() => runDiag(true)}>Kirim tes Discord</button></div></div>
        {diag && <ul className="mt-3 space-y-1.5 text-xs">{Object.entries(diag).map(([k, v]) => { const good = v === true || String(v).startsWith('ok'); return <li key={k} className="flex gap-2"><span className={good ? 'text-emerald-600' : 'text-rose-600'}>{good ? '✓' : '✗'}</span><span><b>{LABEL[k] || k}</b>{v !== true && v !== false ? ` — ${v}` : v === false ? ' — belum' : ''}</span></li>; })}</ul>}
      </div>
      <div className={card}>
        <h3 className="font-bold">Pembayaran manual</h3><p className="text-[11px] text-slate-400">Pembayaran dikonfirmasi manual: data pesanan masuk log Discord, pembeli diarahkan ke ticket Discord / WhatsApp, admin menekan <b>Konfirmasi pembayaran</b> di Transaksi.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Tautan ticket Discord" hint="Link channel/ticket (kosong = pakai tautan Discord di bawah)"><input className={inputCls} value={s.discordTicketUrl} onChange={(e) => setS({ ...s, discordTicketUrl: e.target.value })} /></Field>
          <Field label="URL gambar QRIS (opsional)"><input className={inputCls} value={s.qrisUrl} onChange={(e) => setS({ ...s, qrisUrl: e.target.value })} /></Field>
          <Field label="Info pembayaran (opsional)" hint="Mis. nomor rekening / e-wallet"><textarea rows={2} className={inputCls} value={s.payInfo} onChange={(e) => setS({ ...s, payInfo: e.target.value })} /></Field>
        </div>
      </div>
      <div className={card}>
        <h3 className="font-bold">Kontak admin</h3><p className="text-[11px] text-slate-400">Dipakai pada halaman tujuan QR (pilihan WhatsApp / Discord) dan tombol bantuan.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Nomor WhatsApp admin" hint="Format internasional tanpa +, mis. 6281234567890"><input className={inputCls} value={s.waNumber} onChange={(e) => setS({ ...s, waNumber: e.target.value })} /></Field>
          <Field label="Tautan Discord admin / server" hint="Link invite atau profil, mis. https://discord.gg/xxxx"><input className={inputCls} value={s.discordInvite} onChange={(e) => setS({ ...s, discordInvite: e.target.value })} /></Field>
        </div>
      </div>
      <div className={card}>
        <div className="flex items-center justify-between"><div><h3 className="font-bold">Banner beranda</h3><p className="text-[11px] text-slate-400">Jika lebih dari satu, banner berganti otomatis. Kosong = banner bawaan.</p></div>
          <button className={btn2} onClick={() => setS({ ...s, banners: [...s.banners, { title: '', subtitle: '', cta: 'Jelajahi', link: '/katalog', image: '' }] })}><Plus size={14} /> Banner</button></div>
        <div className="mt-3 space-y-4">{s.banners.map((b, i) => (
          <div key={i} className="grid gap-3 rounded-xl bg-primary-50 p-3 sm:grid-cols-2">
            <Field label="Judul"><input className={inputCls} value={b.title} onChange={bn(i, 'title')} /></Field>
            <Field label="Label tombol"><input className={inputCls} value={b.cta} onChange={bn(i, 'cta')} /></Field>
            <Field label="Deskripsi" className="sm:col-span-2"><input className={inputCls} value={b.subtitle} onChange={bn(i, 'subtitle')} /></Field>
            <Field label="Tujuan tombol"><input className={inputCls} value={b.link} onChange={bn(i, 'link')} /></Field>
            <Field label="URL gambar (opsional)"><input className={inputCls} value={b.image} onChange={bn(i, 'image')} /></Field>
            <button className="text-left text-[11px] text-rose-500" onClick={() => setS({ ...s, banners: s.banners.filter((_, j) => j !== i) })}>Hapus banner</button>
          </div>))}</div>
      </div>
      <div className="flex items-center gap-3"><button className={btn} onClick={save}>Simpan pengaturan</button>{msg && <span className="text-xs text-slate-500">{msg}</span>}</div>

      <div className={card}>
        <h3 className="font-bold">Pengguna & seller</h3>
        <p className="mt-1 text-[11px] text-slate-400">Akun Team, pemroses pesanan, dan seller kini dikelola di menu <b>Tim & akses</b> dan <b>Seller</b>.</p>
      </div>
    </div>
  );
}
