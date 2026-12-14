import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, Copy, Download, MessageCircle, Ticket, XCircle } from 'lucide-react';
import { useOrder, useStore } from '../data';
import { api, btn, btn2, card, Kicker, rp, waLink } from '../lib/util';
import { useToast } from '../components/Toast';
import Steps, { FILE_STEPS, REG_STEPS } from '../components/Steps';
import Summary from '../components/Summary';

const PAID = ['dibayar', 'siap_diunduh', 'selesai'];

const sum = (o) => <Summary name={o.product.name} icon={o.product.icon} code={o.code} sub={`${o.product.variantLabel ? o.product.variantLabel + ' • ' : ''}${o.type === 'file' ? 'File digital' : 'Layanan digital'}`}
  base={o.subtotal} discount={o.discountAmount} discountPct={o.discountPercent} total={o.total} tier={o.buyerRole} />;

// Konfirmasi manual: data pesanan sudah masuk log Discord; pembeli menghubungi admin lewat Discord ticket / WhatsApp.
function ManualPanel({ order, token }) {
  const { settings } = useStore();
  const toast = useToast();
  const ticket = settings.discordTicketUrl || settings.discordInvite;
  const msg = `Halo admin Nexora, saya ingin konfirmasi pembayaran.\nNo. pesanan: ${order.code}\nProduk: ${order.product.name}${order.product.variantLabel ? ' (' + order.product.variantLabel + ')' : ''} ×${order.qty}\nTotal: ${rp(order.total)}\nNama: ${order.buyer.name}`;
  const ping = (channel) => { if (token) api('order-ping', { orderId: order.id, token, channel }).catch(() => {}); };
  const copy = () => navigator.clipboard.writeText(msg).then(() => toast('Pesan disalin — tempel di ticket Discord'));
  return (
    <div className={card}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-bold">Konfirmasi pembayaran ke admin</h3>
        <span className="flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-700"><Clock size={12} /> Menunggu konfirmasi</span>
      </div>
      <p className="mt-1 text-[11px] text-slate-400">Datamu sudah diterima admin. Bayar sesuai total di bawah, lalu hubungi admin lewat salah satu tombol untuk konfirmasi. Halaman ini berubah sendiri setelah admin mengonfirmasi.</p>
      <div className="mt-4 rounded-xl bg-primary-50 p-4"><div className="text-[11px] text-slate-400">Total pembayaran</div><div className="text-3xl font-extrabold text-primary-600">{rp(order.total)}</div><div className="mt-1 text-[11px] text-slate-500">No. pesanan <b>{order.code}</b> — sebutkan saat menghubungi admin.</div></div>
      {settings.qrisUrl && <img src={settings.qrisUrl} alt="QRIS pembayaran" className="mx-auto mt-4 max-h-64 rounded-xl border border-slate-100 p-2" />}
      {settings.payInfo && <p className="mt-3 whitespace-pre-line rounded-lg bg-slate-50 p-3 text-xs text-slate-600">{settings.payInfo}</p>}
      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        {ticket
          ? <a href={ticket} target="_blank" rel="noreferrer" onClick={() => { ping('discord'); copy(); }} className={`${btn} !bg-[#5865F2] !py-3.5 hover:!bg-[#4752c4]`}><Ticket size={16} /> Ticket Discord</a>
          : <div className={`${btn2} !py-3.5 opacity-50`}>Discord belum diatur</div>}
        {settings.waNumber
          ? <a href={waLink(settings.waNumber, msg)} target="_blank" rel="noreferrer" onClick={() => ping('wa')} className={`${btn} !bg-emerald-600 !py-3.5 hover:!bg-emerald-700`}><MessageCircle size={16} /> WhatsApp</a>
          : <div className={`${btn2} !py-3.5 opacity-50`}>WhatsApp belum diatur</div>}
      </div>
      <button onClick={copy} className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-primary-600"><Copy size={12} /> Salin pesan konfirmasi</button>
    </div>
  );
}

