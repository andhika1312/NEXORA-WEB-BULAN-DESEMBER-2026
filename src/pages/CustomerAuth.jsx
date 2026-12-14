import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { useToast } from '../components/Toast';
import { api, btn, btn2, card, Field, inputCls } from '../lib/util';
import { Logo } from '../components/Shell';

const GoogleIcon = () => (<svg width="16" height="16" viewBox="0 0 48 48" aria-hidden><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.1 5.5c4.2-3.9 6.6-9.6 6.6-16.9z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-2.9-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.1-5.5c-2 1.4-4.5 2.2-8.8 2.2-6.3 0-11.6-4-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>);

// Masuk / daftar / lupa sandi untuk CUSTOMER. Akun disimpan di Firebase Auth (gratis); poin & riwayat di Firestore.
export default function CustomerAuth() {
  const { user, loading, login, signUp, signInGoogle, resetPassword, logout } = useAuth();
  const toast = useToast();
  const [sp] = useSearchParams();
  const next = sp.get('next') || '/akun';
  const [mode, setMode] = useState(sp.get('daftar') ? 'daftar' : 'masuk');
  const [f, setF] = useState({ name: '', email: '', phone: '', pw: '' });
  const [lupa, setLupa] = useState({ via: 'email', id: '', code: '', pw: '', step: 1 });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  if (!loading && user?.role === 'customer' && user.active) return <Navigate to={next} replace />;
  if (!loading && user?.role === 'seller') return <Navigate to="/seller" replace />;
  const staff = user && user.role && !['customer', 'seller'].includes(user.role);

  const run = async (fn) => { setErr(''); setBusy(true); try { await fn(); } catch (e) { setErr(friendly(e)); } setBusy(false); };
  const friendly = (e) => ({ 'auth/invalid-credential': 'Email atau kata sandi salah.', 'auth/email-already-in-use': 'Email sudah terdaftar. Silakan masuk.', 'auth/weak-password': 'Kata sandi minimal 6 karakter.', 'auth/popup-closed-by-user': 'Login Google dibatalkan.', 'auth/too-many-requests': 'Terlalu banyak percobaan. Coba lagi nanti.' }[e.code] || e.message);

  const submit = (e) => { e.preventDefault(); run(() => (mode === 'masuk' ? login(f.email, f.pw) : signUp(f.name.trim(), f.email, f.pw, f.phone))); };
  const sendEmail = () => run(async () => { await resetPassword(lupa.id.trim()); toast('Tautan reset dikirim ke emailmu (cek juga folder spam)'); });
  const reqWa = () => run(async () => { await api('reset-request', { identifier: lupa.id }); setLupa({ ...lupa, step: 2 }); toast('Permintaan dikirim. Admin akan mengirim kode ke WhatsApp yang terdaftar.', 'info'); });
  const confirmWa = () => run(async () => { await api('reset-confirm', { identifier: lupa.id, code: lupa.code, password: lupa.pw }); toast('Kata sandi diubah. Silakan masuk.'); setMode('masuk'); setF({ ...f, email: lupa.id.includes('@') ? lupa.id : '' }); setLupa({ via: 'email', id: '', code: '', pw: '', step: 1 }); });

  return (
    <div className="mx-auto max-w-sm">
      <div className={`${card} animate-fadeUp space-y-4`}>
        <Logo />
        {staff && <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">Kamu masuk sebagai akun pengelola. <button className="font-semibold underline" onClick={logout}>Keluar</button> untuk memakai akun customer.</div>}
        {mode !== 'lupa' ? (<>
          <div><h1 className="text-xl font-extrabold">{mode === 'masuk' ? 'Masuk ke akunmu' : 'Buat akun Nexora'}</h1>
            <p className="mt-1 text-xs text-slate-400">Kumpulkan poin dari setiap pembelian, lihat riwayat & invoice, tukar dengan hadiah spesial.</p></div>
          <button type="button" disabled={busy} onClick={() => run(signInGoogle)} className={`${btn2} w-full !py-3`}><GoogleIcon /> Lanjutkan dengan Google</button>
          <div className="flex items-center gap-3 text-[11px] text-slate-300"><span className="h-px flex-1 bg-slate-100" />atau<span className="h-px flex-1 bg-slate-100" /></div>
          <form onSubmit={submit} className="space-y-3">
            {mode === 'daftar' && <Field label="Nama lengkap"><input required className={inputCls} value={f.name} onChange={set('name')} autoComplete="name" /></Field>}
            <Field label="Email"><input required type="email" className={inputCls} value={f.email} onChange={set('email')} autoComplete="email" /></Field>
            {mode === 'daftar' && <Field label="Nomor WhatsApp" hint="Dipakai untuk reset sandi lewat WhatsApp & konfirmasi pesanan"><input required inputMode="tel" className={inputCls} value={f.phone} onChange={set('phone')} placeholder="08xxxxxxxxxx" autoComplete="tel" /></Field>}
            <Field label="Kata sandi"><input required minLength={6} type="password" className={inputCls} value={f.pw} onChange={set('pw')} autoComplete={mode === 'masuk' ? 'current-password' : 'new-password'} /></Field>
            {err && <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-600">{err}</div>}
            <button disabled={busy} className={`${btn} w-full !py-3`}>{busy ? 'Memproses…' : mode === 'masuk' ? 'Masuk' : 'Daftar'}</button>
          </form>
          <div className="flex justify-between text-xs">
            {mode === 'masuk' ? <><button className="font-semibold text-primary-600" onClick={() => { setErr(''); setMode('daftar'); }}>Buat akun baru</button><button className="text-slate-500" onClick={() => { setErr(''); setMode('lupa'); }}>Lupa kata sandi?</button></>
              : <button className="font-semibold text-primary-600" onClick={() => { setErr(''); setMode('masuk'); }}>Sudah punya akun? Masuk</button>}
          </div>
        </>) : (<>
          <div><h1 className="text-xl font-extrabold">Atur ulang kata sandi</h1><p className="mt-1 text-xs text-slate-400">Akun Google: masuk saja dengan tombol Google, tidak perlu sandi.</p></div>
          <div className="flex rounded-lg bg-primary-50 p-0.5 text-xs font-semibold">{[['email', 'Lewat email'], ['wa', 'Lewat WhatsApp']].map(([k, l]) => <button key={k} onClick={() => { setErr(''); setLupa({ ...lupa, via: k, step: 1 }); }} className={`flex-1 rounded-md py-2 ${lupa.via === k ? 'bg-white text-primary-600 shadow-sm' : 'text-slate-500'}`}>{l}</button>)}</div>
          {lupa.via === 'email' && <>
            <Field label="Email akun"><input type="email" className={inputCls} value={lupa.id} onChange={(e) => setLupa({ ...lupa, id: e.target.value })} /></Field>
            <button disabled={busy || !lupa.id} className={`${btn} w-full`} onClick={sendEmail}>Kirim tautan reset</button></>}
          {lupa.via === 'wa' && lupa.step === 1 && <>
            <Field label="Email atau nomor WhatsApp akun" hint="Admin mengirim kode 6 angka ke nomor WhatsApp yang terdaftar di akunmu (bisa butuh beberapa menit di jam kerja)."><input className={inputCls} value={lupa.id} onChange={(e) => setLupa({ ...lupa, id: e.target.value })} /></Field>
            <button disabled={busy || !lupa.id} className={`${btn} w-full`} onClick={reqWa}>Minta kode</button>
            <button className="text-xs font-semibold text-primary-600" onClick={() => setLupa({ ...lupa, step: 2 })}>Sudah punya kode</button></>}
          {lupa.via === 'wa' && lupa.step === 2 && <>
            <Field label="Kode 6 angka dari WhatsApp"><input inputMode="numeric" maxLength={6} className={`${inputCls} tracking-[.4em]`} value={lupa.code} onChange={(e) => setLupa({ ...lupa, code: e.target.value })} /></Field>
            <Field label="Kata sandi baru (min. 8 karakter)"><input type="password" minLength={8} className={inputCls} value={lupa.pw} onChange={(e) => setLupa({ ...lupa, pw: e.target.value })} /></Field>
            <button disabled={busy || lupa.code.length < 6 || lupa.pw.length < 8} className={`${btn} w-full`} onClick={confirmWa}>Simpan kata sandi baru</button></>}
          {err && <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-600">{err}</div>}
          <button className="text-xs font-semibold text-primary-600" onClick={() => { setErr(''); setMode('masuk'); }}>← Kembali masuk</button>
        </>)}
        <div className="text-center text-[11px] text-slate-400"><Link to="/" className="font-semibold text-primary-600">← Kembali ke toko</Link></div>
      </div>
    </div>
  );
}
