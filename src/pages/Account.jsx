import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { Gift, LogOut, Receipt, ShoppingBag, Star, UserRound } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../auth';
import { useStore } from '../data';
import { useToast } from '../components/Toast';
import { api, Badge, btn, btn2, card, Field, fmtDate, inputCls, Kicker, rp, STATUS } from '../lib/util';
import { DEFAULT_POINT_RATE, invoiceNo } from '../../shared/store.js';
import { Modal } from '../admin/hooks';

const PAID = ['dibayar', 'siap_diunduh', 'selesai'];
const RSTATUS = { menunggu: ['Menunggu diproses', 'amber'], diproses: ['Diproses', 'blue'], selesai: ['Selesai', 'green'], batal: ['Dibatalkan (poin kembali)', 'red'] };

// profil live (poin selalu terbaru). Hanya baca; poin hanya bisa diubah server.
function useMe(uid) { const [me, setMe] = useState(null); useEffect(() => onSnapshot(doc(db, 'users', uid), (s) => setMe(s.data() || {}), () => setMe({})), [uid]); return me; }
function useMine(col, uid) {
  const [rows, setRows] = useState(null);
  useEffect(() => onSnapshot(query(collection(db, col), where(col === 'orders' ? 'buyerUid' : 'uid', '==', uid), limit(300)), (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdMs || b.ms) - (a.createdMs || a.ms))), () => setRows([])), [col, uid]);
  return rows;
}

export function AccountShell() {
  const { user, loading } = useAuth();
  const loc = useLocation();
  const me = useMe(user?.uid || '_');
  if (loading) return <div className="p-10 text-center text-sm text-slate-400">Memuat…</div>;
  if (!user) return <Navigate to={`/masuk?next=${encodeURIComponent(loc.pathname)}`} replace />;
  if (user.role === 'seller') return <Navigate to="/seller" replace />;
  if (user.role !== 'customer') return <Navigate to="/admin" replace />;
  const tabs = [['/akun', 'Ringkasan', Star, true], ['/akun/riwayat', 'Riwayat transaksi', Receipt], ['/akun/poin', 'Tukar poin', Gift], ['/akun/profil', 'Profil', UserRound]];
  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-gradient-to-br from-primary-600 to-primary-500 p-5 text-white">
        <div className="text-xs opacity-80">Halo, {user.name}</div>
        <div className="mt-1 flex items-end gap-2"><span className="text-4xl font-black">{(me?.points ?? 0).toLocaleString('id-ID')}</span><span className="pb-1 text-sm font-semibold opacity-90">poin Nexora</span></div>
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4">{tabs.map(([to, l, I, end]) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold ${isActive ? 'bg-primary-600 text-white' : 'bg-white text-slate-500'}`}><I size={14} />{l}</NavLink>)}</div>
      <Outlet context={{ me: me || {} }} />
    </div>
  );
}

const Stat = ({ label, value, sub }) => (<div className={card}><div className="text-[11px] text-slate-400">{label}</div><div className="mt-1 text-xl font-extrabold">{value}</div>{sub && <div className="text-[10px] text-slate-400">{sub}</div>}</div>);

function InvoiceCard({ o }) {
  const paid = PAID.includes(o.status);
  return (
    <div className={card}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><div className="text-[11px] font-bold tracking-wide text-primary-600">{paid ? invoiceNo(o) : `Pesanan ${o.code}`}</div><div className="text-[10px] text-slate-400">{fmtDate(o.createdMs)}</div></div>
        <Badge s={o.status} />
      </div>
      <div className="mt-3 text-xs"><span className="text-slate-400">Nama:</span> <b>{o.buyer?.name}</b></div>
      <div className="mt-1 flex items-start justify-between gap-3 rounded-lg bg-primary-50/60 p-3 text-xs"><div><div className="font-semibold">{o.product.name}{o.product.variantLabel ? ` — ${o.product.variantLabel}` : ''}</div><div className="text-slate-400">{o.qty} × {rp(o.product.unitPrice)}{o.discountPercent ? ` (diskon ${o.discountPercent}%)` : ''}</div></div><b className="shrink-0">{rp(o.total)}</b></div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold text-amber-600">{o.pointsEarned > 0 ? `+${o.pointsEarned} poin` : paid ? '' : 'Poin cair setelah diverifikasi'}</span>
        <span className="flex gap-4 font-semibold text-primary-600">{paid && <Link to={`/invoice/${o.id}`}>Lihat invoice</Link>}<Link to={`/bayar/${o.id}`}>{o.status === 'menunggu_bayar' ? 'Konfirmasi bayar' : o.type === 'file' && paid ? 'Unduh file' : 'Detail'}</Link></span>
      </div>
    </div>
  );
}

