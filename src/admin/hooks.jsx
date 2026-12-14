import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { X } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../auth';
import { PAID_STATUS } from '../lib/util';

export const PAID = PAID_STATUS;

/**
 * Pesanan untuk dashboard.
 *  - reseller: hanya pesanan reguler
 *  - founder/team berizin orders.view: semua, dibatasi rentang tanggal (hemat kuota baca Firestore Spark)
 *  - opsi {buyerUid}: pesanan satu seller · {sellersOnly}: pesanan semua seller
 */
export function useOrders({ fromMs = 0, buyerUid = null, sellersOnly = false, max = 1500 } = {}) {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const canAll = user?.can?.('orders.view');
  const canSellers = user?.can?.('sellers.view');
  useEffect(() => {
    if (!user?.role) return;
    let q;
    if (user.role === 'reseller') q = query(collection(db, 'orders'), where('type', '==', 'regular'));
    else if ((buyerUid || sellersOnly) && !canSellers) { setLoading(false); return; }
    else if (buyerUid) q = query(collection(db, 'orders'), where('buyerUid', '==', buyerUid), where('buyerRole', '==', 'seller'), limit(max));
    else if (sellersOnly) q = query(collection(db, 'orders'), where('buyerRole', '==', 'seller'), limit(max));
    else if (canAll) q = fromMs ? query(collection(db, 'orders'), where('createdMs', '>=', fromMs), orderBy('createdMs', 'desc'), limit(max)) : query(collection(db, 'orders'), orderBy('createdMs', 'desc'), limit(max));
    else { setLoading(false); return; }
    setLoading(true);
    return onSnapshot(q, (s) => { setRows(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.createdMs - a.createdMs)); setError(''); setLoading(false); }, (e) => { setError(e.message); setLoading(false); });
  }, [user?.uid, user?.role, canAll, fromMs, buyerUid, sellersOnly, max]);
  return { rows, error, loading };
}

/** Modal: bottom-sheet di HP (mudah dijangkau jempol), dialog di tengah di layar besar. */
export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" className={`flex max-h-[92dvh] w-full animate-sheetUp flex-col rounded-t-3xl bg-white sm:max-h-[90vh] sm:animate-fadeUp sm:rounded-2xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}>
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4"><h3 className="font-bold">{title}</h3><button onClick={onClose} aria-label="Tutup" className="-mr-2 rounded-lg p-2 text-slate-400"><X size={20} /></button></div>
        <div className="overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export const PageHead = ({ kicker, title, sub, children }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div className="min-w-0">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-primary-600">{kicker}</div>
      <h1 className="mt-1 text-xl font-extrabold sm:text-2xl">{title}</h1>
      {sub && <p className="mt-1 text-xs text-slate-400">{sub}</p>}
    </div>
    {children}
  </div>
);

export const Th = ({ children, className = '' }) => <th className={`px-3 py-2.5 text-left text-[10px] font-bold uppercase tracking-wider text-slate-400 ${className}`}>{children}</th>;

/**
 * Daftar adaptif: tabel di layar ≥ md, kartu bertumpuk di HP (tanpa scroll horizontal).
 * cols: [{ h: 'Judul', cell: (row) => node, primary?: bool (jadi judul kartu), hideMobile?: bool, className? }]
 */
export function DataList({ cols, rows, rowKey = (r) => r.id, empty = 'Tidak ada data.', onRow }) {
  const primary = cols.find((c) => c.primary) || cols[0];
  const rest = cols.filter((c) => c !== primary && !c.hideMobile);
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-xs">
          <thead className="bg-primary-50"><tr>{cols.map((c) => <Th key={c.h} className={c.className}>{c.h}</Th>)}</tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={rowKey(r)} className={`border-b border-slate-50 ${onRow ? 'cursor-pointer hover:bg-primary-50/40' : ''}`} onClick={onRow ? () => onRow(r) : undefined}>
              {cols.map((c) => <td key={c.h} className={`px-3 py-3 align-middle ${c.className || ''}`}>{c.cell(r)}</td>)}
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div className="space-y-2.5 md:hidden">
        {rows.map((r) => (
          <div key={rowKey(r)} onClick={onRow ? () => onRow(r) : undefined} className={`rounded-xl border border-slate-100 bg-white p-3.5 ${onRow ? 'active:bg-primary-50/50' : ''}`}>
            <div className="text-sm font-semibold">{primary.cell(r)}</div>
            <dl className="mt-2 space-y-1.5 text-xs">
              {rest.map((c) => (
                <div key={c.h} className="flex items-center justify-between gap-3"><dt className="shrink-0 text-slate-400">{c.h}</dt><dd className="min-w-0 text-right">{c.cell(r)}</dd></div>
              ))}
            </dl>
          </div>
        ))}
      </div>
      {!rows.length && <div className="p-8 text-center text-xs text-slate-400">{empty}</div>}
    </>
  );
}

export const Stat = ({ label, value, sub, tone = '' }) => (
  <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-[0_1px_2px_rgba(20,17,43,.04)]">
    <div className="text-[11px] text-slate-400">{label}</div>
    <div className={`mt-1.5 truncate text-xl font-extrabold sm:text-2xl ${tone}`}>{value}</div>
    {sub && <div className="mt-0.5 text-[10px] text-slate-400">{sub}</div>}
  </div>
);

export const Empty = ({ icon: I, title, sub }) => (
  <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
    {I && <I size={28} className="mx-auto text-slate-300" />}
    <div className="mt-2 text-sm font-semibold text-slate-500">{title}</div>
    {sub && <div className="mt-1 text-xs text-slate-400">{sub}</div>}
  </div>
);

export const Spinner = () => <div className="p-10 text-center text-sm text-slate-400">Memuat…</div>;

/** Rentang tanggal + preset. Mengembalikan { range, bar } */
export const PRESETS = [['7', '7 hari'], ['30', '30 hari'], ['90', '90 hari'], ['month', 'Bulan ini'], ['all', 'Semua']];
export function rangeFor(preset, custom) {
  const day = 86400e3; const now = new Date();
  if (preset === 'custom') { const f = custom.from ? new Date(custom.from + 'T00:00:00').getTime() : 0; const t = custom.to ? new Date(custom.to + 'T23:59:59').getTime() : Date.now(); return { from: f, to: t }; }
  if (preset === 'all') return { from: 0, to: Date.now() };
  if (preset === 'month') return { from: new Date(now.getFullYear(), now.getMonth(), 1).getTime(), to: Date.now() };
  const d = new Date(); d.setHours(0, 0, 0, 0);
  return { from: d.getTime() - (Number(preset) - 1) * day, to: Date.now() };
}
