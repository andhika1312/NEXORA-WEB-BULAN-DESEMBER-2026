import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Info } from 'lucide-react';
import { useStore, usePricer } from '../data';
import { useAuth } from '../auth';
import { isSoldOut } from '../../shared/store.js';
import { api, btn, btn2, card, Field, inputCls, Kicker } from '../lib/util';
import Steps, { FILE_STEPS, REG_STEPS } from '../components/Steps';
import Summary from '../components/Summary';

export default function Checkout() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const { products, ready, settings } = useStore();
  const price = usePricer();
  const { user } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: ['seller', 'customer'].includes(user?.role) ? user.name : '', wa: user?.phone || '', email: ['seller', 'customer'].includes(user?.role) ? user.email : '', discord: '', note: '' });
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const p = products.find((x) => x.id === id);
  if (!p) return <div className="p-10 text-center text-sm text-slate-400">{ready ? 'Produk tidak ditemukan.' : 'Memuat…'}</div>;

  const isFile = p.type === 'file';
  const vi = Number(sp.get('v')) || 0;
  const qty = isFile ? 1 : Math.max(1, Number(sp.get('q')) || 1);
  const { base, final, discount, tier } = price(p, vi);
  const sold = isSoldOut(p) || p.active === false;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (sold) return setErr('Produk ini sedang tidak tersedia.');
    if (!agree) return setErr('Centang persetujuan terlebih dahulu.');
    setBusy(true);
    try {
      // Hanya ID produk, varian, jumlah & data pembeli yang dikirim. Harga dihitung server dari identitas (token) yang diverifikasi.
      const token = ['seller', 'customer'].includes(user?.role) ? await user.getToken() : undefined;
      const r = await api('create-order', { productId: p.id, variantIndex: vi, qty, buyer: f }, token);
      const ids = JSON.parse(localStorage.getItem('nx_orders') || '[]');
      localStorage.setItem('nx_orders', JSON.stringify([...ids, r.orderId]));
      localStorage.setItem('nx_tok_' + r.orderId, r.token);
      nav(`/bayar/${r.orderId}`);
    } catch (er) { setErr(er.message); setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <Kicker>Checkout / {isFile ? 'File digital' : 'Layanan reguler'}</Kicker>
        <h1 className="mt-1 text-2xl font-extrabold">{isFile ? 'Aset kreatif untuk proyek berikutnya.' : 'Satu langkah lebih dekat.'}</h1>
        <p className="mt-1 text-xs text-slate-400">{isFile ? `Lengkapi data diri untuk membeli ${p.name}. Setelah pembayaran dikonfirmasi admin, file tersedia di halaman pesananmu.` : 'Lengkapi data pembeli agar layananmu dapat diproses dengan tepat.'}</p>
      </div>
      <Steps steps={isFile ? FILE_STEPS : REG_STEPS} current={0} />
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_300px]">
        <div className={card}>
          <h3 className="font-bold">{isFile ? 'Data diri pembeli' : 'Data pembeli'}</h3>
          <div className="mt-4 flex gap-2.5 rounded-xl bg-primary-50 p-3.5 text-[11px] text-primary-700">
            <Info size={15} className="mt-0.5 shrink-0" />
            <div><b>{isFile ? 'File terbuka setelah pembayaran dikonfirmasi' : 'Pesanan dikirim secara digital'}</b><br />{isFile ? 'Setelah admin mengonfirmasi pembayaranmu, tautan unduhan muncul di halaman pesananmu. Tidak ada pengiriman fisik.' : 'Gunakan email aktif. Informasi aktivasi akan dikirim ke email ini.'}</div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Nama lengkap *"><input required className={inputCls} value={f.name} onChange={set('name')} /></Field>
            {isFile
              ? <Field label="Email aktif *"><input required type="email" className={inputCls} value={f.email} onChange={set('email')} /></Field>
              : <Field label="Nomor WhatsApp *"><input required inputMode="tel" placeholder="08xx xxxx xxxx" className={inputCls} value={f.wa} onChange={set('wa')} /></Field>}
            {isFile
              ? <Field label="Nomor WhatsApp (opsional)"><input inputMode="tel" className={inputCls} value={f.wa} onChange={set('wa')} /></Field>
              : <Field className="sm:col-span-2" label="Email akun / email aktivasi *" hint="Pastikan email ini sudah terdaftar di layanan terkait."><input required type="email" className={inputCls} value={f.email} onChange={set('email')} /></Field>}
            {!isFile && <Field className="sm:col-span-2" label="Catatan pesanan (opsional)"><input className={inputCls} value={f.note} onChange={set('note')} /></Field>}
          </div>
          <label className="mt-4 flex items-start gap-2 text-[11px] text-slate-500">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 accent-primary-600" />
            {isFile ? 'Saya memahami lisensi personal. File tidak boleh dijual ulang atau dibagikan kembali.' : 'Saya telah membaca detail produk dan menyetujui syarat layanan serta kebijakan privasi Nexora Store.'}
          </label>
          {user?.role === 'customer' && settings.pointsEnabled !== false && <div className="mt-4 rounded-lg bg-amber-50 p-3 text-xs font-semibold text-amber-700">⭐ Kamu akan mendapat ±{Math.floor(final * qty / (Number(settings.pointsRate) > 0 ? Number(settings.pointsRate) : 1000))} poin setelah pembayaran diverifikasi.</div>}
          {!user && settings.pointsEnabled !== false && <div className="mt-4 rounded-lg bg-primary-50 p-3 text-xs text-primary-700">Mau dapat poin & riwayat invoice? <Link className="font-bold underline" to={`/masuk?next=${encodeURIComponent(location.pathname + location.search)}`}>Masuk / daftar dulu</Link> (gratis). Tetap bisa beli tanpa akun.</div>}
          {sold && <div className="mt-4 rounded-lg bg-rose-50 p-3 text-xs font-semibold text-rose-600">Produk ini sedang tidak tersedia (stok habis).</div>}
          {err && <div className="mt-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600">{err}</div>}
        </div>
        <Summary name={p.name} icon={p.icon} sub={`${p.variants?.[vi]?.label ? p.variants[vi].label + ' • ' : ''}${isFile ? 'File digital' : 'Layanan digital'}${qty > 1 ? ` ×${qty}` : ''}`}
          base={base * qty} discount={(base - final) * qty} discountPct={discount} total={final * qty}
          tier={tier} note={isFile ? 'File tersedia otomatis setelah pembayaran dikonfirmasi.' : 'Aktivasi layanan diproses setelah pembayaran dikonfirmasi.'} />
      </div>
      <div className="flex justify-between">
        <Link to={`/produk/${p.id}`} className={btn2}>← Kembali ke produk</Link>
        <button disabled={busy || sold} className={btn}>{busy ? 'Memproses…' : 'Kirim pesanan'} <ArrowRight size={14} /></button>
      </div>
    </form>
  );
}
