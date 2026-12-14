import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { LayoutGrid, LogOut, Package, ReceiptText, UserRound } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../auth';
import { useStore, usePricer } from '../data';
import { useToast } from '../components/Toast';
import { Logo } from '../components/Shell';
import { InstallButton } from '../pwa';
import { isSoldOut } from '../../shared/store.js';
import { Badge, btn, btn2, card, fmtDate, inputCls, rp, STATUS } from '../lib/util';
import { DataList, Empty, PageHead, Spinner, Stat } from '../admin/hooks';
import { isPaid, series } from '../admin/analytics';
import ProductVisual from '../components/ProductVisual';

const NAV = [['/seller', 'Ringkasan', LayoutGrid, true], ['/seller/produk', 'Produk', Package], ['/seller/riwayat', 'Riwayat', ReceiptText], ['/seller/profil', 'Profil', UserRound]];

// hanya pesanan milik seller ini (Firestore Rules menolak query lain)
function useMyOrders(uid) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => onSnapshot(query(collection(db, 'orders'), where('buyerUid', '==', uid), limit(500)),
    (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.createdMs - a.createdMs)), (e) => { setErr(e.message); setRows([]); }), [uid]);
  return { rows, err };
}

export function SellerShell() {
  const { user, loading, logout } = useAuth();
  const loc = useLocation();
  useEffect(() => window.scrollTo(0, 0), [loc.pathname]);
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/seller/masuk" replace />;
  if (user.role !== 'seller' || !user.active) return <Navigate to="/seller/masuk" replace />;
  const link = ({ isActive }) => `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-medium ${isActive ? 'bg-primary-100 text-primary-600' : 'text-slate-500 hover:bg-slate-50'}`;
  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen w-[230px] shrink-0 flex-col border-r border-slate-100 bg-white p-4 lg:flex">
        <Logo sub="DASHBOARD SELLER" to="/seller" />
        <nav className="mt-6 space-y-1">{NAV.map(([to, l, I, end]) => <NavLink key={to} to={to} end={end} className={link}><I size={15} />{l}</NavLink>)}</nav>
        <div className="mt-6 rounded-xl bg-primary-50 p-3.5 text-[11px]"><b className="text-xs">{user.name}</b><div className="mt-0.5 font-mono text-slate-500">{user.sellerCode}</div><Link to="/katalog" className="mt-2 inline-block font-semibold text-primary-600">Belanja katalog ↗</Link></div>
        <InstallButton className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-primary-200 px-3 py-2.5 text-xs font-semibold text-primary-600" />
        <button onClick={logout} className="mt-auto flex items-center gap-2 pt-6 text-xs text-slate-400 hover:text-rose-500"><LogOut size={13} /> Keluar</button>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-100 bg-white/95 px-4 py-3 backdrop-blur safe-t lg:hidden">
          <img src="/logo.png" alt="" className="h-8 w-8 object-contain" />
          <div className="min-w-0 flex-1 leading-tight"><div className="text-sm font-bold">Dashboard Seller</div><div className="truncate text-[10px] text-slate-400">{user.name} • {user.sellerCode}</div></div>
          <button onClick={logout} aria-label="Keluar" className="p-2 text-slate-400"><LogOut size={18} /></button>
        </header>
        <main key={loc.pathname} className="mx-auto max-w-[1100px] animate-fadeUp p-4 pb-28 sm:p-7 lg:pb-7"><Outlet /></main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-slate-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {NAV.map(([to, l, I, end]) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${isActive ? 'text-primary-600' : 'text-slate-400'}`}><I size={20} />{l}</NavLink>)}
      </nav>
    </div>
  );
}

export function SellerHome() {
  const { user } = useAuth();
  const { rows, err } = useMyOrders(user.uid);
  const stats = useMemo(() => {
    const paid = (rows || []).filter(isPaid);
    return { orders: (rows || []).length, paid: paid.length, spent: paid.reduce((n, o) => n + o.total, 0), qty: paid.reduce((n, o) => n + o.qty, 0), pending: (rows || []).filter((o) => o.status === 'menunggu_bayar').length };
  }, [rows]);
  const data = useMemo(() => series(rows || [], Date.now() - 29 * 86400e3, Date.now(), 'day'), [rows]);
  if (!rows) return <Spinner />;
  return (
    <div>
      <PageHead kicker="Seller / Ringkasan" title={`Halo, ${user.name.split(' ')[0]}`} sub={`Kode seller ${user.sellerCode}. Harga khusus seller otomatis berlaku saat kamu belanja.`}><Link to="/katalog" className={btn}>Belanja sekarang →</Link></PageHead>
      {err && <div className="mb-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600">{err}</div>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total belanja" value={rp(stats.spent)} tone="text-primary-600" sub="transaksi berhasil" /><Stat label="Jumlah transaksi" value={stats.orders} sub={`${stats.paid} berhasil`} />
        <Stat label="Produk dibeli" value={stats.qty} /><Stat label="Menunggu pembayaran" value={stats.pending} tone="text-amber-600" />
      </div>
      <div className={`${card} mt-5`}>
        <h3 className="font-bold">Belanja 30 hari terakhir</h3>
        <div className="mt-3 h-52"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{ left: -8, right: 8 }}>
          <defs><linearGradient id="gs" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6D45E8" stopOpacity={0.28} /><stop offset="100%" stopColor="#6D45E8" stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEE9FF" /><XAxis dataKey="label" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={46} tickFormatter={(v) => (v >= 1e6 ? +(v / 1e6).toFixed(1) + ' jt' : v >= 1e3 ? Math.round(v / 1e3) + ' rb' : v)} />
          <Tooltip formatter={(v) => rp(v)} /><Area type="monotone" dataKey="total" name="Belanja" stroke="#6D45E8" strokeWidth={2} fill="url(#gs)" />
        </AreaChart></ResponsiveContainer></div>
      </div>
      <div className={`${card} mt-5`}>
        <div className="mb-3 flex justify-between"><h3 className="font-bold">Transaksi terbaru</h3><Link to="/seller/riwayat" className="text-[11px] font-semibold text-primary-600">Lihat semua →</Link></div>
        <OrderList rows={rows.slice(0, 5)} />
      </div>
    </div>
  );
}

function OrderList({ rows }) {
  return (
    <DataList rows={rows} empty="Belum ada transaksi." cols={[
      { h: 'No. pesanan', primary: true, cell: (o) => <><span className="font-semibold text-primary-600">{o.code}</span><div className="text-[10px] font-normal text-slate-400">{fmtDate(o.createdMs)}</div></> },
      { h: 'Produk', cell: (o) => `${o.product.name}${o.product.variantLabel ? ' • ' + o.product.variantLabel : ''}${o.qty > 1 ? ` ×${o.qty}` : ''}` },
      { h: 'Harga satuan', cell: (o) => rp(o.product.unitPrice) }, { h: 'Total', cell: (o) => <b>{rp(o.total)}</b> }, { h: 'Status', cell: (o) => <Badge s={o.status} /> },
      { h: '', className: 'text-right', cell: (o) => <span className="flex justify-end gap-3 text-[11px] font-semibold text-primary-600"><Link to={`/bayar/${o.id}`}>{o.status === 'menunggu_bayar' ? 'Bayar' : 'Detail'}</Link><Link to={`/invoice/${o.id}`}>Invoice</Link></span> },
    ]} />
  );
}

export function SellerProducts() {
  const { products, categories, ready } = useStore();
  const price = usePricer();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const list = products.filter((p) => p.active !== false && (!cat || p.categoryId === cat) && (!q || (p.name + p.categoryName).toLowerCase().includes(q.toLowerCase())));
  return (
    <div>
      <PageHead kicker="Seller / Produk" title="Harga khusus seller" sub="Satu katalog yang sama dengan pelanggan, dengan harga seller. Stok dipakai bersama." />
      <div className="mb-4 grid gap-2 sm:flex"><input className={`${inputCls} sm:max-w-xs`} placeholder="Cari produk…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={`${inputCls} sm:!w-auto`} value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Semua kategori</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      {!ready ? <Spinner /> : !list.length ? <Empty icon={Package} title="Tidak ada produk" /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => {
            const sp = price(p); const normal = Math.round((p.price || 0) * (100 - (p.discount || 0)) / 100); const out = isSoldOut(p); const save = normal - sp.final;
            return (
              <div key={p.id} className={`${card} flex gap-3 !p-3`}>
                <ProductVisual p={p} soldOut={out} compactOverlay iconSize={14} className="h-24 w-24 shrink-0 rounded-xl" />
                <div className="flex min-w-0 flex-1 flex-col"><div className="truncate text-sm font-semibold">{p.name}</div><div className="text-[10px] text-slate-400">{p.categoryName} • {out ? 'Stok habis' : p.stock != null ? `${p.stock} stok` : 'Tersedia'}</div>
                  <div className="mt-auto pt-2"><div className="text-lg font-extrabold text-primary-600">{rp(sp.final)}</div>
                    <div className="text-[10px] text-slate-400">{sp.tier === 'seller' ? (save > 0 ? <>Harga pelanggan <s>{rp(normal)}</s> • hemat {rp(save)}</> : 'Harga seller') : 'Harga seller belum diatur (harga normal)'}</div></div>
                  {out ? <span className="mt-2 rounded-md bg-slate-100 py-2 text-center text-[11px] font-semibold text-slate-400">Stok habis</span> : <Link to={`/produk/${p.id}`} className="mt-2 rounded-md bg-primary-50 py-2 text-center text-[11px] font-semibold text-primary-600">Beli ↗</Link>}</div>
              </div>);
          })}
        </div>)}
    </div>
  );
}

export function SellerHistory() {
  const { user } = useAuth();
  const { rows, err } = useMyOrders(user.uid);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  if (!rows) return <Spinner />;
  const list = rows.filter((o) => (!status || o.status === status) && (!q || (o.code + o.product.name).toLowerCase().includes(q.toLowerCase())));
  return (
    <div>
      <PageHead kicker="Seller / Riwayat" title="Riwayat transaksi" sub="Semua pesanan yang dibuat dari akun sellermu." />
      {err && <div className="mb-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600">{err}</div>}
      <div className={card}>
        <div className="mb-4 grid gap-2 sm:flex"><input className={`${inputCls} sm:max-w-xs`} placeholder="Cari no. pesanan / produk…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className={`${inputCls} sm:!w-auto`} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Semua status</option>{Object.entries(STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <OrderList rows={list} />
      </div>
    </div>
  );
}

export function SellerProfile() {
  const { user, logout, resetPassword } = useAuth();
  const toast = useToast();
  return (
    <div className="mx-auto max-w-lg">
      <PageHead kicker="Seller / Profil" title="Informasi akun" />
      <div className={card}>
        <dl className="space-y-3 text-sm">{[['Nama', user.name], ['Email', user.email], ['Kode seller', user.sellerCode], ['WhatsApp', user.phone || '—'], ['Terdaftar', user.createdMs ? fmtDate(user.createdMs) : '—'], ['Status', 'Aktif']].map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-slate-400">{k}</dt><dd className="break-all text-right font-semibold">{v}</dd></div>)}</dl>
        <div className="mt-5 grid gap-2">
          <button className={btn2} onClick={() => resetPassword(user.email).then(() => toast('Tautan ubah kata sandi dikirim ke emailmu')).catch((e) => toast(e.message, 'error'))}>Ubah kata sandi (kirim tautan ke email)</button>
          <button className={`${btn} !bg-rose-600 hover:!bg-rose-700`} onClick={logout}><LogOut size={14} /> Keluar</button>
        </div>
      </div>
    </div>
  );
}
