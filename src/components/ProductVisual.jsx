import { useState } from 'react';
import { PackageX } from 'lucide-react';
import { Icon, tintFor } from '../lib/util';
import { useStore } from '../data';

/** Overlay STOK HABIS: foto tetap terlihat (diredupkan), plakat kecil di tengah, tidak menutup seluruh foto. */
export function SoldOutOverlay({ compact = false }) {
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/35 backdrop-blur-[1px]" role="status" aria-label="Stok habis">
      <div className={`flex animate-soldIn flex-col items-center rounded-2xl bg-white/95 text-center shadow-xl ring-1 ring-black/5 ${compact ? 'gap-0.5 px-4 py-2' : 'gap-1 px-6 py-3.5'}`}>
        <PackageX size={compact ? 18 : 26} className="text-rose-500" strokeWidth={1.8} />
        <div className={`font-black uppercase tracking-[.18em] text-rose-600 ${compact ? 'text-[11px]' : 'text-base'}`}>Stok habis</div>
        {!compact && <div className="text-[10px] font-medium text-slate-500">Tersedia lagi saat stok ditambah</div>}
      </div>
    </div>
  );
}

/** Foto produk (URL atau data-URL) dengan fallback ikon berwarna kategori. */
export default function ProductVisual({ p, soldOut, className = '', iconSize = 22, compactOverlay = false, children }) {
  const { categories } = useStore();
  const [bg, fg] = tintFor(categories, p.categoryId);
  const [bad, setBad] = useState(false);
  const showImg = p.image && !bad;
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: bg }}>
      {showImg
        ? <img src={p.image} alt={p.name} loading="lazy" onError={() => setBad(true)} className={`h-full w-full object-cover transition duration-300 ${soldOut ? 'scale-105 opacity-60 saturate-50' : ''}`} />
        : <div className={`flex h-full w-full items-center justify-center transition ${soldOut ? 'opacity-50 saturate-50' : ''}`}>
            <span className="flex items-center justify-center rounded-2xl text-white shadow-md" style={{ background: fg, width: iconSize * 2.1, height: iconSize * 2.1 }}><Icon name={p.icon} size={iconSize} /></span>
          </div>}
      {children}
      {soldOut && <SoldOutOverlay compact={compactOverlay} />}
    </div>
  );
}

export const ProductSkeleton = () => (
  <div className="rounded-2xl border border-slate-100 bg-white p-2.5">
    <div className="skeleton h-28 rounded-xl" />
    <div className="skeleton mt-3 h-3 w-1/3 rounded" /><div className="skeleton mt-2 h-4 w-3/4 rounded" /><div className="skeleton mt-4 h-5 w-1/2 rounded" />
  </div>
);
