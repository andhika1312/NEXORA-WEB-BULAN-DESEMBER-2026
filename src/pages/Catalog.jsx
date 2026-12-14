import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore, usePricer } from '../data';
import { inputCls, rp, useList, Kicker } from '../lib/util';
import { isSoldOut } from '../../shared/store.js';
import ProductCard from '../components/ProductCard';
import { ProductSkeleton } from '../components/ProductVisual';

const PER = 8;
export default function Catalog() {
  const { products, categories, ready } = useStore();
  const price = usePricer();
  const [sp, setSp] = useSearchParams();
  const [favs, setFavs] = useList('nx_fav');
  const [type, setType] = useState('all');
  const [max, setMax] = useState(0);
  const [onlyAvail, setOnlyAvail] = useState(false);
  const [sort, setSort] = useState('popular');
  const [page, setPage] = useState(1);
  const cat = sp.get('kategori') || '';
  const q = (sp.get('q') || '').toLowerCase();

  const active = products.filter((p) => p.active !== false);
  const top = Math.max(200000, ...active.map((p) => price(p).final));
  const limit = max || top;
  const list = useMemo(() => {
    let l = active.filter((p) => (!cat || p.categoryId === cat) && (type === 'all' || p.type === type)
      && price(p).final <= limit && (!onlyAvail || !isSoldOut(p))
      && (!q || (p.name + ' ' + p.categoryName).toLowerCase().includes(q)));
    if (sort === 'low') l = [...l].sort((a, b) => price(a).final - price(b).final);
    if (sort === 'high') l = [...l].sort((a, b) => price(b).final - price(a).final);
    if (sort === 'popular') l = [...l].sort((a, b) => (b.popular ? 1 : 0) - (a.popular ? 1 : 0));
    return l;
  }, [active, cat, type, limit, onlyAvail, q, sort, price]);
  const pages = Math.max(1, Math.ceil(list.length / PER));
  const cur = Math.min(page, pages);
  const shown = list.slice((cur - 1) * PER, cur * PER);
  const setCat = (id) => { const n = new URLSearchParams(sp); id ? n.set('kategori', id) : n.delete('kategori'); setSp(n); setPage(1); };
  const toggle = (id) => setFavs(favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id]);
  const count = (id) => active.filter((p) => p.categoryId === id).length;

  return (
    <div>
      <Kicker>Jelajahi Nexora</Kicker>
      <h1 className="mt-1 text-2xl font-extrabold">Semua kebutuhan. Satu katalog.</h1>
      <p className="mt-1 text-xs text-slate-400">Pilihan layanan dan file digital untuk kerja, kreasi, dan hiburanmu.</p>

      <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden">
        {[['', 'Semua'], ...categories.map((c) => [c.id, c.name])].map(([id, name]) => (
          <button key={id || 'all'} onClick={() => setCat(id)} className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold ${cat === id ? 'bg-primary-600 text-white' : 'bg-white text-slate-500'}`}>{name}</button>
        ))}
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-[210px_1fr]">
        <aside className="hidden h-fit space-y-5 lg:block rounded-2xl border border-slate-100 bg-white p-4 text-xs">
          <div>
            <div className="mb-2 flex justify-between font-bold"><span>Kategori</span><button onClick={() => { setCat(''); setType('all'); setMax(0); setOnlyAvail(false); }} className="font-semibold text-primary-600">Reset</button></div>
            <button onClick={() => setCat('')} className={`flex w-full justify-between py-1.5 ${!cat ? 'font-semibold text-primary-600' : 'text-slate-500'}`}>Semua produk <span>{active.length}</span></button>
            {categories.map((c) => (
              <button key={c.id} onClick={() => setCat(c.id)} className={`flex w-full justify-between py-1.5 text-left ${cat === c.id ? 'font-semibold text-primary-600' : 'text-slate-500'}`}>{c.name}<span>{count(c.id)}</span></button>
            ))}
          </div>
          <div className="border-t border-slate-100 pt-4">
            <div className="mb-2 font-bold">Jenis produk</div>
            {[['all', 'Semua jenis'], ['regular', 'Layanan reguler'], ['file', 'File digital']].map(([v, l]) => (
              <label key={v} className="flex items-center gap-2 py-1.5 text-slate-500"><input type="radio" checked={type === v} onChange={() => { setType(v); setPage(1); }} className="accent-primary-600" />{l}</label>
            ))}
          </div>
          <div className="border-t border-slate-100 pt-4">
            <div className="mb-2 font-bold">Rentang harga</div>
            <input type="range" min={0} max={top} step={5000} value={limit} onChange={(e) => { setMax(+e.target.value); setPage(1); }} className="w-full accent-primary-600" />
            <div className="text-slate-400">Rp0 — {rp(limit)}</div>
            <label className="mt-3 flex items-center gap-2 text-slate-500"><input type="checkbox" checked={onlyAvail} onChange={(e) => setOnlyAvail(e.target.checked)} className="accent-primary-600" />Hanya produk tersedia</label>
          </div>
        </aside>

        <div>
          <div className="flex gap-2">
            <input className={inputCls} placeholder="Cari nama produk atau kategori…" value={sp.get('q') || ''} onChange={(e) => { const n = new URLSearchParams(sp); e.target.value ? n.set('q', e.target.value) : n.delete('q'); setSp(n); setPage(1); }} />
            <select className={`${inputCls} !w-auto`} value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="popular">Terpopuler</option><option value="low">Harga terendah</option><option value="high">Harga tertinggi</option>
            </select>
          </div>
          <div className="my-3 text-[11px] text-slate-400">Menampilkan {list.length ? (cur - 1) * PER + 1 : 0}–{Math.min(cur * PER, list.length)} dari {list.length} produk</div>
          {!ready ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((k) => <ProductSkeleton key={k} />)}</div> : shown.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{shown.map((p) => <ProductCard key={p.id} p={p} fav={favs.includes(p.id)} onFav={toggle} />)}</div>
          ) : <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-400">Tidak ada produk yang cocok.</div>}
          {pages > 1 && (
            <div className="mt-5 flex items-center justify-between text-[11px] text-slate-400">
              <span>{PER} produk per halaman</span>
              <div className="flex gap-1.5">
                <button disabled={cur === 1} onClick={() => setPage(cur - 1)} className="rounded-md bg-white p-2 disabled:opacity-40"><ChevronLeft size={13} /></button>
                {Array.from({ length: pages }, (_, k) => k + 1).map((n) => <button key={n} onClick={() => setPage(n)} className={`h-8 w-8 rounded-md font-semibold ${n === cur ? 'bg-primary-600 text-white' : 'bg-white'}`}>{n}</button>)}
                <button disabled={cur === pages} onClick={() => setPage(cur + 1)} className="rounded-md bg-white p-2 disabled:opacity-40"><ChevronRight size={13} /></button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