function DownloadBox({ id, token }) {
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  const load = () => { setErr(''); api('get-file', { orderId: id, token }).then(setRes).catch((e) => setErr(e.message)); };
  useEffect(() => { if (token) load(); }, [id, token]); // eslint-disable-line
  const link = `${location.origin}/bayar/${id}?t=${token}`;
  return (
    <div className={card}>
      <div className="flex items-center gap-3 text-emerald-700"><CheckCircle2 /><div><h3 className="font-bold">Pembayaran dikonfirmasi — file siap diunduh</h3><p className="text-[11px] text-slate-400">Terima kasih! Klik tombol di bawah untuk mengunduh.</p></div></div>
      {!token && <div className="mt-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">Buka halaman ini dari perangkat tempat kamu memesan, atau gunakan tautan pesanan lengkap (berisi kode akses). Butuh bantuan? Hubungi admin dengan menyebut nomor pesanan <b>{id}</b>.</div>}
      {res && (
        <div className="mt-4">
          <div className="text-sm font-bold">{res.fileName || 'File digital'}</div>
          <div className="text-[11px] text-slate-400">{[res.license, res.version && `Versi ${res.version}`, res.size].filter(Boolean).join(' • ')}</div>
          <a href={res.url} target="_blank" rel="noreferrer" className={`${btn} mt-3`}><Download size={14} /> Unduh file</a>
        </div>
      )}
      {err && <div className="mt-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600">{err} <button className="ml-2 font-semibold underline" onClick={load}>Coba lagi</button></div>}
      {token && <button className="mt-4 text-[11px] font-semibold text-primary-600" onClick={() => navigator.clipboard.writeText(link)}>Salin tautan pesanan (untuk mengunduh ulang kapan saja)</button>}
    </div>
  );
}

export function Pay() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const o = useOrder(id);
  const token = sp.get('t') || localStorage.getItem('nx_tok_' + id) || '';
  useEffect(() => { if (sp.get('t')) { localStorage.setItem('nx_tok_' + id, sp.get('t')); const ids = JSON.parse(localStorage.getItem('nx_orders') || '[]'); if (!ids.includes(id)) localStorage.setItem('nx_orders', JSON.stringify([...ids, id])); } }, [id]); // eslint-disable-line
  if (!o) return <div className="p-10 text-center text-sm text-slate-400">{o === undefined ? 'Memuat…' : 'Pesanan tidak ditemukan.'}</div>;

  const isFile = o.type === 'file';
  const paid = PAID.includes(o.status);
  const steps = isFile ? FILE_STEPS : REG_STEPS;

  return (
    <div className="space-y-5">
      <div>
        <Kicker>{paid ? 'Pesanan / Selesai' : 'Checkout / Pembayaran'}</Kicker>
        <h1 className="mt-1 text-2xl font-extrabold">{paid ? 'Terima kasih, pembayaranmu dikonfirmasi.' : 'Selesaikan pembayaranmu.'}</h1>
        <p className="mt-1 text-xs text-slate-400">No. pesanan {o.code}</p>
      </div>
      <Steps steps={steps} current={paid ? 2 : 1} />
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_300px]">
        <div className="space-y-5">
          {o.status === 'batal' && <div className={`${card} flex items-center gap-3 text-rose-600`}><XCircle /> <div><b>{o.cancelReason === 'kedaluwarsa' ? 'Waktu pembayaran habis' : 'Pesanan dibatalkan'}</b><div className="text-[11px] text-slate-400">{o.cancelReason === 'kedaluwarsa' ? 'Stok dilepas kembali. Jika kamu terlanjur membayar, pesanan akan diaktifkan otomatis. Atau buat pesanan baru dari katalog.' : 'Silakan buat pesanan baru dari katalog.'}</div></div></div>}
          {paid && isFile && <DownloadBox id={id} token={token} />}
          {paid && !isFile && (
            <div className={card}>
              <div className="flex items-center gap-3 text-emerald-700"><CheckCircle2 /><div><h3 className="font-bold">Pembayaran berhasil</h3><p className="text-[11px] text-slate-400">Pesananmu sedang diproses. Informasi aktivasi dikirim ke {o.buyer.email} dalam 1–24 jam.</p></div></div>
            </div>
          )}
          {o.status === 'menunggu_bayar' && <ManualPanel order={o} token={token} />}
          <div className="flex flex-wrap gap-2">
            <Link to={`/invoice/${id}`} className={btn2}>Lihat invoice</Link>
            <Link to={`/kontak/${id}`} className={btn2}>Butuh bantuan? Hubungi admin</Link>
            <Link to="/pesanan" className={btn2}>Pesanan saya</Link>
          </div>
        </div>
        {sum(o)}
      </div>
    </div>
  );
}
