import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Activity, Boxes, Gift, LayoutGrid, LogOut, MoreHorizontal, ReceiptText, Settings as Cog, ShieldCheck, Store, Tags, Users, X } from 'lucide-react';
import { useAuth } from '../auth';
import { Logo } from '../components/Shell';
import { InstallButton } from '../pwa';
import { ROLE_LABEL } from '../../shared/store.js';
import { btn2 } from '../lib/util';

// [path, label, icon, visible(user), end?]
const ITEMS = [
  ['/admin', 'Ringkasan', LayoutGrid, () => true, true],
  ['/admin/transaksi', 'Transaksi', ReceiptText, (u) => u.role === 'reseller' || u.can('orders.view')],
  ['/admin/produk', 'Produk', Boxes, (u) => u.can('products.view')],
  ['/admin/seller', 'Seller', Store, (u) => u.can('sellers.view')],
  ['/admin/tim', 'Tim & akses', Users, (u) => u.role === 'devweb'],
  ['/admin/poin', 'Poin & hadiah', Gift, (u) => u.role === 'devweb' || u.can('rewards.manage')],
  ['/admin/aktivitas', 'Aktivitas', Activity, (u) => u.can('activity.view')],
  ['/admin/kategori', 'Kategori', Tags, (u) => u.role === 'devweb'],
  ['/admin/pengaturan', 'Pengaturan', Cog, (u) => u.role === 'devweb'],
];

export default function AdminShell() {
  const { user, loading, logout } = useAuth();
  const [more, setMore] = useState(false);
  const loc = useLocation();
  useEffect(() => { setMore(false); window.scrollTo(0, 0); }, [loc.pathname]);
  if (loading) return <div className="p-10 text-center text-sm text-slate-400">Memuat…</div>;
  if (!user) return <Navigate to="/" replace />; // halaman login admin tersembunyi: hanya bisa dibuka lewat URL langsung
  if (user.role === 'seller') return <Navigate to="/seller" replace />;
  if (user.role === 'customer') return <Navigate to="/akun" replace />;
  if (!user.role) return (
    <div className="mx-auto mt-24 max-w-sm space-y-3 rounded-2xl bg-white p-6 text-center text-sm">
      <b>Peran akun belum benar</b>
      <p className="text-xs text-slate-500">{!user.hasProfile ? 'Akun ini belum terdaftar sebagai pengelola. Minta Founder membuatkan akunmu di menu Tim & akses.' : <>Peran akun tidak dikenali (<b>“{user.rawRole ?? '(kosong)'}”</b>). Hubungi Founder.</>}</p>
      <button onClick={logout} className={btn2}>Keluar</button>
    </div>
  );
  if (!user.active) return (
    <div className="mx-auto mt-24 max-w-sm space-y-3 rounded-2xl bg-white p-6 text-center text-sm">
      <b>Akun dinonaktifkan</b><p className="text-xs text-slate-500">Hubungi Founder NEXORA STORE untuk mengaktifkan kembali akunmu.</p>
      <button onClick={logout} className={btn2}>Keluar</button>
    </div>
  );

  const items = ITEMS.filter((i) => i[3](user));
  const bottom = items.length > 5 ? items.slice(0, 4) : items;
  const overflow = items.length > 5 ? items.slice(4) : [];
  const link = ({ isActive }) => `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-medium ${isActive ? 'bg-primary-100 text-primary-600' : 'text-slate-500 hover:bg-slate-50'}`;

  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen w-[230px] shrink-0 flex-col overflow-y-auto border-r border-slate-100 bg-white p-4 lg:flex">
        <Logo sub="ADMIN WORKSPACE" to="/admin" />
        <div className="mt-6 text-[10px] font-semibold tracking-wider text-slate-400">KELOLA TOKO</div>
        <nav className="mt-2 space-y-1">{items.map(([to, label, I, , end]) => <NavLink key={to} to={to} end={end} className={link}><I size={15} />{label}</NavLink>)}</nav>
        <div className="mt-6 rounded-xl bg-primary-50 p-3.5 text-[11px]">
          <b className="text-xs">{user.name}</b>
          <div className="mt-0.5 text-slate-400">{ROLE_LABEL[user.role]}{user.position ? ` • ${user.position}` : ''}</div>
          <NavLink to="/" className="mt-2 inline-block font-semibold text-primary-600">Lihat toko ↗</NavLink>
        </div>
        <InstallButton className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-primary-200 px-3 py-2.5 text-xs font-semibold text-primary-600" />
        <button onClick={logout} className="mt-auto flex items-center gap-2 pt-6 text-xs text-slate-400 hover:text-rose-500"><LogOut size={13} /> Keluar</button>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-100 bg-white/95 px-4 py-3 backdrop-blur safe-t lg:hidden">
          <img src="/logo.png" alt="" className="h-8 w-8 object-contain" />
          <div className="min-w-0 flex-1 leading-tight"><div className="text-sm font-bold">Nexora Admin</div><div className="truncate text-[10px] text-slate-400">{user.name} • {ROLE_LABEL[user.role]}</div></div>
          <ShieldCheck size={18} className="text-primary-600" />
        </header>
        <main key={loc.pathname} className="mx-auto max-w-[1180px] animate-fadeUp p-4 pb-28 sm:p-7 lg:pb-7"><Outlet context={{ user }} /></main>
      </div>

      {/* navigasi bawah ala aplikasi */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Navigasi admin">
        {bottom.map(([to, label, I, , end]) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${isActive ? 'text-primary-600' : 'text-slate-400'}`}><I size={20} />{label}</NavLink>
        ))}
        <button onClick={() => setMore(true)} className="flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-slate-400"><MoreHorizontal size={20} />Lainnya</button>
      </nav>
      {more && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/45 lg:hidden" onClick={() => setMore(false)}>
          <div className="w-full animate-sheetUp rounded-t-3xl bg-white p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between"><b className="text-sm">Menu</b><button aria-label="Tutup" onClick={() => setMore(false)} className="p-2"><X size={18} /></button></div>
            <nav className="grid gap-1">{overflow.map(([to, label, I]) => <NavLink key={to} to={to} className={link}><I size={17} />{label}</NavLink>)}
              <NavLink to="/" className={link}><Store size={17} />Lihat toko</NavLink></nav>
            <InstallButton className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-primary-200 px-3 py-3 text-sm font-semibold text-primary-600" />
            <button onClick={logout} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-rose-50 py-3 text-sm font-semibold text-rose-600"><LogOut size={15} /> Keluar</button>
          </div>
        </div>
      )}
    </div>
  );
}
