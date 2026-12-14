import { useState } from 'react';
import { doc, runTransaction } from 'firebase/firestore';
import { Download } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../auth';
import { useToast } from '../components/Toast';
import { api, Badge, btn, btn2, card, fmtDate, inputCls, rp, STATUS } from '../lib/util';
import { DataList, Modal, PageHead, rangeFor, PRESETS, useOrders } from './hooks';

const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export default function Transactions() {
  const { user } = useAuth();
  const toast = useToast();
  const [preset, setPreset] = useState('30');
  const range = rangeFor(preset, {});
  const { rows, error } = useOrders({ fromMs: preset === 'all' ? 0 : range.from });
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [buyer, setBuyer] = useState('');   // '' | customer | seller
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(null);
  const [busy, setBusy] = useState('');
  const isReseller = user.role === 'reseller';
  const manage = user.can('orders.manage');

  const list = rows.filter((o) => (!status || o.status === status) && (!type || o.type === type) && (!buyer || (o.buyerRole || 'customer') === buyer)
    && (!q || (o.code + o.buyer.name + o.product.name + (o.buyer.email || '') + (o.buyerCode || '')).toLowerCase().includes(q.toLowerCase())));
  const cur = sel && rows.find((o) => o.id === sel);

  // Semua perubahan status lewat server (izin, transisi sah, & pengembalian stok saat batal diverifikasi di sana)
  const setSt = async (o, s) => {
    setBusy(o.id + s);
    try { await api('manage-order', { orderId: o.id, status: s }, await user.getToken()); toast(`Pesanan ${o.code} → ${STATUS[s]?.[0] || s}`); }
    catch (e) { toast(e.message, 'error'); }
    setBusy('');
  };
  const claim = async (o) => {
    try {
      await runTransaction(db, async (t) => {
        const r = doc(db, 'orders', o.id); const s = await t.get(r); const d = s.data();
        if (d.claimedBy && d.claimedBy !== user.uid) throw new Error('Pesanan sudah diambil reseller lain.');
        t.update(r, { claimedBy: user.uid, claimedByName: user.name, claimedAt: Date.now(), updatedAt: Date.now() });
      });
      toast('Pesanan diambil');
    } catch (e) { toast(e.message, 'error'); }
  };

  const exportCsv = () => {
    const head = ['No. pesanan', 'Tanggal', 'Status', 'Jenis', 'Tipe pembeli', 'Kode seller', 'Pembeli', 'Email', 'Produk', 'Varian', 'Qty', 'Harga satuan', 'Diskon %', 'Total'];
    const lines = list.map((o) => [o.code, new Date(o.createdMs).toISOString(), o.status, o.type, o.buyerRole || 'customer', o.buyerCode || '', o.buyer.name, o.buyer.email, o.product.name, o.product.variantLabel, o.qty, o.product.unitPrice, o.discountPercent, o.total].map(csvCell).join(','));
    const blob = new Blob(['\ufeff' + [head.map(csvCell).join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `transaksi-nexora-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(a.href);
  };

  const actions = (o) => {
    const mine = o.claimedBy === user.uid;
    if (isReseller) {
      if (!o.claimedBy) return <button className={`${btn} !px-3 !py-2 !text-[11px]`} onClick={(e) => { e.stopPropagation(); claim(o); }}>Ambil</button>;
      if (!mine) return <span className="text-[11px] text-slate-400">Diambil {o.claimedByName}</span>;
      return o.status === 'dibayar' ? <button className={`${btn2} !px-3 !py-2 !text-[11px]`} disabled={!!busy} onClick={(e) => { e.stopPropagation(); setSt(o, 'selesai'); }}>Selesai</button> : null;
    }
    if (!manage) return <span className="text-[11px] text-slate-300">—</span>;
    return (
      <div className="flex flex-wrap items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
        {(o.status === 'menunggu_bayar' || (o.status === 'batal' && o.cancelReason === 'kedaluwarsa')) && <button className={`${btn} !px-3 !py-2 !text-[11px]`} disabled={!!busy} onClick={() => setSt(o, 'dibayar')}>Konfirmasi pembayaran</button>}
        {(o.status === 'dibayar' || o.status === 'siap_diunduh') && <button className={`${btn2} !px-3 !py-2 !text-[11px]`} disabled={!!busy} onClick={() => setSt(o, 'selesai')}>Selesai</button>}
        {!['batal', 'selesai'].includes(o.status) && <button className="px-2 py-2 text-[11px] text-rose-500" disabled={!!busy} onClick={() => confirm('Batalkan pesanan ini? Stok yang ditahan dikembalikan.') && setSt(o, 'batal')}>Batalkan</button>}
      </div>
    );
  };

  return (
    <div>
      <PageHead kicker="Workspace / Transaksi" title="Transaksi" sub={isReseller ? 'Ambil pesanan layanan reguler yang belum ditangani, lalu proses sampai selesai.' : 'Pantau dan kelola semua pesanan masuk — pelanggan maupun seller.'}>
        {user.can('finance.view') && <button className={btn2} onClick={exportCsv}><Download size={14} /> Unduh CSV</button>}
      </PageHead>
      {error && <div className="mb-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600">{error}</div>}
      <div className={card}>
        <div className="mb-4 grid gap-2 sm:flex sm:flex-wrap">
          <input className={`${inputCls} sm:max-w-xs`} placeholder="Cari no. pesanan, pembeli, produk, kode seller…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className={`${inputCls} sm:!w-auto`} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Semua status</option>{Object.entries(STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
          {!isReseller && <select className={`${inputCls} sm:!w-auto`} value={type} onChange={(e) => setType(e.target.value)}><option value="">Semua jenis</option><option value="regular">Reguler</option><option value="file">File digital</option></select>}
          {!isReseller && <select className={`${inputCls} sm:!w-auto`} value={buyer} onChange={(e) => setBuyer(e.target.value)}><option value="">Semua penjualan</option><option value="customer">Penjualan pelanggan</option><option value="seller">Penjualan seller</option></select>}
          {!isReseller && <select className={`${inputCls} sm:!w-auto`} value={preset} onChange={(e) => setPreset(e.target.value)}>{PRESETS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}
        </div>
        <DataList rows={list} empty="Tidak ada transaksi." onRow={(o) => setSel(o.id)} cols={[
          { h: 'No. pesanan', primary: true, cell: (o) => <><span className="font-semibold text-primary-600">{o.code}</span><div className="text-[10px] font-normal text-slate-400">{fmtDate(o.createdMs)}</div></> },
          { h: 'Pembeli', cell: (o) => <>{o.buyer.name}{o.buyerRole === 'seller' && <span className="ml-1.5 rounded bg-primary-600 px-1 py-0.5 text-[9px] font-bold text-white">SELLER</span>}</> },
          { h: 'Produk', cell: (o) => <>{o.product.name}{o.product.variantLabel ? ` • ${o.product.variantLabel}` : ''}{o.qty > 1 ? ` ×${o.qty}` : ''}</> },
          { h: 'Total', cell: (o) => <b>{rp(o.total)}</b> },
          { h: 'Status', cell: (o) => <><Badge s={o.status} />{o.claimedByName && <div className="mt-0.5 text-[10px] text-slate-400">oleh {o.claimedByName}</div>}</> },
          { h: 'Aksi', className: 'text-right', cell: actions },
        ]} />
      </div>
      {cur && (
        <Modal title={`Pesanan ${cur.code}`} onClose={() => setSel(null)}>
          <dl className="space-y-2 text-xs">
            {[['Produk', cur.product.name + (cur.product.variantLabel ? ` (${cur.product.variantLabel})` : '')], ['Jumlah', cur.qty], ['Harga satuan (saat transaksi)', rp(cur.product.unitPrice)], ['Diskon', cur.discountPercent ? `${cur.discountPercent}% (−${rp(cur.discountAmount)})` : null], ['Total', rp(cur.total)], ['Tipe pembeli', cur.buyerRole === 'seller' ? `Seller ${cur.buyerCode || ''}` : 'Pelanggan'], ['ID pembeli', cur.buyerUid], ['Pembeli', cur.buyer.name], ['WhatsApp', cur.buyer.wa], ['Email', cur.buyer.email], ['Discord', cur.buyer.discord], ['Catatan', cur.buyer.note], ['Tanggal', fmtDate(cur.createdMs)], ['ID transaksi', cur.id], ['Alasan batal', cur.cancelReason]].filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4"><dt className="shrink-0 text-slate-400">{k}</dt><dd className="break-all text-right font-semibold">{v}</dd></div>
            ))}
          </dl>
          {cur.stockIssue && <div className="mt-3 rounded-lg bg-amber-50 p-3 text-[11px] text-amber-800">⚠️ Stok tidak cukup saat pembayaran masuk — hubungi pembeli / lakukan refund.</div>}
          <div className="mt-4 flex items-center justify-between gap-2"><Badge s={cur.status} />{actions(cur)}</div>
        </Modal>
      )}
    </div>
  );
}
