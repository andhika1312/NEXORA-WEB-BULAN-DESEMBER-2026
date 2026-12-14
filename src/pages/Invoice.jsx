import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Download, Image as Img } from 'lucide-react';
import { useOrder } from '../data';
import { Badge, btn, btn2, card, fmtDate, Kicker, rp } from '../lib/util';

export default function Invoice() {
  const { id } = useParams();
  const o = useOrder(id);
  const ref = useRef();
  const [busy, setBusy] = useState('');
  if (!o) return <div className="p-10 text-center text-sm text-slate-400">{o === undefined ? 'Memuat…' : 'Pesanan tidak ditemukan.'}</div>;

  const paid = ['dibayar', 'selesai', 'siap_diunduh'].includes(o.status);
  const date = new Date(o.createdMs);
  const ymd = date.toISOString().slice(0, 10).replaceAll('-', '');
  const no = `INV-${ymd}-${o.code.split('-').pop()}`;

  const snap = async () => {
    const { default: html2canvas } = await import('html2canvas');
    return html2canvas(ref.current, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
  };
  const savePng = async () => { setBusy('png'); const c = await snap(); const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = `${no}.png`; a.click(); setBusy(''); };
  const savePdf = async () => {
    setBusy('pdf');
    const c = await snap();
    const { jsPDF } = await import('jspdf');
    const w = 595; const h = (c.height * w) / c.width;
    const pdf = new jsPDF({ unit: 'pt', format: [w, Math.max(h, 400)] });
    pdf.addImage(c.toDataURL('image/png'), 'PNG', 0, 0, w, h);
    pdf.save(`${no}.pdf`);
    setBusy('');
  };

  return (
    <div className="space-y-5">
      <div><Kicker>Pesanan / Invoice</Kicker><h1 className="mt-1 text-2xl font-extrabold">Terima kasih, {o.buyer.name.split(' ')[0]}.</h1><p className="mt-1 text-xs text-slate-400">Simpan invoice ini untuk referensi pembelian.</p></div>
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_280px]">
        <div className={card}>
          <div ref={ref} className="bg-white p-2">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5"><img src="/logo.png" alt="" className="h-10 w-10 object-contain" /><div><div className="text-lg font-bold">Nexora Store</div><div className="text-[11px] text-slate-400">Kebutuhan digital, dalam satu tempat.</div></div></div>
              <div className="text-right"><div className="text-xl font-extrabold">INVOICE</div><Badge s={o.status} tone={paid ? 'green' : 'amber'}>{paid ? 'Dibayar' : 'Menunggu bayar'}</Badge></div>
            </div>
            <div className="my-4 h-0.5 bg-primary-600" />
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div><div className="text-[9px] font-bold tracking-wider text-slate-400">PEMBELI</div><div className="mt-1 font-bold">{o.buyer.name}</div>
                <div className="text-slate-500">{o.buyer.email}</div><div className="text-slate-500">{o.buyer.wa}</div>{o.buyer.discord && <div className="text-slate-500">Discord: {o.buyer.discord}</div>}</div>
              <dl className="space-y-1">{[['Nomor invoice', no], ['No. pesanan', o.code], ['Tanggal', fmtDate(o.createdMs)], ['Jenis', o.type === 'file' ? 'File digital' : 'Layanan reguler'], ...(o.buyerRole === 'seller' ? [['Tipe pembeli', `Seller ${o.buyerCode || ''}`.trim()]] : [])].map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-slate-400">{k}</dt><dd className="font-bold">{v}</dd></div>)}</dl>
            </div>
            <table className="mt-5 w-full text-xs">
              <thead className="bg-primary-50 text-[9px] tracking-wider text-slate-400"><tr><th className="p-2.5 text-left">PRODUK</th><th>QTY</th><th>HARGA</th><th className="text-right">SUBTOTAL</th></tr></thead>
              <tbody><tr><td className="p-2.5"><b>{o.product.name}</b><div className="text-[10px] text-slate-400">{o.product.variantLabel}</div></td><td className="text-center">{o.qty}</td><td className="text-center">{rp(o.product.unitPrice)}</td><td className="pr-2.5 text-right">{rp(o.subtotal)}</td></tr></tbody>
            </table>
            <dl className="mt-4 space-y-1.5 text-xs"><div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd className="font-semibold">{rp(o.subtotal)}</dd></div><div className="flex justify-between"><dt className="text-slate-500">Diskon produk ({o.discountPercent}%)</dt><dd className="font-semibold">−{rp(o.discountAmount)}</dd></div><div className="flex justify-between"><dt className="text-slate-500">Biaya layanan</dt><dd className="font-semibold">Rp0</dd></div></dl>
            <div className="mt-3 flex items-center justify-between rounded-xl bg-primary-100 px-4 py-4"><span className="text-xs font-bold text-primary-600">{paid ? 'Total dibayar' : 'Total tagihan'}</span><span className="text-2xl font-extrabold text-primary-600">{rp(o.total)}</span></div>
            <p className="mt-3 text-[9px] text-slate-400">Invoice ini sah setelah pembayaran terkonfirmasi oleh sistem Nexora Store.</p>
          </div>
        </div>
        <div className="space-y-4">
          <div className={card}>
            <h3 className="font-bold">{paid ? 'Pesanan sedang diproses' : 'Menunggu konfirmasi'}</h3>
            <p className="mt-2 text-[11px] text-slate-400">{o.type === 'file' ? 'File tersedia otomatis di halaman pesanan setelah pembayaran dikonfirmasi.' : 'Admin akan mengaktifkan layanan setelah pembayaran dikonfirmasi.'}</p>
            <div className="mt-4 flex flex-col gap-2">
              <button className={btn} disabled={!!busy} onClick={savePdf}><Download size={14} /> {busy === 'pdf' ? 'Membuat…' : 'Unduh PDF'}</button>
              <button className={btn2} disabled={!!busy} onClick={savePng}><Img size={14} /> {busy === 'png' ? 'Membuat…' : 'Simpan sebagai gambar'}</button>
              {!paid && <Link to={`/bayar/${id}`} className={btn}>Lanjutkan pembayaran</Link>}
              {paid && o.type === 'file' && <Link to={`/bayar/${id}`} className={btn}>Unduh file</Link>}
              <Link to={`/kontak/${id}`} className={btn2}>Hubungi admin</Link>
              <Link to="/katalog" className="text-center text-xs font-semibold text-primary-600">Kembali ke katalog</Link>
            </div>
          </div>
          <div className="rounded-xl bg-primary-50 p-4 text-[11px] text-primary-700"><b>Perlu bantuan pesanan?</b><br />Sertakan nomor {o.code} saat menghubungi admin agar lebih mudah ditelusuri.</div>
        </div>
      </div>
    </div>
  );
}
