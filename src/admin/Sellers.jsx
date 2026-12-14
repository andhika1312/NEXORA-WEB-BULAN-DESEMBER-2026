import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, KeyRound, Plus, Power, Trash2, UserPlus } from 'lucide-react';
import { useAuth } from '../auth';
import { useToast } from '../components/Toast';
import { api, Badge, btn, btn2, card, Field, fmtDate, inputCls, rp } from '../lib/util';
import { DataList, Empty, Modal, PageHead, Spinner, Stat, useOrders } from './hooks';
import { isPaid } from './analytics';
import { genPassword, useUsers } from './users';

const statsFor = (rows) => { const paid = rows.filter(isPaid); return { orders: rows.length, paid: paid.length, spent: paid.reduce((n, o) => n + o.total, 0), qty: paid.reduce((n, o) => n + o.qty, 0), last: rows[0]?.createdMs || 0 }; };

function useSellerActions(user) {
  const toast = useToast();
  return async (body, ok) => { try { const r = await api('manage-user', body, await user.getToken()); toast(ok); return r; } catch (e) { toast(e.message, 'error'); return null; } };
}

export function SellerList() {
  const { user } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const isDev = user.role === 'devweb';
  const { rows: sellers, err } = useUsers(user, 'seller');
  const { rows: orders } = useOrders({ sellersOnly: true });
  const act = useSellerActions(user);
  const [q, setQ] = useState('');
  const [add, setAdd] = useState(null);
  const [made, setMade] = useState(null);
  const [busy, setBusy] = useState(false);
  const byUid = useMemo(() => { const m = {}; orders.forEach((o) => { (m[o.buyerUid] ||= []).push(o); }); return m; }, [orders]);
  const list = sellers.filter((s) => !q || (s.name + s.email + (s.sellerCode || '')).toLowerCase().includes(q.toLowerCase())).sort((a, b) => (b.createdMs || 0) - (a.createdMs || 0));

  const create = async (e) => {
    e.preventDefault(); setBusy(true);
    const r = await act({ action: 'create', role: 'seller', ...add }, 'Akun seller dibuat');
    setBusy(false);
    if (r) { setMade({ ...add, sellerCode: r.sellerCode }); setAdd(null); }
  };
  const copy = (t) => navigator.clipboard.writeText(t).then(() => toast('Disalin'));

  return (
    <div>
      <PageHead kicker="Workspace / Seller" title="Manajemen seller" sub="Akun seller membeli dengan harga khusus seller. Satu katalog, satu stok.">
        {isDev && <button className={btn} onClick={() => setAdd({ name: '', email: '', phone: '', password: genPassword() })}><UserPlus size={14} /> Tambah seller</button>}
      </PageHead>
      {err && <div className="mb-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600">{err}</div>}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total seller" value={sellers.length} /><Stat label="Seller aktif" value={sellers.filter((s) => s.active !== false).length} tone="text-emerald-600" />
        <Stat label="Total transaksi seller" value={orders.length} /><Stat label="Omzet seller" value={rp(statsFor(orders).spent)} tone="text-primary-600" />
      </div>
      <div className={card}>
        <input className={`${inputCls} mb-4 sm:max-w-xs`} placeholder="Cari nama, email, kode seller…" value={q} onChange={(e) => setQ(e.target.value)} />
        <DataList rows={list} empty="Belum ada seller." onRow={(s) => nav(`/admin/seller/${s.id}`)} cols={[
          { h: 'Seller', primary: true, cell: (s) => <><span className="font-semibold">{s.name}</span><div className="text-[10px] font-normal text-slate-400">{s.email}</div></> },
          { h: 'Kode', cell: (s) => <code className="rounded bg-primary-50 px-1.5 py-0.5 text-[11px] font-bold text-primary-600">{s.sellerCode || '—'}</code> },
          { h: 'Status', cell: (s) => <Badge tone={s.active === false ? 'red' : 'green'}>{s.active === false ? 'Nonaktif' : 'Aktif'}</Badge> },
          { h: 'Transaksi', cell: (s) => statsFor(byUid[s.id] || []).orders },
          { h: 'Total belanja', cell: (s) => <b>{rp(statsFor(byUid[s.id] || []).spent)}</b> },
          { h: 'Daftar', cell: (s) => fmtDate(s.createdMs) },
        ]} />
      </div>

      {add && (
        <Modal title="Tambah seller" onClose={() => setAdd(null)}>
          <form onSubmit={create} className="space-y-3">
            <Field label="Nama *"><input required className={inputCls} value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} /></Field>
            <Field label="Email login *"><input required type="email" className={inputCls} value={add.email} onChange={(e) => setAdd({ ...add, email: e.target.value })} /></Field>
            <Field label="Nomor WhatsApp"><input inputMode="tel" className={inputCls} value={add.phone} onChange={(e) => setAdd({ ...add, phone: e.target.value })} /></Field>
            <Field label="Kata sandi awal *" hint="Minimal 8 karakter. Tidak disimpan di database — salin & berikan ke seller."><div className="flex gap-2"><input required minLength={8} className={inputCls} value={add.password} onChange={(e) => setAdd({ ...add, password: e.target.value })} /><button type="button" className={btn2} onClick={() => setAdd({ ...add, password: genPassword() })}>Acak</button></div></Field>
            <button disabled={busy} className={`${btn} w-full`}>{busy ? 'Membuat…' : 'Buat akun seller'}</button>
          </form>
        </Modal>
      )}
      {made && (
        <Modal title="Akun seller dibuat" onClose={() => setMade(null)}>
          <p className="text-xs text-slate-500">Kirim data ini ke seller. <b>Kata sandi hanya tampil sekali</b> dan tidak bisa dilihat lagi.</p>
          <dl className="mt-3 space-y-2 rounded-xl bg-primary-50 p-3 text-xs">
            {[['Halaman login', `${location.origin}/seller/masuk`], ['Email', made.email], ['Kata sandi', made.password], ['Kode seller', made.sellerCode]].map(([k, v]) => <div key={k} className="flex items-center justify-between gap-2"><dt className="text-slate-400">{k}</dt><dd className="break-all font-mono font-semibold">{v}</dd></div>)}
          </dl>
          <button className={`${btn} mt-3 w-full`} onClick={() => copy(`NEXORA STORE — akun seller\nLogin: ${location.origin}/seller/masuk\nEmail: ${made.email}\nKata sandi: ${made.password}\nKode seller: ${made.sellerCode}`)}><Copy size={14} /> Salin semua</button>
        </Modal>
      )}
    </div>
  );
}

