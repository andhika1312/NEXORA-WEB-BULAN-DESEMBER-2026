import { useCallback, useEffect, useRef, useState } from 'react';
import { collection, deleteDoc, doc, getDocs, limit, onSnapshot, orderBy, query, setDoc, updateDoc } from 'firebase/firestore';
import { Crown, Gift, ImagePlus, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../auth';
import { useStore } from '../data';
import { useToast } from '../components/Toast';
import { logActivity } from '../lib/activity';
import { api, Badge, btn, btn2, card, compressImage, Field, fmtDate, inputCls, rp, waLink } from '../lib/util';
import { DEFAULT_POINT_RATE } from '../../shared/store.js';
import { DataList, Modal, PageHead } from './hooks';

const SORTS = [['points', 'Poin terbanyak'], ['totalOrders', 'Transaksi terbanyak'], ['totalSpent', 'Belanja terbanyak']];
const MEDAL = ['🥇', '🥈', '🥉'];
const RSTATUS = { menunggu: ['Menunggu', 'amber'], diproses: ['Diproses', 'blue'], selesai: ['Selesai', 'green'], batal: ['Dibatalkan', 'red'] };
const blank = { name: '', type: 'merch', pointsCost: '', stock: '', image: '', description: '', active: true };

/** Leaderboard: koin (poin), jumlah transaksi, total belanja. Dibaca sekali (hemat kuota gratis); tombol segarkan untuk memuat ulang. */
export function Leaderboard({ top = 20 }) {
  const [by, setBy] = useState('points');
  const [rows, setRows] = useState(null); const [err, setErr] = useState('');
  const load = useCallback(() => {
    setRows(null);
    getDocs(query(collection(db, 'users'), orderBy(by, 'desc'), limit(top))).then((s) => { setRows(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((u) => u.role === 'customer')); setErr(''); }).catch((e) => setErr(e.message));
  }, [by, top]);
  useEffect(load, [load]);
  return (
    <div className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-bold"><Crown size={16} className="text-amber-500" /> Top leaderboard customer</h3>
        <div className="flex items-center gap-2"><select className={`${inputCls} !w-auto !py-2`} value={by} onChange={(e) => setBy(e.target.value)}>{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><button aria-label="Segarkan" className="rounded-lg border border-slate-200 p-2.5" onClick={load}><RefreshCw size={14} /></button></div>
      </div>
      {err && <div className="mt-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-600">{err}</div>}
      <div className="mt-3">{rows === null ? <div className="p-6 text-center text-xs text-slate-400">Memuat…</div> :
        <DataList rows={rows} empty="Belum ada customer dengan transaksi." cols={[
          { h: '#', cell: (u) => MEDAL[rows.indexOf(u)] || rows.indexOf(u) + 1, className: 'w-10' },
          { h: 'Customer', primary: true, cell: (u) => <><b>{u.name}</b><div className="text-[10px] font-normal text-slate-400">{u.email}</div></> },
          { h: 'Poin', cell: (u) => <b className={by === 'points' ? 'text-amber-600' : ''}>{(u.points || 0).toLocaleString('id-ID')}</b> },
          { h: 'Transaksi', cell: (u) => <span className={by === 'totalOrders' ? 'font-bold text-primary-600' : ''}>{u.totalOrders || 0}</span> },
          { h: 'Total belanja', cell: (u) => <span className={by === 'totalSpent' ? 'font-bold text-primary-600' : ''}>{rp(u.totalSpent || 0)}</span> },
          { h: 'WhatsApp', hideMobile: true, cell: (u) => (u.phoneNorm ? <a className="text-primary-600" href={waLink(u.phoneNorm, '')} target="_blank" rel="noreferrer">{u.phone}</a> : '—') },
        ]} />}</div>
    </div>
  );
}

function Rewards() {
  const { user } = useAuth(); const toast = useToast(); const fileRef = useRef();
  const [rows, setRows] = useState([]); const [f, setF] = useState(null); const [id, setId] = useState(null);
  useEffect(() => onSnapshot(collection(db, 'rewards'), (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.pointsCost - b.pointsCost)), () => {}), []);
  const open = (r) => { setId(r?.id || null); setF(r ? { ...blank, ...r, stock: r.stock ?? '' } : { ...blank }); };
  const save = async (e) => {
    e.preventDefault();
    const d = { name: f.name.trim(), type: f.type, pointsCost: Math.max(1, Number(f.pointsCost) || 0), stock: f.stock === '' ? null : Math.max(0, Number(f.stock)), image: f.image || '', description: f.description, active: f.active, updatedAt: Date.now() };
    try { if (id) await updateDoc(doc(db, 'rewards', id), d); else await setDoc(doc(collection(db, 'rewards')), { ...d, createdMs: Date.now() }); logActivity(user, id ? 'Ubah hadiah' : 'Tambah hadiah', d.name); toast('Hadiah disimpan'); setF(null); }
    catch (er) { toast(er.message, 'error'); }
  };
  return (
    <div className={card}>
      <div className="mb-3 flex items-center justify-between"><div><h3 className="font-bold">Katalog hadiah</h3><p className="text-[11px] text-slate-400">Item atau merchandise yang bisa ditukar dengan poin.</p></div><button className={btn} onClick={() => open(null)}><Plus size={14} /> Tambah hadiah</button></div>
      <DataList rows={rows} empty="Belum ada hadiah." cols={[
        { h: 'Hadiah', primary: true, cell: (r) => <div className="flex items-center gap-2.5"><span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary-50 text-primary-500">{r.image ? <img src={r.image} alt="" className="h-full w-full object-cover" /> : <Gift size={16} />}</span><b>{r.name}</b></div> },
        { h: 'Jenis', cell: (r) => (r.type === 'merch' ? 'Merchandise' : 'Item') }, { h: 'Harga poin', cell: (r) => <b className="text-amber-600">{r.pointsCost}</b> },
        { h: 'Stok', cell: (r) => (r.stock == null ? '∞' : r.stock <= 0 ? <Badge tone="red">Habis</Badge> : r.stock) }, { h: 'Status', cell: (r) => <Badge tone={r.active === false ? 'gray' : 'green'}>{r.active === false ? 'Nonaktif' : 'Aktif'}</Badge> },
        { h: 'Aksi', className: 'text-right', cell: (r) => <div className="flex justify-end gap-1 text-slate-400"><button aria-label="Ubah" className="p-2.5" onClick={() => open(r)}><Pencil size={16} /></button><button aria-label="Hapus" className="p-2.5 hover:text-rose-500" onClick={() => confirm(`Hapus hadiah ${r.name}?`) && deleteDoc(doc(db, 'rewards', r.id)).then(() => toast('Dihapus'))}><Trash2 size={16} /></button></div> },
      ]} />
      {f && <Modal title={id ? 'Ubah hadiah' : 'Tambah hadiah'} onClose={() => setF(null)}>
        <form onSubmit={save} className="space-y-3">
          <Field label="Nama hadiah *"><input required className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Jenis"><select className={inputCls} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="merch">Merchandise (butuh alamat)</option><option value="item">Item digital / layanan</option></select></Field>
            <Field label="Harga (poin) *"><input required type="number" inputMode="numeric" min="1" className={inputCls} value={f.pointsCost} onChange={(e) => setF({ ...f, pointsCost: e.target.value })} /></Field></div>
          <Field label="Stok" hint="Kosong = tanpa batas"><input type="number" inputMode="numeric" min="0" className={inputCls} value={f.stock} onChange={(e) => setF({ ...f, stock: e.target.value })} /></Field>
          <div><span className="mb-1 block text-xs font-semibold text-slate-600">Foto</span><div className="flex items-center gap-3"><div className="h-16 w-16 overflow-hidden rounded-xl bg-primary-50">{f.image ? <img src={f.image} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-slate-300"><ImagePlus /></div>}</div>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => { const x = e.target.files[0]; e.target.value = ''; if (x) try { setF({ ...f, image: await compressImage(x) }); } catch (er) { toast(er.message, 'error'); } }} /><button type="button" className={btn2} onClick={() => fileRef.current.click()}>Unggah</button><input className={inputCls} placeholder="atau URL gambar" value={f.image.startsWith('data:') ? '' : f.image} onChange={(e) => setF({ ...f, image: e.target.value })} /></div></div>
          <Field label="Deskripsi"><textarea rows={2} className={inputCls} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" className="h-4 w-4 accent-primary-600" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Aktif (tampil di customer)</label>
          <button className={`${btn} w-full`}>Simpan</button>
        </form></Modal>}
    </div>
  );
}

function Redemptions() {
  const { user } = useAuth(); const toast = useToast();
  const [rows, setRows] = useState([]); const [st, setSt] = useState('');
  useEffect(() => onSnapshot(query(collection(db, 'redemptions'), limit(300)), (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.createdMs - a.createdMs)), () => {}), []);
  const act = async (r, status) => { try { await api('manage-redemption', { id: r.id, status }, await user.getToken()); toast(`Penukaran → ${RSTATUS[status][0]}`); } catch (e) { toast(e.message, 'error'); } };
  const list = rows.filter((r) => !st || r.status === st);
  return (
    <div className={card}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Penukaran poin</h3><select className={`${inputCls} !w-auto`} value={st} onChange={(e) => setSt(e.target.value)}><option value="">Semua status</option>{Object.entries(RSTATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></div>
      <DataList rows={list} empty="Belum ada penukaran." cols={[
        { h: 'Hadiah', primary: true, cell: (r) => <><b>{r.rewardName}</b><div className="text-[10px] font-normal text-slate-400">{fmtDate(r.createdMs)} • {r.cost} poin</div></> },
        { h: 'Customer', cell: (r) => <>{r.userName}<div className="text-[10px] text-slate-400">{r.email}</div></> },
        { h: 'Kontak / alamat', cell: (r) => <><a className="text-primary-600" href={waLink(r.phone, `Halo ${r.userName}, penukaran hadiah ${r.rewardName} di Nexora Store.`)} target="_blank" rel="noreferrer">{r.phone}</a>{r.note && <div className="mt-0.5 max-w-[220px] whitespace-pre-line text-[10px] text-slate-500">{r.note}</div>}</> },
        { h: 'Status', cell: (r) => <Badge tone={RSTATUS[r.status]?.[1]}>{RSTATUS[r.status]?.[0]}</Badge> },
        { h: 'Aksi', className: 'text-right', cell: (r) => <div className="flex flex-wrap justify-end gap-1.5">
          {r.status === 'menunggu' && <button className={`${btn2} !px-3 !py-2 !text-[11px]`} onClick={() => act(r, 'diproses')}>Proses</button>}
          {['menunggu', 'diproses'].includes(r.status) && <button className={`${btn} !px-3 !py-2 !text-[11px]`} onClick={() => act(r, 'selesai')}>Selesai</button>}
          {['menunggu', 'diproses'].includes(r.status) && <button className="px-2 py-2 text-[11px] text-rose-500" onClick={() => confirm('Batalkan & kembalikan poin ke customer?') && act(r, 'batal')}>Batalkan</button>}</div> },
      ]} />
    </div>
  );
}

function Rules() {
  const { settings } = useStore(); const toast = useToast();
  const [s, setS] = useState(null);
  useEffect(() => { if (s === null) setS({ pointsEnabled: settings.pointsEnabled !== false, pointsRate: settings.pointsRate || DEFAULT_POINT_RATE }); }, [settings]); // eslint-disable-line
  if (!s) return null;
  const rate = Number(s.pointsRate) || DEFAULT_POINT_RATE;
  return (
    <div className={`${card} max-w-lg space-y-3`}>
      <h3 className="font-bold">Aturan poin</h3>
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" className="h-4 w-4 accent-primary-600" checked={s.pointsEnabled} onChange={(e) => setS({ ...s, pointsEnabled: e.target.checked })} /> Program poin aktif</label>
      <Field label="Rupiah per 1 poin" hint={`Contoh: belanja ${rp(rate * 25)} = 25 poin. Berlaku untuk transaksi baru yang diverifikasi. Seller tidak mendapat poin.`}><input type="number" min="1" className={inputCls} value={s.pointsRate} onChange={(e) => setS({ ...s, pointsRate: e.target.value })} /></Field>
      <button className={btn} onClick={() => setDoc(doc(db, 'settings', 'store'), { pointsEnabled: s.pointsEnabled, pointsRate: Math.max(1, Number(s.pointsRate) || DEFAULT_POINT_RATE) }, { merge: true }).then(() => toast('Aturan poin disimpan')).catch((e) => toast(e.message, 'error'))}>Simpan</button>
    </div>
  );
}

export default function Points() {
  const { user } = useAuth();
  const isDev = user.role === 'devweb';
  const tabs = [...(isDev ? [['top', 'Leaderboard']] : []), ['hadiah', 'Hadiah'], ['tukar', 'Penukaran'], ...(isDev ? [['aturan', 'Aturan poin']] : [])];
  const [tab, setTab] = useState(tabs[0][0]);
  return (
    <div>
      <PageHead kicker="Workspace / Poin & hadiah" title="Poin & hadiah" sub="Customer mendapat poin dari transaksi terverifikasi dan menukarnya dengan hadiah." />
      <div className="mb-4 flex gap-2 overflow-x-auto">{tabs.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`shrink-0 rounded-full px-4 py-2.5 text-xs font-semibold ${tab === k ? 'bg-primary-600 text-white' : 'bg-white text-slate-500'}`}>{l}</button>)}</div>
      {tab === 'top' && <Leaderboard />}{tab === 'hadiah' && <Rewards />}{tab === 'tukar' && <Redemptions />}{tab === 'aturan' && <Rules />}
    </div>
  );
}