export function AccountHome() {
  const { user } = useAuth(); const { me } = useOutletContext();
  const rows = useMine('orders', user.uid); const { settings } = useStore();
  const paid = (rows || []).filter((o) => PAID.includes(o.status));
  const rate = Number(settings.pointsRate) > 0 ? Number(settings.pointsRate) : DEFAULT_POINT_RATE;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Poin saat ini" value={(me.points || 0).toLocaleString('id-ID')} /><Stat label="Transaksi terverifikasi" value={paid.length} /><Stat label="Total belanja" value={rp(paid.reduce((n, o) => n + o.total, 0))} /><Stat label="Pesanan menunggu" value={(rows || []).filter((o) => o.status === 'menunggu_bayar').length} />
      </div>
      <div className="rounded-xl bg-primary-50 p-3.5 text-xs text-primary-700">{settings.pointsEnabled === false ? 'Program poin sedang tidak aktif.' : <>Dapatkan <b>1 poin setiap belanja {rp(rate)}</b> — otomatis masuk setelah pembayaranmu diverifikasi admin.</>}</div>
      <div className="flex items-center justify-between"><h3 className="font-bold">Transaksi terbaru</h3><Link to="/akun/riwayat" className="text-[11px] font-semibold text-primary-600">Riwayat transaksi →</Link></div>
      {rows === null ? <div className="text-sm text-slate-400">Memuat…</div> : rows.length === 0 ? <div className={`${card} text-center text-xs text-slate-400`}>Belum ada transaksi. <Link to="/katalog" className="font-semibold text-primary-600">Mulai belanja →</Link></div> : rows.slice(0, 3).map((o) => <InvoiceCard key={o.id} o={o} />)}
    </div>
  );
}

