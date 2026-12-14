import { useState } from 'react';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { Trash2 } from 'lucide-react';
import { db } from '../firebase';
import { useStore } from '../data';
import { btn, card, Field, Icon, ICONS, inputCls } from '../lib/util';
import { PageHead } from './hooks';

const slug = (s) => s.toLowerCase().replace(/&/g, 'dan').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function Categories() {
  const { categories, products } = useStore();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('Package');
  const [err, setErr] = useState('');
  const add = async (e) => {
    e.preventDefault(); setErr('');
    const id = slug(name);
    if (!id) return;
    try { await setDoc(doc(db, 'categories', id), { name: name.trim(), icon, order: Date.now() }); setName(''); } catch (er) { setErr(er.message); }
  };
  const del = async (c) => {
    if (products.some((p) => p.categoryId === c.id)) return setErr('Kategori masih dipakai produk. Pindahkan produknya dulu.');
    if (confirm(`Hapus kategori ${c.name}?`)) deleteDoc(doc(db, 'categories', c.id)).catch((e) => setErr(e.message));
  };
  return (
    <div>
      <PageHead kicker="Workspace / Kategori" title="Kategori utama" sub="Tambah kategori baru kapan saja — langsung muncul di beranda, katalog, dan sidebar toko." />
      {err && <div className="mb-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600">{err}</div>}
      <form onSubmit={add} className={`${card} mb-5 flex flex-wrap items-end gap-3`}>
        <Field label="Nama kategori" className="min-w-[200px] flex-1"><input required className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Game & top up" /></Field>
        <Field label="Ikon"><select className={inputCls} value={icon} onChange={(e) => setIcon(e.target.value)}>{ICONS.map((i) => <option key={i}>{i}</option>)}</select></Field>
        <button className={btn}>Tambah kategori</button>
      </form>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((c) => (
          <div key={c.id} className={`${card} flex items-center gap-3 !p-4`}>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-100 text-primary-600"><Icon name={c.icon} size={16} /></span>
            <div className="flex-1"><div className="text-sm font-semibold">{c.name}</div><div className="text-[10px] text-slate-400">{products.filter((p) => p.categoryId === c.id).length} produk</div></div>
            <button onClick={() => del(c)} className="text-slate-300 hover:text-rose-500"><Trash2 size={15} /></button>
          </div>
        ))}
      </div>
      {!categories.length && <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-400">Belum ada kategori. Tambahkan di atas, atau isi data contoh di halaman Produk.</div>}
    </div>
  );
}