export function SellerDetail() {
  const { uid } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const { rows: sellers } = useUsers(user, 'seller');
  const { rows: orders, loading } = useOrders({ buyerUid: uid });
  const act = useSellerActions(user);
  const isDev = user.role === 'devweb';
  const [edit, setEdit] = useState(null);
  const [pw, setPw] = useState(null);
  const s = sellers.find((x) => x.id === uid);
  const st = statsFor(orders);
  const top = useMemo(() => { const m = {}; orders.filter(isPaid).forEach((o) => { m[o.product.name] = (m[o.product.name] || 0) + o.qty; }); return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 5); }, [orders]);
  if (!s) return loading ? <Spinner /> : <Empty title="Seller tidak ditemukan" sub={<Link to="/admin/seller" className="text-primary-600">← Kembali</Link>} />;
  const off = s.active === false;

  return (
    <div>
      <Link to="/admin/seller" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-primary-600"><ArrowLeft size={13} /> Semua seller</Link>
      <PageHead kicker={`Seller / ${s.sellerCode || ''}`} title={s.name} sub={`${s.email}${s.phone ? ' • ' + s.phone : ''} • terdaftar ${fmtDate(s.createdMs)}`}>
        <Badge tone={off ? 'red' : 'green'}>{off ? 'Nonaktif' : 'Aktif'}</Badge>
      </PageHead>
      {isDev && (
        <div className="mb-5 flex flex-wrap gap-2">
          <button className={btn2} onClick={() => setEdit({ name: s.name, phone: s.phone || '' })}>Edit data</button>
          <button className={btn2} onClick={() => setPw(genPassword())}><KeyRound size={14} /> Atur ulang sandi</button>
          <button className={btn2} onClick={async () => { if (!off && !confirm('Nonaktifkan seller ini? Ia tidak bisa login & membeli dengan harga seller.')) return; await act({ action: 'setActive', uid, active: off }, off ? 'Seller diaktifkan' : 'Seller dinonaktifkan'); }}><Power size={14} /> {off ? 'Aktifkan kembali' : 'Nonaktifkan'}</button>
          <button className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-600" onClick={async () => { if (confirm(`Hapus akses ${s.name}? Akun login dihapus; riwayat transaksinya tetap tersimpan.`) && (await act({ action: 'delete', uid }, 'Akses seller dihapus'))) nav('/admin/seller'); }}><Trash2 size={14} /> Hapus akses</button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total transaksi" value={st.orders} sub={`${st.paid} berhasil`} /><Stat label="Total belanja" value={rp(st.spent)} tone="text-primary-600" />
        <Stat label="Produk dibeli" value={st.qty} /><Stat label="Transaksi terakhir" value={st.last ? fmtDate(st.last) : '—'} />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_280px]">
        <div className={card}>
          <h3 className="mb-3 font-bold">Riwayat transaksi</h3>
          <DataList rows={orders} empty="Belum ada transaksi." cols={[
            { h: 'No. pesanan', primary: true, cell: (o) => <><span className="font-semibold text-primary-600">{o.code}</span><div className="text-[10px] font-normal text-slate-400">{fmtDate(o.createdMs)}</div></> },
            { h: 'Produk', cell: (o) => `${o.product.name}${o.qty > 1 ? ` ×${o.qty}` : ''}` }, { h: 'Harga satuan', cell: (o) => rp(o.product.unitPrice) },
            { h: 'Total', cell: (o) => <b>{rp(o.total)}</b> }, { h: 'Status', cell: (o) => <Badge s={o.status} /> },
          ]} />
        </div>
        <div className={card}><h3 className="font-bold">Produk teratas</h3><ul className="mt-3 divide-y divide-slate-50 text-xs">{top.map(([n, q]) => <li key={n} className="flex justify-between py-2.5"><span className="font-semibold">{n}</span><span className="text-slate-500">{q}×</span></li>)}</ul>{!top.length && <div className="py-6 text-center text-xs text-slate-400">Belum ada data.</div>}</div>
      </div>
      {edit && <Modal title="Edit seller" onClose={() => setEdit(null)}><form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'update', uid, ...edit }, 'Data seller disimpan')) setEdit(null); }}>
        <Field label="Nama"><input required className={inputCls} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
        <Field label="Nomor WhatsApp"><input className={inputCls} value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field><button className={`${btn} w-full`}>Simpan</button></form></Modal>}
      {pw != null && <Modal title="Atur ulang kata sandi" onClose={() => setPw(null)}><form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'setPassword', uid, password: pw }, 'Kata sandi diatur ulang')) { navigator.clipboard?.writeText(pw); setPw(null); } }}>
        <Field label="Kata sandi baru" hint="Seller akan keluar dari semua perangkat. Sandi disalin saat disimpan; berikan ke seller."><div className="flex gap-2"><input required minLength={8} className={inputCls} value={pw} onChange={(e) => setPw(e.target.value)} /><button type="button" className={btn2} onClick={() => setPw(genPassword())}>Acak</button></div></Field><button className={`${btn} w-full`}>Simpan & salin</button></form></Modal>}
    </div>
  );
}
