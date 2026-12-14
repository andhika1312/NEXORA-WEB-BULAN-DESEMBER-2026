import { useState } from 'react';
import {
  Sparkles, LayoutTemplate, Music, Play, BookOpen, Wand2, Package, Gamepad2, Palette, Film, Code2, ShoppingBag,
} from 'lucide-react';
import { priceFor } from '../../shared/store.js';

const MAP = { Sparkles, LayoutTemplate, Music, Play, BookOpen, Wand2, Package, Gamepad2, Palette, Film, Code2, ShoppingBag };
export const ICONS = Object.keys(MAP);
export const Icon = ({ name, ...p }) => { const C = MAP[name] || Package; return <C {...p} />; };

export const rp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID');
export const fmtDate = (ms) => new Date(ms || Date.now()).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
export const waLink = (n, t) => `https://wa.me/${String(n || '').replace(/\D/g, '')}?text=${encodeURIComponent(t || '')}`;

/** Harga tier pelanggan (dipakai admin & kalkulasi netral). Untuk tampilan toko gunakan usePricer(). */
export const priceOf = (p, vi = 0) => priceFor(p, vi, null);

export const TINTS = [
  ['#E3EAFB', '#3F63B8'], ['#E4DBF8', '#6D45E8'], ['#DCF1E6', '#1F7A57'], ['#F3DDF6', '#8B3FA8'], ['#FDEBD9', '#C76A1C'],
];
export const tintFor = (cats, id) => TINTS[Math.max(0, cats.findIndex((c) => c.id === id)) % TINTS.length];

const TONE = {
  amber: 'bg-amber-50 text-amber-700', green: 'bg-emerald-50 text-emerald-700',
  blue: 'bg-sky-50 text-sky-700', red: 'bg-rose-50 text-rose-700', gray: 'bg-slate-100 text-slate-600',
};
export const STATUS = {
  menunggu_bayar: ['Menunggu bayar', 'amber'], menunggu_kode: ['Menunggu kode', 'amber'], dibayar: ['Dibayar', 'green'],
  siap_diunduh: ['Siap diunduh', 'blue'], selesai: ['Selesai', 'green'], batal: ['Dibatalkan', 'red'],
};
export const Badge = ({ s, children, tone }) => {
  const [label, t] = STATUS[s] || [children, tone || 'gray'];
  return <span className={`inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold ${TONE[tone || t]}`}>{children || label}</span>;
};

export function useList(key) {
  const [list, setList] = useState(() => { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } });
  const set = (v) => { setList(v); localStorage.setItem(key, JSON.stringify(v)); };
  return [list, set];
}

export const PAID_STATUS = ['dibayar', 'siap_diunduh', 'selesai'];

/** Perkecil gambar di browser lalu jadikan data URL kecil (Firebase Storage tidak gratis; dokumen Firestore maks 1 MB). */
export function compressImage(file, { max = 640, quality = 0.8, limitKB = 110 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('File harus berupa gambar'));
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      let q = quality, out = c.toDataURL('image/webp', q);
      while (out.length * 0.75 > limitKB * 1024 && q > 0.35) { q -= 0.1; out = c.toDataURL('image/webp', q); }
      if (out.length * 0.75 > limitKB * 1024) return reject(new Error(`Gambar masih terlalu besar (>${limitKB} KB). Pakai gambar lebih kecil atau tempel URL gambar.`));
      resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Gambar tidak bisa dibaca')); };
    img.src = url;
  });
}

export async function api(fn, body, token) {
  const r = await fetch('/.netlify/functions/' + fn, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => null);
  if (!j) throw new Error(`Server tidak merespons dengan benar (HTTP ${r.status}). Pastikan situs di-deploy lewat Git/Netlify CLI agar Functions aktif, bukan drag-drop folder dist atau npm run dev.`);
  if (!r.ok) throw new Error(j.error || 'Terjadi kesalahan');
  return j;
}

export const inputCls = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base outline-none sm:text-sm focus:border-primary-500 focus:ring-2 focus:ring-primary-100 disabled:bg-slate-50';
export const btn = 'inline-flex items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-700 active:scale-[.98] disabled:opacity-50 disabled:active:scale-100';
export const btn2 = 'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-primary-600 transition hover:bg-primary-50 active:scale-[.98] disabled:opacity-50 disabled:active:scale-100';
export const card = 'rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(20,17,43,.04)] border border-slate-100';

export const Field = ({ label, hint, children, className = '' }) => (
  <label className={`block ${className}`}>
    <span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-[11px] text-slate-400">{hint}</span>}
  </label>
);

export const Kicker = ({ children }) => <div className="text-[11px] font-semibold uppercase tracking-wider text-primary-600">{children}</div>;
