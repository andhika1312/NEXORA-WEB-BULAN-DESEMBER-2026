import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, Heart, Minus, PackageX, Plus, ShieldCheck, Zap } from 'lucide-react';
import { useStore, usePricer } from '../data';
import { btn, rp, useList, card } from '../lib/util';
import { isSoldOut } from '../../shared/store.js';
import ProductVisual from '../components/ProductVisual';

export default function Product() {
  const { id } = useParams();
  const { products, ready } = useStore();
  const price = usePricer();
  const nav = useNavigate();
  const [vi, setVi] = useState(0);
  const [qty, setQty] = useState(1);
  const [favs, setFavs] = useList('nx_fav');
  const p = products.find((x) => x.id === id);
  // stok bisa berubah real-time (dibeli orang lain): jaga jumlah tidak melebihi stok
  useEffect(() => { if (p && p.stock != null && qty > Math.max(1, p.stock)) setQty(Math.max(1, p.stock)); }, [p?.stock]); // eslint-disable-line
  if (!p) return <div className="p-10 text-center text-sm text-slate-400">{ready ? 'Produk tidak ditemukan.' : 'Memuat…'}</div>;

  const { base, final, discount, tier } = price(p, vi);
  const isFile = p.type === 'file';
  const sold = isSoldOut(p);
  const hidden = p.active === false;
  const out = sold || hidden;
  const fav = favs.includes(p.id);
  const meta = isFile ? ['File digital', 'Terkirim otomatis'] : ['Layanan reguler', 'Garansi sesuai ketentuan'];

  return (
    <div className="space-y-6">
      <div className="text-[11px] text-slate-400"><Link to="/">Beranda</Link> / <Link to="/katalog">Katalog produk</Link> / {p.categoryName} / {p.name}</div>
      <div className="grid gap-7 lg:grid-cols-[360px_1fr]">
        <div>
          <ProductVisual p={p} soldOut={sold} iconSize={44} className="h-[300px] rounded-2xl">
            <div className="absolute bottom-4 left-5 z-[5] rounded-md bg-white/80 px-2 py-1 text-xs font-semibold text-slate-700 backdrop-blur">{p.name}{p.variants?.[vi] ? ` / ${p.variants[vi].label}` : ''}</div>
          </ProductVisual>
          <div className="mt-3 grid grid-cols-2 gap-3 text-[11px] font-semibold">
            <div className="flex items-center gap-2 rounded-xl bg-white p-3"><ShieldCheck size={15} className="text-primary-600" />{meta[1]}</div>
            <div className="flex items-center gap-2 rounded-xl bg-white p-3"><Zap size={15} className="text-primary-600" />{isFile ? 'Unduh otomatis' : 'Proses 1–24 jam'}</div>
          </div>
        </div>

        <div>
          <div className="flex flex-wrap gap-2 text-[10px] font-semibold">
            <span className="rounded-md bg-primary-100 px-2 py-1 text-primary-600">{meta[0]}</span>
            <span className={`rounded-md px-2 py-1 ${out ? 'bg-rose-50 text-rose-600' : p.stock != null && p.stock <= 5 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
              {sold ? 'Stok habis' : hidden ? 'Tidak tersedia' : p.stock != null ? `${p.stock} stok tersedia` : 'Tersedia'}
            </span>
            {tier === 'seller' && <span className="rounded-md bg-primary-600 px-2 py-1 text-white">HARGA SELLER</span>}
          </div>
          <h1 className="mt-3 text-3xl font-extrabold">{p.name}</h1>
          {p.short && <p className="mt-1 text-xs text-slate-500">{p.short}</p>}
          {p.rating > 0 && <div className="mt-1 text-[11px] text-amber-600">★ {p.rating} • {p.reviews || 0} ulasan{p.sold ? ` • ${p.sold}+ terjual` : ''}</div>}
          <div className="mt-4 flex flex-wrap items-baseline gap-3">
            <span className={`text-3xl font-extrabold ${out ? 'text-slate-400' : 'text-primary-600'}`}>{rp(final)}</span>
            {discount > 0 && <><span className="text-sm text-slate-400 line-through">{rp(base)}</span><span className="rounded bg-primary-100 px-2 py-0.5 text-[10px] font-bold text-primary-600">Hemat {discount}%</span></>}
          </div>
          {p.variants?.length > 0 && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="mb-2 text-xs font-bold">Pilih {isFile ? 'lisensi' : 'durasi'}</div>
              <div className="flex flex-wrap gap-2">
                {p.variants.map((v, k) => (
                  <button key={k} onClick={() => setVi(k)} className={`rounded-lg border px-3 py-2.5 text-xs font-medium ${k === vi ? 'border-primary-600 bg-primary-50 text-primary-600' : 'border-slate-200 bg-white text-slate-500'}`}>
                    {v.label} • {rp(price(p, k).final)} {k === vi && <Check size={11} className="inline" />}
                  </button>
                ))}
              </div>
            </div>
          )}
          {p.description && <p className="mt-4 text-xs leading-relaxed text-slate-500">{p.description}</p>}

          {sold && (
            <div className="mt-5 flex animate-soldIn items-center gap-3 rounded-xl border border-rose-100 bg-rose-50 p-3.5 text-xs text-rose-700">
              <PackageX size={22} className="shrink-0" /><div><b className="tracking-wide">STOK HABIS</b><div className="text-[11px] text-rose-500">Produk ini otomatis bisa dibeli lagi begitu stok ditambah.</div></div>
            </div>
          )}
          <div className="mt-5 flex items-center gap-3">
            {!isFile && !out && (
              <div className="flex items-center rounded-lg border border-slate-200 bg-white text-sm">
                <button aria-label="Kurangi" className="p-3" onClick={() => setQty(Math.max(1, qty - 1))}><Minus size={13} /></button>
                <span className="w-7 text-center text-xs font-semibold">{qty}</span>
                <button aria-label="Tambah" className="p-3" onClick={() => setQty(Math.min(p.stock ?? 20, 20, qty + 1))}><Plus size={13} /></button>
              </div>
            )}
            <button disabled={out} onClick={() => nav(`/checkout/${p.id}?v=${vi}&q=${qty}`)} className={`${btn} flex-1 !py-3 sm:flex-none`}>{sold ? 'Stok habis' : hidden ? 'Tidak tersedia' : 'Beli sekarang →'}</button>
            <button aria-label="Favorit" onClick={() => setFavs(fav ? favs.filter((x) => x !== p.id) : [...favs, p.id])} className="rounded-lg border border-slate-200 bg-white p-3 text-primary-600"><Heart size={16} className={fav ? 'fill-primary-600' : ''} /></button>
          </div>
          <p className="mt-3 text-[10px] text-slate-400">{isFile ? 'Pembelian ini memerlukan nama, email, dan username Discord.' : 'Pembelian ini memerlukan nama, email, dan nomor WhatsApp.'}</p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className={card}>
          <h3 className="font-bold">Yang kamu dapatkan</h3>
          <ul className="mt-3 space-y-3 text-xs text-slate-600">
            {(p.benefits?.length ? p.benefits : ['Produk digital berkualitas', 'Dukungan dari admin Nexora']).map((b, k) => <li key={k} className="flex gap-2"><Check size={14} className="shrink-0 text-primary-600" />{b}</li>)}
          </ul>
        </div>
        <div className={card}>
          <h3 className="font-bold">Sebelum membeli</h3>
          {p.notice && <p className="mt-3 text-[11px] leading-relaxed text-slate-500">{p.notice}</p>}
          <dl className="mt-4 space-y-2 text-[11px]">
            <div className="flex justify-between"><dt className="text-slate-400">Kategori</dt><dd className="font-semibold">{p.categoryName}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-400">Metode pemenuhan</dt><dd className="font-semibold">{isFile ? 'Otomatis setelah pembayaran' : 'Diproses admin / reseller'}</dd></div>
          </dl>
        </div>
      </div>
    </div>
  );
}
