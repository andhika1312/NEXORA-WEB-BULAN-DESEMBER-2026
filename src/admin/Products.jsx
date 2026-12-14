import { useEffect, useRef, useState } from 'react';
import { collection, deleteDoc, doc, getDoc, increment, onSnapshot, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { ImagePlus, Minus, Pencil, Plus, Trash2 } from 'lucide-react';
import { db } from '../firebase';
import { useStore } from '../data';
import { useAuth } from '../auth';
import { useToast } from '../components/Toast';
import { logActivity } from '../lib/activity';
import { isSoldOut } from '../../shared/store.js';
import { Badge, btn, btn2, card, compressImage, Field, ICONS, inputCls, priceOf, rp } from '../lib/util';
import ProductVisual from '../components/ProductVisual';
import { DataList, Modal, PageHead } from './hooks';

const SEED_CATS = [['aplikasi-premium', 'Aplikasi premium', 'Sparkles'], ['layanan-digital', 'Layanan digital', 'Wand2'], ['template-desain', 'Template & desain', 'LayoutTemplate'], ['e-book-panduan', 'E-book & panduan', 'BookOpen'], ['kreator-editing', 'Kreator & editing', 'Play'], ['hiburan', 'Hiburan', 'Music'], ['produktivitas', 'Produktivitas', 'Package']];
const empty = { name: '', categoryId: '', type: 'regular', icon: 'Package', tagline: '', image: '', price: '', discount: 0, sellerPrice: '', sellerDiscount: 0, cost: '', stock: '', short: '', description: '', variantsText: '', benefitsText: '', notice: '', popular: false, active: true, fileUrl: '', fileName: '', version: '', size: '', license: 'Personal License' };
// satu baris varian: label|harga pelanggan|harga seller (opsional)|modal (opsional)
const parseV = (t) => t.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((a) => a[0] && a[1] !== undefined && a[1] !== '' && !Number.isNaN(Number(a[1])));
const num = (x) => (x === '' || x == null || Number.isNaN(Number(x)) ? null : Number(x));
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export default function Products() {
  const { products, categories } = useStore();
  const { user } = useAuth();
  const toast = useToast();
  const isDev = user.role === 'devweb';
  const canInfo = isDev || user.can('products.edit');
  const canPrice = user.can('products.price');
  const canStock = user.can('products.stock');
  const canCost = user.can('finance.profit');
  const [sp, setSp] = useState({});
  const [edit, setEdit] = useState(null);
  const [f, setF] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  useEffect(() => {
    if (!canPrice) return;
    return onSnapshot(collection(db, 'sellerPrices'), (s) => setSp(Object.fromEntries(s.docs.map((d) => [d.id, d.data()]))), () => {});
  }, [canPrice]);

  const open = async (p) => {
    setErr('');
    if (!p) { setF({ ...empty, categoryId: categories[0]?.id || '' }); return setEdit('new'); }
    const [file, seller, cost] = await Promise.all([
      isDev && p.type === 'file' ? getDoc(doc(db, 'productFiles', p.id)).catch(() => null) : null,
      canPrice ? getDoc(doc(db, 'sellerPrices', p.id)).catch(() => null) : null,
      canCost ? getDoc(doc(db, 'productCosts', p.id)).catch(() => null) : null,
    ]);
    const fd = file?.exists() ? file.data() : {}; const sd = seller?.exists() ? seller.data() : {}; const cd = cost?.exists() ? cost.data() : {};
    const variantsText = (p.variants || []).map((v, i) => [v.label, v.price, sd.variantPrices?.[i] ?? '', cd.variantCosts?.[i] ?? ''].join('|').replace(/\|+$/, '')).join('\n');
    setF({ ...empty, ...p, price: p.price ?? '', stock: p.stock ?? '', variantsText, benefitsText: (p.benefits || []).join('\n'), sellerPrice: sd.price ?? '', sellerDiscount: sd.discount ?? 0, cost: cd.cost ?? '',
      fileUrl: fd.url || '', fileName: fd.fileName || '', version: fd.version || '', size: fd.size || '', license: fd.license || 'Personal License' });
    setEdit(p.id);
  };

  const pickImage = async (e) => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    try { setF({ ...f, image: await compressImage(file) }); } catch (er) { toast(er.message, 'error'); }
  };

  const save = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const cat = categories.find((c) => c.id === f.categoryId);
      if (!cat) throw new Error('Pilih kategori terlebih dahulu (buat dulu di menu Kategori).');
      const vs = parseV(f.variantsText);
      const sPrice = num(f.sellerPrice);
      if (sPrice != null && Number(f.price) > 0 && sPrice > Number(f.price)) throw new Error('Harga seller lebih besar dari harga pelanggan. Periksa kembali.');
      const next = {
        name: f.name.trim(), categoryId: cat.id, categoryName: cat.name, type: f.type, icon: f.icon, tagline: f.tagline, image: f.image || '',
        price: Number(f.price) || 0, discount: Math.min(100, Math.max(0, Number(f.discount) || 0)), stock: f.stock === '' ? null : Math.max(0, Number(f.stock)),
        short: f.short, description: f.description, variants: vs.map(([label, price]) => ({ label, price: Number(price) })),
        benefits: f.benefitsText.split('\n').map((s) => s.trim()).filter(Boolean), notice: f.notice, popular: f.popular, active: f.active,
      };
      let ref;
      if (edit === 'new') {
        ref = doc(collection(db, 'products'));
        await setDoc(ref, { ...next, updatedAt: Date.now() });
      } else {
        ref = doc(db, 'products', edit);
        const orig = products.find((p) => p.id === edit) || {};
        // hanya kirim field yang berubah: Firestore Rules menilai izin per kelompok field
        const patch = Object.fromEntries(Object.entries(next).filter(([k, v]) => !same(v, orig[k] ?? null) && !(v === '' && orig[k] == null)));
        if (Object.keys(patch).length) await updateDoc(ref, { ...patch, updatedAt: Date.now() });
      }
      if (canPrice) await setDoc(doc(db, 'sellerPrices', ref.id), { price: sPrice, discount: Math.min(100, Math.max(0, Number(f.sellerDiscount) || 0)), variantPrices: vs.map((v) => num(v[2])), updatedAt: Date.now() });
      if (canCost) await setDoc(doc(db, 'productCosts', ref.id), { cost: num(f.cost), variantCosts: vs.map((v) => num(v[3])), updatedAt: Date.now() });
      if (isDev && f.type === 'file') await setDoc(doc(db, 'productFiles', ref.id), { url: f.fileUrl.trim(), fileName: f.fileName, version: f.version, size: f.size, license: f.license });
      logActivity(user, edit === 'new' ? 'Tambah produk' : 'Ubah produk', next.name);
      toast(edit === 'new' ? 'Produk ditambahkan' : 'Produk disimpan');
      setEdit(null);
    } catch (er) { setErr(er.code === 'permission-denied' ? 'Ditolak: kamu tidak punya izin untuk salah satu perubahan ini.' : er.message); }
    setBusy(false);
  };

  const quick = (p, patch, label) => updateDoc(doc(db, 'products', p.id), { ...patch, updatedAt: Date.now() }).then(() => { if (label) logActivity(user, label, p.name); }).catch((e) => toast(e.code === 'permission-denied' ? 'Ditolak: tidak punya izin' : e.message, 'error'));
  const del = async (p) => {
    if (!confirm(`Hapus ${p.name}? Harga seller & modalnya ikut terhapus. Riwayat transaksi tetap aman.`)) return;
    try { await deleteDoc(doc(db, 'products', p.id)); await Promise.all(['sellerPrices', 'productCosts', 'productFiles'].map((c) => deleteDoc(doc(db, c, p.id)).catch(() => {}))); logActivity(user, 'Hapus produk', p.name); toast('Produk dihapus'); }
    catch (e) { toast(e.message, 'error'); }
  };
  const seed = async () => {
    const b = writeBatch(db);
    SEED_CATS.forEach(([id, name, icon], i) => b.set(doc(db, 'categories', id), { name, icon, order: i }));
    await b.commit().then(() => toast('Kategori contoh dibuat. Tambahkan produk dengan tombol "Tambah produk".')).catch((e) => toast(e.message, 'error'));
  };

  const stockCell = (p) => (
    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
      {canStock && p.stock != null && <button aria-label="Kurangi stok" disabled={p.stock <= 0} className="rounded-md border border-slate-200 p-2 disabled:opacity-30" onClick={() => quick(p, { stock: increment(-1) })}><Minus size={13} /></button>}
      {canStock
        ? <input key={p.stock} type="number" inputMode="numeric" min="0" className="w-16 rounded-md border border-slate-200 px-2 py-2 text-center text-base sm:text-xs" defaultValue={p.stock ?? ''} placeholder="∞" onBlur={(e) => { const v = e.target.value === '' ? null : Math.max(0, Number(e.target.value)); if (v !== (p.stock ?? null)) quick(p, { stock: v }, 'Ubah stok'); }} />
        : <span className="font-semibold">{p.stock ?? '∞'}</span>}
      {canStock && p.stock != null && <button aria-label="Tambah stok" className="rounded-md border border-slate-200 p-2" onClick={() => quick(p, { stock: increment(1) })}><Plus size={13} /></button>}
    </div>
  );

  return (
    <div>
      <PageHead kicker="Workspace / Produk" title="Satu produk, dua harga." sub="Satu data & satu stok untuk pelanggan dan seller. Stok 0 otomatis menampilkan STOK HABIS; saat stok ditambah, produk tersedia lagi.">
        {canInfo && canPrice && <button className={btn} onClick={() => open(null)}><Plus size={14} /> Tambah produk</button>}
      </PageHead>
      {isDev && !categories.length && <div className={`${card} mb-5 flex flex-wrap items-center justify-between gap-3`}><div className="text-xs text-slate-500">Belum ada kategori. Buat di menu Kategori, atau isi kategori contoh.</div><button className={btn2} onClick={seed}>Isi kategori contoh</button></div>}
      <div className={card}>
        <DataList rows={products} empty="Belum ada produk." cols={[
          { h: 'Produk', primary: true, cell: (p) => <div className="flex items-center gap-2.5"><ProductVisual p={p} soldOut={isSoldOut(p)} compactOverlay iconSize={12} className="h-10 w-10 shrink-0 rounded-lg" /><b>{p.name}</b></div> },
          { h: 'Kategori', cell: (p) => <span className="text-slate-500">{p.categoryName}</span> },
          { h: 'Harga pelanggan', cell: (p) => <>{rp(priceOf(p).final)}{p.discount > 0 && <span className="ml-1 text-[10px] text-primary-600">-{p.discount}%</span>}</> },
          ...(canPrice ? [{ h: 'Harga seller', cell: (p) => (sp[p.id]?.price ? <span className="font-semibold text-teal-600">{rp(Math.round(sp[p.id].price * (100 - (sp[p.id].discount || 0)) / 100))}</span> : <span className="text-slate-300">belum diisi</span>) }] : []),
          { h: 'Stok', cell: stockCell },
          { h: 'Status', cell: (p) => (isSoldOut(p) ? <Badge tone="red">Habis (otomatis)</Badge> : canStock ? <button className="p-1" onClick={() => quick(p, { active: p.active === false }, p.active === false ? 'Aktifkan produk' : 'Nonaktifkan produk')}><Badge tone={p.active === false ? 'gray' : 'green'}>{p.active === false ? 'Nonaktif' : 'Aktif'}</Badge></button> : <Badge tone={p.active === false ? 'gray' : 'green'}>{p.active === false ? 'Nonaktif' : 'Aktif'}</Badge>) },
          { h: 'Aksi', className: 'text-right', cell: (p) => <div className="flex justify-end gap-1 text-slate-400">{(canInfo || canPrice) && <button aria-label="Ubah" onClick={() => open(p)} className="p-2.5 hover:text-primary-600"><Pencil size={16} /></button>}{isDev && <button aria-label="Hapus" onClick={() => del(p)} className="p-2.5 hover:text-rose-500"><Trash2 size={16} /></button>}</div> },
        ]} />
      </div>

      {edit && (
        <Modal wide title={edit === 'new' ? 'Tambah produk' : 'Ubah produk'} onClose={() => setEdit(null)}>
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <Field label="Nama produk *" className="sm:col-span-2"><input required disabled={!canInfo} className={inputCls} value={f.name} onChange={set('name')} /></Field>
            <div className="sm:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-slate-600">Foto produk</span>
              <div className="flex items-center gap-3">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-primary-50">{f.image ? <img src={f.image} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-slate-300"><ImagePlus /></div>}</div>
                <div className="min-w-0 flex-1 space-y-2">
                  <input disabled={!canInfo} className={inputCls} placeholder="Tempel URL gambar (https://…)" value={f.image.startsWith('data:') ? '' : f.image} onChange={set('image')} />
                  <div className="flex gap-2"><input ref={fileRef} type="file" accept="image/*" hidden onChange={pickImage} /><button type="button" disabled={!canInfo} className={`${btn2} !py-2 !text-xs`} onClick={() => fileRef.current.click()}>Unggah gambar</button>{f.image && <button type="button" disabled={!canInfo} className="text-xs text-rose-500" onClick={() => setF({ ...f, image: '' })}>Hapus foto</button>}</div>
                </div>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Unggahan otomatis diperkecil (maks ±110 KB) dan disimpan di Firestore karena Firebase Storage tidak gratis. Tanpa foto, ikon dipakai.</p>
            </div>
            <Field label="Kategori *"><select disabled={!canInfo} className={inputCls} value={f.categoryId} onChange={set('categoryId')}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <Field label="Jenis produk *"><select disabled={!canInfo} className={inputCls} value={f.type} onChange={set('type')}><option value="regular">Layanan reguler (diaktifkan admin/reseller)</option><option value="file">File digital (terkirim otomatis setelah bayar)</option></select></Field>

            <div className="grid gap-3 rounded-xl bg-primary-50 p-3 sm:col-span-2 sm:grid-cols-2">
              <div className="text-xs font-bold text-primary-700 sm:col-span-2">Harga — satu produk, dua harga {!canPrice && <span className="font-normal text-slate-400">(kamu tidak punya izin mengubah harga)</span>}</div>
              <Field label="Harga pelanggan (Rp) *"><input required disabled={!canPrice} type="number" inputMode="numeric" min="0" className={inputCls} value={f.price} onChange={set('price')} /></Field>
              <Field label="Diskon pelanggan (%)"><input disabled={!canPrice} type="number" inputMode="numeric" min="0" max="100" className={inputCls} value={f.discount} onChange={set('discount')} /></Field>
              <Field label="Harga seller (Rp)" hint="Kosong = seller membayar harga pelanggan"><input disabled={!canPrice} type="number" inputMode="numeric" min="0" className={inputCls} value={f.sellerPrice} onChange={set('sellerPrice')} /></Field>
              <Field label="Diskon seller (%) — opsional"><input disabled={!canPrice} type="number" inputMode="numeric" min="0" max="100" className={inputCls} value={f.sellerDiscount} onChange={set('sellerDiscount')} /></Field>
              {canCost && <Field label="Modal per unit (Rp) — hanya untuk laporan keuntungan" className="sm:col-span-2"><input type="number" inputMode="numeric" min="0" className={inputCls} value={f.cost} onChange={set('cost')} /></Field>}
            </div>

            <Field label="Stok" hint="Kosongkan = tanpa batas. 0 = otomatis STOK HABIS."><input disabled={!canStock} type="number" inputMode="numeric" min="0" className={inputCls} value={f.stock} onChange={set('stock')} /></Field>
            <Field label="Ikon (jika tanpa foto)"><select disabled={!canInfo} className={inputCls} value={f.icon} onChange={set('icon')}>{ICONS.map((i) => <option key={i}>{i}</option>)}</select></Field>
            <Field label="Label kecil (opsional)"><input disabled={!canInfo} className={inputCls} value={f.tagline} onChange={set('tagline')} placeholder="CREATE WITHOUT LIMITS" /></Field>
            <Field label="Deskripsi singkat"><input disabled={!canInfo} className={inputCls} value={f.short} onChange={set('short')} /></Field>
            <Field label="Deskripsi lengkap" className="sm:col-span-2"><textarea disabled={!canInfo} rows={3} className={inputCls} value={f.description} onChange={set('description')} /></Field>
            <Field label="Varian durasi / lisensi" hint={`Satu per baris: label|harga pelanggan|harga seller${canCost ? '|modal' : ''} — mis. 30 hari|45000|38000`} className="sm:col-span-2"><textarea disabled={!canPrice} rows={3} className={inputCls} value={f.variantsText} onChange={set('variantsText')} /></Field>
            <Field label="Yang didapatkan" hint="Satu poin per baris" className="sm:col-span-2"><textarea disabled={!canInfo} rows={3} className={inputCls} value={f.benefitsText} onChange={set('benefitsText')} /></Field>
            <Field label="Catatan sebelum membeli" className="sm:col-span-2"><textarea disabled={!canInfo} rows={2} className={inputCls} value={f.notice} onChange={set('notice')} /></Field>
            {f.type === 'file' && isDev && (
              <div className="space-y-3 rounded-xl bg-primary-50 p-3 sm:col-span-2">
                <div className="text-xs font-bold text-primary-700">File & akses unduhan (hanya dikirim setelah pembayaran lunas)</div>
                <Field label="Tautan unduhan *" hint="Google Drive / Mega / Dropbox dll. Tidak ditampilkan ke publik."><input required className={inputCls} value={f.fileUrl} onChange={set('fileUrl')} /></Field>
                <div className="grid gap-3 sm:grid-cols-4">
                  <Field label="Nama file"><input className={inputCls} value={f.fileName} onChange={set('fileName')} /></Field><Field label="Versi"><input className={inputCls} value={f.version} onChange={set('version')} /></Field>
                  <Field label="Ukuran"><input className={inputCls} value={f.size} onChange={set('size')} /></Field><Field label="Lisensi"><input className={inputCls} value={f.license} onChange={set('license')} /></Field>
                </div>
              </div>
            )}
            <label className="flex items-center gap-2 py-2 text-xs"><input type="checkbox" disabled={!canInfo} className="h-4 w-4 accent-primary-600" checked={f.popular} onChange={set('popular')} /> Tampilkan di “Paling dicari”</label>
            <label className="flex items-center gap-2 py-2 text-xs"><input type="checkbox" disabled={!canStock && !canInfo} className="h-4 w-4 accent-primary-600" checked={f.active} onChange={set('active')} /> Produk aktif (tampil di toko)</label>
            {err && <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-600 sm:col-span-2">{err}</div>}
            <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className={btn2} onClick={() => setEdit(null)}>Batal</button><button disabled={busy} className={btn}>{busy ? 'Menyimpan…' : 'Simpan'}</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
