import { Icon, card, rp } from '../lib/util';
export default function Summary({ name, icon, sub, code, base, discount, discountPct, total, note, tier }) {
  return (
    <div className={card}>
      <h3 className="font-bold">Ringkasan pesanan</h3>
      <div className="mt-4 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-100 text-primary-600"><Icon name={icon} size={20} /></span>
        <div><div className="text-sm font-semibold">{name}</div><div className="text-[11px] text-slate-400">{sub}</div></div>
      </div>
      {code && <div className="mt-3 inline-block rounded bg-primary-50 px-2 py-0.5 text-[10px] font-bold text-primary-600">{code}</div>}
      {tier === 'seller' && <div className="mt-3 inline-block rounded bg-primary-600 px-2 py-0.5 text-[10px] font-bold text-white">HARGA SELLER</div>}
      <dl className="mt-4 space-y-2 text-xs">
        <div className="flex justify-between"><dt className="text-slate-400">Harga produk</dt><dd className="font-semibold">{rp(base)}</dd></div>
        <div className="flex justify-between"><dt className="text-slate-400">Diskon {discountPct ? `${discountPct}%` : ''}</dt><dd className="font-semibold">−{rp(discount)}</dd></div>
        <div className="flex justify-between"><dt className="text-slate-400">Biaya layanan</dt><dd className="font-semibold">Rp0</dd></div>
      </dl>
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4"><span className="text-xs font-bold">Total</span><span className="text-2xl font-extrabold text-primary-600">{rp(total)}</span></div>
      {note && <p className="mt-3 text-[10px] text-slate-400">{note}</p>}
    </div>
  );
}
