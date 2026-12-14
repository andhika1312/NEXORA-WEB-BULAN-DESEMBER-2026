import { Link, useParams } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { useOrder, useStore } from '../data';
import { Badge, btn, btn2, card, Kicker, rp, waLink } from '../lib/util';

export default function Contact() {
  const { id } = useParams();
  const o = useOrder(id);
  const { settings } = useStore();
  if (!o) return <div className="p-10 text-center text-sm text-slate-400">{o === undefined ? 'Memuat…' : 'Pesanan tidak ditemukan.'}</div>;
  const msg = `Halo admin Nexora, saya ingin verifikasi pembelian.\nNo. pesanan: ${o.code}\nProduk: ${o.product.name}${o.product.variantLabel ? ' (' + o.product.variantLabel + ')' : ''}\nTotal: ${rp(o.total)}\nNama: ${o.buyer.name}`;
  return (
    <div className="mx-auto max-w-lg space-y-5">
      <div><Kicker>Verifikasi pembelian</Kicker><h1 className="mt-1 text-2xl font-extrabold">Hubungi admin Nexora.</h1><p className="mt-1 text-xs text-slate-400">Pilih kontak yang kamu mau. Sebutkan nomor pesanan agar admin bisa memverifikasi pembelianmu.</p></div>
      <div className={card}>
        <div className="flex items-center justify-between"><div><div className="text-sm font-bold">{o.product.name}</div><div className="text-[11px] text-slate-400">{o.code}</div></div><Badge s={o.status} /></div>
        <div className="mt-3 flex justify-between border-t border-slate-100 pt-3 text-xs"><span className="text-slate-400">Total</span><b className="text-primary-600">{rp(o.total)}</b></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {settings.waNumber
          ? <a className={`${btn} !bg-emerald-600 !py-4 hover:!bg-emerald-700`} href={waLink(settings.waNumber, msg)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp</a>
          : <div className={`${btn2} !py-4 opacity-50`}>WhatsApp belum diatur</div>}
        {settings.discordInvite
          ? <a className={`${btn} !bg-[#5865F2] !py-4 hover:!bg-[#4752c4]`} href={settings.discordInvite} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Discord</a>
          : <div className={`${btn2} !py-4 opacity-50`}>Discord belum diatur</div>}
      </div>
      <p className="text-center text-[11px] text-slate-400">Pembayaran hanya sah jika dikonfirmasi admin. Jangan bagikan kata sandi atau OTP.</p>
      <div className="text-center"><Link to={`/invoice/${id}`} className="text-xs font-semibold text-primary-600">Lihat invoice →</Link></div>
    </div>
  );
}