export function AccountOrders() {
  const { user } = useAuth();
  const rows = useMine('orders', user.uid);
  const [f, setF] = useState('');
  const sum = useMemo(() => { const p = (rows || []).filter((o) => PAID.includes(o.status)); return { n: p.length, total: p.reduce((a, o) => a + o.total, 0), pts: p.reduce((a, o) => a + (o.pointsEarned || 0), 0) }; }, [rows]);
  const list = (rows || []).filter((o) => !f || (f === 'ok' ? PAID.includes(o.status) : f === 'wait' ? o.status === 'menunggu_bayar' : o.status === 'batal'));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3"><Stat label="Total transaksi" value={rp(sum.total)} sub="yang terverifikasi" /><Stat label="Jumlah invoice" value={sum.n} /><Stat label="Poin didapat" value={sum.pts.toLocaleString('id-ID')} /></div>
      <div className="flex gap-2 overflow-x-auto">{[['', 'Semua'], ['ok', 'Terverifikasi'], ['wait', 'Menunggu'], ['x', 'Dibatalkan']].map(([k, l]) => <button key={k} onClick={() => setF(k)} className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold ${f === k ? 'bg-primary-600 text-white' : 'bg-white text-slate-500'}`}>{l}</button>)}</div>
      {rows === null ? <div className="text-sm text-slate-400">Memuat…</div> : !list.length ? <div className={`${card} text-center text-xs text-slate-400`}>Tidak ada transaksi.</div> : <div className="grid gap-3 md:grid-cols-2">{list.map((o) => <InvoiceCard key={o.id} o={o} />)}</div>}
    </div>
  );
}

export function AccountPoints() {
  const { user } = useAuth(); const { me } = useOutletContext(); const toast = useToast();
  const [rewards, setRewards] = useState(null);
  const ledger = useMine('pointLedger', user.uid); const reds = useMine('redemptions', user.uid);
  const [pick, setPick] = useState(null); const [form, setForm] = useState({ phone: '', note: '' }); const [busy, setBusy] = useState(false);
  useEffect(() => onSnapshot(collection(db, 'rewards'), (s) => setRewards(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.active !== false).sort((a, b) => a.pointsCost - b.pointsCost)), () => setRewards([])), []);
  const redeem = async () => {
    setBusy(true);
    try { await api('redeem-reward', { rewardId: pick.id, ...form }, await user.getToken()); toast('Berhasil! Admin akan memproses hadiahmu.'); setPick(null); }
    catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };
  return (
    <div className="space-y-5">
      <div><h3 className="font-bold">Hadiah & merchandise</h3><p className="text-[11px] text-slate-400">Tukar poinmu dengan item atau merchandise spesial Nexora.</p></div>
      {rewards === null ? <div className="text-sm text-slate-400">Memuat…</div> : !rewards.length ? <div className={`${card} text-center text-xs text-slate-400`}>Belum ada hadiah. Pantau terus!</div> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rewards.map((r) => {
          const out = r.stock != null && r.stock <= 0; const can = (me.points || 0) >= r.pointsCost && !out;
          return (<div key={r.id} className={`${card} flex flex-col !p-3`}>
            <div className="relative h-32 overflow-hidden rounded-xl bg-primary-50">{r.image ? <img src={r.image} alt={r.name} loading="lazy" className={`h-full w-full object-cover ${out ? 'opacity-50' : ''}`} /> : <div className="flex h-full items-center justify-center text-primary-500"><Gift size={32} /></div>}{out && <span className="absolute inset-0 flex items-center justify-center bg-slate-900/35 text-xs font-black tracking-widest text-white">STOK HABIS</span>}</div>
            <div className="mt-2 text-sm font-semibold">{r.name}</div>{r.description && <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-400">{r.description}</p>}
            <div className="mt-auto flex items-center justify-between pt-3"><span className="font-extrabold text-amber-600">{r.pointsCost.toLocaleString('id-ID')} poin</span>
              <button disabled={!can} className={`${btn} !px-3 !py-2 !text-[11px]`} onClick={() => { setForm({ phone: me.phone || '', note: '' }); setPick(r); }}>{out ? 'Habis' : can ? 'Tukar' : 'Poin kurang'}</button></div>
            {r.stock != null && !out && <div className="mt-1 text-[10px] text-slate-400">Sisa {r.stock}</div>}
          </div>);
        })}</div>)}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className={card}><h3 className="font-bold">Penukaran saya</h3><ul className="mt-3 divide-y divide-slate-50 text-xs">{(reds || []).map((r) => <li key={r.id} className="flex items-center justify-between gap-3 py-2.5"><span><b>{r.rewardName}</b><span className="block text-[10px] text-slate-400">{fmtDate(r.createdMs)} • {r.cost} poin</span></span><Badge tone={RSTATUS[r.status]?.[1]}>{RSTATUS[r.status]?.[0]}</Badge></li>)}</ul>{!(reds || []).length && <div className="py-6 text-center text-xs text-slate-400">Belum ada penukaran.</div>}</div>
        <div className={card}><h3 className="font-bold">Riwayat poin</h3><ul className="mt-3 divide-y divide-slate-50 text-xs">{(ledger || []).slice(0, 30).map((l) => <li key={l.id} className="flex items-center justify-between gap-3 py-2.5"><span><b>{{ earn: 'Belanja', revoke: 'Pesanan dibatalkan', redeem: 'Tukar poin', refund: 'Penukaran dibatalkan' }[l.type] || l.type}</b><span className="block text-[10px] text-slate-400">{l.code || l.label} • {fmtDate(l.ms)}</span></span><b className={l.points >= 0 ? 'text-emerald-600' : 'text-rose-500'}>{l.points > 0 ? '+' : ''}{l.points}</b></li>)}</ul>{!(ledger || []).length && <div className="py-6 text-center text-xs text-slate-400">Belum ada riwayat poin.</div>}</div>
      </div>
      {pick && <Modal title={`Tukar: ${pick.name}`} onClose={() => setPick(null)}>
        <p className="text-xs text-slate-500">Biaya <b>{pick.pointsCost} poin</b>. Saldo setelah ditukar: <b>{(me.points || 0) - pick.pointsCost}</b>.</p>
        <div className="mt-3 space-y-3"><Field label="Nomor WhatsApp"><input inputMode="tel" className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label={pick.type === 'merch' ? 'Alamat pengiriman lengkap *' : 'Catatan (opsional)'}><textarea rows={3} className={inputCls} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
          <button disabled={busy} className={`${btn} w-full`} onClick={redeem}>{busy ? 'Memproses…' : 'Konfirmasi tukar poin'}</button></div></Modal>}
    </div>
  );
}

export function AccountProfile() {
  const { user, logout, resetPassword } = useAuth(); const { me } = useOutletContext(); const toast = useToast();
  const [f, setF] = useState(null);
  useEffect(() => { if (me && f === null && me.email) setF({ name: me.name || '', phone: me.phone || '' }); }, [me]); // eslint-disable-line
  const save = async (e) => { e.preventDefault(); try { await api('update-profile', f, await user.getToken()); toast('Profil disimpan'); } catch (er) { toast(er.message, 'error'); } };
  if (!f) return <div className="text-sm text-slate-400">Memuat…</div>;
  return (
    <div className="mx-auto max-w-lg space-y-4">
      <form onSubmit={save} className={`${card} space-y-3`}>
        <Field label="Email"><input disabled className={inputCls} value={user.email} /></Field>
        <Field label="Nama"><input required className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Nomor WhatsApp" hint="Dipakai untuk reset sandi lewat WhatsApp & konfirmasi pesanan"><input inputMode="tel" className={inputCls} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <button className={`${btn} w-full`}>Simpan</button>
      </form>
      <div className={`${card} grid gap-2`}>
        <button className={btn2} onClick={() => resetPassword(user.email).then(() => toast('Tautan ubah kata sandi dikirim ke emailmu')).catch((e) => toast(e.message, 'error'))}>Ubah kata sandi (kirim tautan ke email)</button>
        <button className={`${btn} !bg-rose-600 hover:!bg-rose-700`} onClick={logout}><LogOut size={14} /> Keluar</button>
      </div>
    </div>
  );
}
