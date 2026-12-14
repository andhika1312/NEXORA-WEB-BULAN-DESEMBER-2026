import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { Logo } from '../components/Shell';
import { btn, card, Field, inputCls } from '../lib/util';
import { configured } from '../firebase';

// Dipakai untuk /admin/masuk (Founder, Team, Pemroses pesanan) dan /seller/masuk (Seller).
export default function Login({ mode = 'admin' }) {
  const seller = mode === 'seller';
  const { user, login, logout, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && user) {
    if (user.role && user.active) {
      if (seller && user.role === 'seller') return <Navigate to="/seller" replace />;
      if (!seller && user.role !== 'seller') return <Navigate to="/admin" replace />;
    }
  }
  const wrong = user && user.role && user.active && (seller ? user.role !== 'seller' : user.role === 'seller');
  const off = user && user.hasProfile && !user.active;

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await login(email, pw); } catch { setErr('Email atau kata sandi salah.'); }
    setBusy(false);
  };
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-br from-primary-50 to-canvas p-4">
      <form onSubmit={submit} className={`${card} w-full max-w-sm animate-fadeUp space-y-4`}>
        <Logo sub={seller ? 'AKUN SELLER' : 'ADMIN WORKSPACE'} />
        <div>
          <h1 className="text-xl font-extrabold">{seller ? 'Masuk akun seller' : 'Masuk dashboard'}</h1>
          <p className="mt-1 text-xs text-slate-400">{seller ? 'Lihat harga khusus seller dan riwayat transaksimu.' : 'Untuk Founder, Team, dan pemroses pesanan.'}</p>
        </div>
        {!configured && <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-700">Firebase belum dikonfigurasi. Isi file .env (lihat README).</div>}
        {wrong && <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">Akun ini bukan akun {seller ? 'seller' : 'admin'}. <Link className="font-semibold underline" to={user.role === 'customer' ? '/akun' : seller ? '/admin' : '/seller'}>Buka akunmu</Link> atau <button type="button" className="font-semibold underline" onClick={logout}>keluar</button>.</div>}
        {off && <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">Akun ini dinonaktifkan. Hubungi Founder NEXORA STORE. <button type="button" className="font-semibold underline" onClick={logout}>Keluar</button></div>}
        <Field label="Email"><input type="email" required autoComplete="username" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Kata sandi"><input type="password" required autoComplete="current-password" className={inputCls} value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        {err && <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-600">{err}</div>}
        <button disabled={busy} className={`${btn} w-full !py-3`}>{busy ? 'Masuk…' : 'Masuk'}</button>
        <div className="text-center text-[11px] text-slate-400">{seller ? 'Akun seller dibuat oleh Founder. Belum punya? Hubungi admin.' : ''} <Link to="/" className="font-semibold text-primary-600">← Kembali ke toko</Link></div>
      </form>
    </div>
  );
}
