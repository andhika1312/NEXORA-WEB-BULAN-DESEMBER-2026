import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db, configured } from '../firebase';
import { useStore } from '../data';
import { Badge, Icon, card, rp, useList, fmtDate, Kicker } from '../lib/util';
import ProductCard from '../components/ProductCard';

export function Orders() {
  const [ids] = useList('nx_orders');
  const [rows, setRows] = useState(null);
  useEffect(() => {
    if (!configured) return setRows([]);
    Promise.all([...ids].reverse().map((id) => getDoc(doc(db, 'orders', id)).then((s) => (s.exists() ? { id, ...s.data() } : null)).catch(() => null)))
      .then((r) => setRows(r.filter(Boolean)));
  }, []); // eslint-disable-line
  return (
    <div>
      <Kicker>Pesanan saya</Kicker>
      <h1 className="mt-1 text-2xl font-extrabold">Riwayat pesananmu</h1>
      <p className="mt-1 text-xs text-slate-400">Disimpan di perangkat ini. Butuh bantuan? Sebutkan nomor pesanan ke admin.</p>
      <div className="mt-5 space-y-3">
        {rows === null && <div className="text-sm text-slate-400">Memuat…</div>}
        {rows?.length === 0 && <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-400">Belum ada pesanan di perangkat ini.</div>}
        {rows?.map((o) => (
          <div key={o.id} className={`${card} flex flex-wrap items-center gap-4`}>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-100 text-primary-600"><Icon name={o.product.icon} size={18} /></span>
            <div className="min-w-[160px] flex-1">
              <div className="text-sm font-bold">{o.product.name}</div>
              <div className="text-[11px] text-slate-400">{o.code} • {fmtDate(o.createdMs)}</div>
            </div>
            <Badge s={o.status} /><div className="w-24 text-right text-sm font-bold">{rp(o.total)}</div>
            <div className="flex gap-2 text-[11px] font-semibold text-primary-600">
              <Link to={`/bayar/${o.id}`}>{o.status === 'menunggu_bayar' ? 'Bayar' : o.type === 'file' ? 'Unduh' : 'Detail'}</Link>
              <Link to={`/invoice/${o.id}`}>Invoice</Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Favorites() {
  const { products } = useStore();
  const [favs, setFavs] = useList('nx_fav');
  const list = products.filter((p) => favs.includes(p.id) && p.active !== false);
  return (
    <div>
      <Kicker>Favorit</Kicker>
      <h1 className="mt-1 text-2xl font-extrabold">Produk yang kamu simpan</h1>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((p) => <ProductCard key={p.id} p={p} fav onFav={(id) => setFavs(favs.filter((x) => x !== id))} />)}
      </div>
      {!list.length && <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-400">Belum ada favorit. Tekan ikon hati pada produk.</div>}
    </div>
  );
}
