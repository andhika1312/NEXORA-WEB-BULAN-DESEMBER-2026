import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers, MessageCircle, ShieldCheck, Zap } from 'lucide-react';
import { useStore } from '../data';
import { Icon, btn, useList } from '../lib/util';
import ProductCard from '../components/ProductCard';
import { ProductSkeleton } from '../components/ProductVisual';

const DEF = [{ title: 'Upgrade harimu. Bukan pengeluaranmu.', subtitle: 'Lebih produktif, lebih kreatif. Hemat hingga 20% untuk pilihan digital favoritmu.', cta: 'Jelajahi penawaran', link: '/katalog' }];

export default function Home() {
  const { products, categories, settings, ready, isSeller } = useStore();
  const banners = settings.banners?.length ? settings.banners : DEF;
  const [i, setI] = useState(0);
  const [favs, setFavs] = useList('nx_fav');
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % banners.length), 5500); return () => clearInterval(t); }, [banners.length]);
  const b = banners[i % banners.length];
  const active = products.filter((p) => p.active !== false);
  const popular = (active.filter((p) => p.popular).length ? active.filter((p) => p.popular) : active).slice(0, 4);
  const toggle = (id) => setFavs(favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-bold sm:text-2xl">Kebutuhan digital, beres di Nexora.</h1>
        <p className="mt-1 text-xs text-slate-400">Dari aplikasi premium sampai aset kreatif. Pilih yang kamu butuhkan.</p>
      </div>

      {isSeller && <div className="rounded-xl bg-primary-600 px-4 py-2.5 text-xs font-semibold text-white">Kamu masuk sebagai seller — harga khusus seller otomatis tampil di semua produk.</div>}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1b0e3a] via-[#2a1558] to-[#5a34b8] p-7 text-white sm:p-10">
        <div className="absolute -right-10 -top-10 h-56 w-56 rounded-full border-[28px] border-white/10" />
        <div className="absolute -bottom-16 right-16 h-40 w-40 rounded-full bg-primary-500/30 blur-2xl" />
        {b.image && <img src={b.image} alt="" className="absolute right-6 top-1/2 hidden h-4/5 -translate-y-1/2 rounded-xl object-contain md:block" />}
        <div className="relative max-w-md">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-white/60">Nexora Digital Store</div>
          <h2 className="mt-3 text-2xl font-extrabold leading-tight sm:text-3xl">{b.title}</h2>
          <p className="mt-3 text-xs text-white/70">{b.subtitle}</p>
          <Link to={b.link || '/katalog'} className={`${btn} mt-5 !bg-primary-500 hover:!bg-primary-600`}>{b.cta || 'Lihat'} <ArrowRight size={14} /></Link>
        </div>
        {banners.length > 1 && (
          <div className="absolute bottom-4 right-5 flex gap-1.5">
            {banners.map((_, k) => <button key={k} onClick={() => setI(k)} className={`h-1.5 rounded-full transition-all ${k === i % banners.length ? 'w-5 bg-white' : 'w-1.5 bg-white/40'}`} />)}
          </div>
        )}
      </div>

      {categories.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between"><h3 className="font-bold">Temukan duniamu</h3><Link to="/katalog" className="text-[11px] font-semibold text-primary-600">Semua kategori →</Link></div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {categories.map((c) => (
              <Link key={c.id} to={`/katalog?kategori=${c.id}`} className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-white px-3.5 py-3 text-xs font-medium hover:border-primary-200">
                <Icon name={c.icon} size={15} className="text-primary-600" /> {c.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between"><h3 className="font-bold">Paling dicari minggu ini</h3><Link to="/katalog" className="text-[11px] font-semibold text-primary-600">Lihat semua →</Link></div>
        {popular.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{popular.map((p) => <ProductCard key={p.id} p={p} fav={favs.includes(p.id)} onFav={toggle} />)}</div>
        ) : ready ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-400">Belum ada produk. Admin dapat menambahkannya lewat dashboard.</div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((k) => <ProductSkeleton key={k} />)}</div>
        )}
      </section>

      <div className="flex items-center justify-between gap-4 rounded-2xl bg-primary-100 p-6">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-primary-600">Dibuat untuk kreator</div>
          <div className="mt-1 text-lg font-bold">Ide bagus layak dapat alat yang tepat.</div>
          <p className="mt-1 max-w-md text-xs text-slate-500">Jelajahi template, UI kit, dan preset pilihan. Sekali beli, siap menerima proyek berikutnya.</p>
        </div>
        <Link to="/katalog" className="hidden rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-primary-600 sm:block">Lihat koleksi</Link>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        {[[ShieldCheck, 'Informasi transparan', 'Harga, stok, dan jenis produk jelas.'], [Zap, 'Serba digital', 'Tanpa pengiriman barang fisik.'], [MessageCircle, 'Bantuan manusia', 'Admin siap mendampingi pesanan.']].map(([I, t, d]) => (
          <div key={t} className="flex gap-3"><I size={18} className="mt-0.5 text-primary-600" /><div><div className="text-xs font-bold">{t}</div><div className="text-[11px] text-slate-400">{d}</div></div></div>
        ))}
      </div>
    </div>
  );
}
