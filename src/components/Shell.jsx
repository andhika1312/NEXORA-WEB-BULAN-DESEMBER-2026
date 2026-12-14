import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Home, LayoutGrid, Menu, MessageCircle, ReceiptText, Search, Store, UserRound, X } from 'lucide-react';
import { useStore } from '../data';
import { useAuth } from '../auth';
import { InstallButton } from '../pwa';
import { waLink } from '../lib/util';

// Pintu rahasia admin untuk aplikasi terpasang (tanpa bar alamat): ketuk logo 5x cepat → /admin/masuk.
// Hanya di logo toko; tidak ada tautan terlihat. Keamanan tetap dari login + role server.
const useSecretTap = () => {
  const nav = useNavigate(); const t = useRef({ n: 0, at: 0 });
  return (e) => { const now = Date.now(); t.current = { n: now - t.current.at < 1500 ? t.current.n + 1 : 1, at: now }; if (t.current.n >= 5) { e.preventDefault(); t.current.n = 0; nav('/admin/masuk'); } };
};
export const Logo = ({ sub = 'DIGITAL STORE', to = '/', secret = false }) => {
  const tap = useSecretTap();
  return (
  <Link to={to} onClick={secret ? tap : undefined} className="flex items-center gap-2.5">
    <img src="/logo.png" alt="Nexora" className="h-9 w-9 object-contain" />
    <div className="leading-tight">
      <div className="text-[17px] font-bold text-ink">Nexora</div>
      <div className="text-[9px] tracking-wider text-slate-400">{sub}</div>
    </div>
  </Link>
  );
};

const NAV = [
  ['/', 'Beranda', Home, true], ['/katalog', 'Katalog produk', LayoutGrid], ['/pesanan', 'Pesanan saya', ReceiptText], ['/akun', 'Akun, poin & riwayat', UserRound], ['/favorit', 'Favorit', Heart],
];

export default function Shell() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const { categories, settings } = useStore();
  const { user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  const isSeller = user?.role === 'seller';
  const sellerTo = isSeller ? '/seller' : '/seller/masuk';

  const side = (
    <>
      <Logo secret />
      <div className="mt-6 text-[10px] font-semibold tracking-wider text-slate-400">JELAJAHI</div>
      <nav className="mt-2 space-y-1">
        {NAV.map(([to, label, I, end]) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-medium ${isActive ? 'bg-primary-100 text-primary-600' : 'text-slate-500 hover:bg-slate-50'}`}>
            <I size={15} /> {label}
          </NavLink>
        ))}
        <NavLink to={sellerTo} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-semibold text-primary-600 hover:bg-primary-50"><Store size={15} /> {isSeller ? 'Dashboard seller' : 'Masuk akun seller'}</NavLink>
      </nav>
      {categories.length > 0 && (
        <>
          <div className="mt-6 text-[10px] font-semibold tracking-wider text-slate-400">KATEGORI POPULER</div>
          <div className="mt-2 space-y-0.5">
            {categories.slice(0, 6).map((c) => (
              <Link key={c.id} to={`/katalog?kategori=${c.id}`} className="block rounded-lg px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-50 hover:text-primary-600">{c.name}</Link>
            ))}
          </div>
        </>
      )}
      <div className="mt-6 rounded-xl bg-primary-50 p-3.5">
        <MessageCircle size={16} className="text-primary-600" />
        <div className="mt-1.5 text-xs font-bold">Butuh bantuan?</div>
        <p className="mt-0.5 text-[11px] leading-snug text-slate-400">Tim kami siap membantu pesanan digitalmu.</p>
        {settings.waNumber
          ? <a href={waLink(settings.waNumber, 'Halo admin Nexora, saya butuh bantuan.')} target="_blank" rel="noreferrer" className="mt-1.5 inline-block text-[11px] font-semibold text-primary-600">Pusat bantuan ↗</a>
          : <span className="mt-1.5 inline-block text-[11px] text-slate-400">Kontak belum diatur</span>}
      </div>
      <InstallButton className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-primary-600 px-3 py-2.5 text-xs font-semibold text-white" />
      <div className="mt-auto pt-6 text-[10px] text-slate-400">© {new Date().getFullYear()} Nexora Store</div>
    </>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen w-[220px] shrink-0 flex-col overflow-y-auto border-r border-slate-100 bg-white p-4 lg:flex">{side}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 flex h-full w-72 animate-fadeUp flex-col overflow-y-auto bg-white p-4 safe-t">
            <button aria-label="Tutup" className="absolute right-3 top-3 p-2 text-slate-400" onClick={() => setOpen(false)}><X size={18} /></button>
            {side}
          </aside>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-slate-100 bg-white/90 px-3 py-2.5 backdrop-blur safe-t sm:gap-3 sm:px-7">
          <button aria-label="Menu" className="rounded-lg p-2 lg:hidden" onClick={() => setOpen(true)}><Menu size={20} /></button>
          <form className="relative min-w-0 max-w-md flex-1" onSubmit={(e) => { e.preventDefault(); nav(`/katalog?q=${encodeURIComponent(q)}`); }}>
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kebutuhan digitalmu…"
              className="w-full rounded-lg bg-primary-50 py-2.5 pl-9 pr-3 text-base outline-none focus:ring-2 focus:ring-primary-200 sm:text-xs" />
          </form>
          <div className="ml-auto flex shrink-0 items-center gap-2 text-xs text-slate-500 sm:gap-3">
            {settings.waNumber && <a className="hidden hover:text-primary-600 xl:block" href={waLink(settings.waNumber, 'Halo admin Nexora')} target="_blank" rel="noreferrer">Bantuan & FAQ</a>}
            <InstallButton className="hidden items-center gap-1.5 rounded-lg border border-primary-200 px-3 py-2 font-semibold text-primary-600 md:flex" label="Pasang" />
            <Link to="/akun" className="flex items-center gap-1.5 rounded-lg border border-primary-200 bg-white px-3 py-2 font-semibold text-primary-600 hover:bg-primary-50"><UserRound size={14} /> <span className="hidden sm:inline">{user?.role === 'customer' ? 'Akun saya' : 'Masuk / Daftar'}</span></Link>
            <Link to={sellerTo} className="flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-2 font-bold uppercase tracking-wide text-white shadow-sm hover:bg-primary-700">
              <Store size={14} /> <span className="hidden sm:inline">{isSeller ? 'Dashboard seller' : 'Masuk akun seller'}</span><span className="sm:hidden">{isSeller ? 'Seller' : 'Seller'}</span>
            </Link>
          </div>
        </header>
        <main key={loc.pathname} className="mx-auto max-w-[1100px] animate-fadeUp p-4 pb-28 sm:p-7 lg:pb-7"><Outlet /></main>
        <footer className="mx-auto hidden max-w-[1100px] px-4 pb-8 text-[11px] text-slate-400 sm:px-7 lg:block">Nexora Store — ruang untuk semua kebutuhan digitalmu.</footer>
      </div>

      {/* navigasi bawah ala aplikasi (HP) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Navigasi utama">
        {[['/', 'Beranda', Home, true], ['/katalog', 'Katalog', LayoutGrid], ['/pesanan', 'Pesanan', ReceiptText], ['/akun', 'Akun', UserRound], [sellerTo, 'Seller', Store]].map(([to, label, I, end]) => (
          <NavLink key={to + label} to={to} end={end} className={({ isActive }) => `flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${isActive ? 'text-primary-600' : 'text-slate-400'}`}>
            <I size={20} />{label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
