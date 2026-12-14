import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { rp } from '../lib/util';
import { usePricer } from '../data';
import { isSoldOut } from '../../shared/store.js';
import ProductVisual from './ProductVisual';

export default function ProductCard({ p, fav, onFav }) {
  const price = usePricer();
  const { base, final, discount, tier } = price(p);
  const out = isSoldOut(p);
  const low = !out && p.stock != null && p.stock <= 5;
  return (
    <div className={`flex flex-col rounded-2xl border bg-white p-2.5 shadow-[0_1px_2px_rgba(20,17,43,.04)] transition ${out ? 'border-slate-100' : 'border-slate-100 hover:-translate-y-0.5 hover:shadow-md'}`}>
      <Link to={`/produk/${p.id}`} className="block">
        <ProductVisual p={p} soldOut={out} compactOverlay className="h-36 rounded-xl sm:h-32">
          <span className="absolute left-3 top-2.5 z-[5] rounded bg-white/80 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-600 backdrop-blur">{p.categoryName}</span>
          {tier === 'seller' && <span className="absolute right-2.5 top-2.5 z-[5] rounded bg-primary-600 px-1.5 py-0.5 text-[9px] font-bold text-white">HARGA SELLER</span>}
        </ProductVisual>
      </Link>
      <div className="mt-2 flex items-center gap-1.5 text-[10px]">
        {discount > 0 && !out && <span className="rounded bg-primary-50 px-1.5 py-0.5 font-bold text-primary-600">-{discount}%</span>}
        <span className={`ml-auto ${out ? 'font-semibold text-rose-500' : low ? 'font-semibold text-amber-600' : 'text-slate-400'}`}>
          {out ? 'Stok habis' : low ? `Sisa ${p.stock}` : p.type === 'file' ? 'File digital' : p.stock != null ? `${p.stock} tersedia` : 'Tersedia'}
        </span>
      </div>
      <Link to={`/produk/${p.id}`} className="mt-1 text-sm font-semibold">{p.name}</Link>
      <div className="text-[10px] text-slate-400">{p.categoryName}{p.variants?.[0] ? ` • ${p.variants[0].label}` : ''}</div>
      <div className="mt-auto flex items-end justify-between pt-3">
        <div className={out ? 'opacity-50' : ''}>
          {discount > 0 && <div className="text-[10px] text-slate-400 line-through">{rp(base)}</div>}
          <div className="text-[15px] font-bold">{rp(final)}</div>
        </div>
        <div className="flex items-center gap-1.5">
          {onFav && <button aria-label="Favorit" onClick={() => onFav(p.id)} className="rounded-md p-2 text-slate-400 hover:text-rose-500"><Heart size={15} className={fav ? 'fill-rose-500 text-rose-500' : ''} /></button>}
          {out
            ? <span aria-disabled="true" className="cursor-not-allowed rounded-md bg-slate-100 px-3 py-2 text-[11px] font-semibold text-slate-400">Habis</span>
            : <Link to={`/produk/${p.id}`} className="rounded-md bg-primary-50 px-3 py-2 text-[11px] font-semibold text-primary-600 hover:bg-primary-100">Beli ↗</Link>}
        </div>
      </div>
    </div>
  );
}
