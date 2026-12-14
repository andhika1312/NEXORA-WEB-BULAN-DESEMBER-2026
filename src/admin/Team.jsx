import { useState } from 'react';
import { KeyRound, Power, Shield, Trash2, UserPlus } from 'lucide-react';
import { useAuth } from '../auth';
import { useToast } from '../components/Toast';
import { api, Badge, btn, btn2, card, Field, fmtDate, inputCls } from '../lib/util';
import { PERMISSIONS, POSITIONS, toMap } from '../../shared/permissions.js';
import { ROLE_LABEL } from '../../shared/store.js';
import { DataList, Modal, PageHead } from './hooks';
import { genPassword, useUsers } from './users';

function PermEditor({ value, onChange }) {
  const groups = [...new Set(PERMISSIONS.map((p) => p[2]))];
  return (
    <div className="space-y-3">
      {groups.map((g) => (
        <div key={g}><div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{g}</div>
          {PERMISSIONS.filter((p) => p[2] === g).map(([k, l]) => (
            <label key={k} className="flex items-center gap-3 rounded-lg px-1 py-2 text-xs active:bg-primary-50"><input type="checkbox" className="h-5 w-5 accent-primary-600" checked={!!value[k]} onChange={(e) => onChange({ ...value, [k]: e.target.checked })} />{l}</label>
          ))}</div>
      ))}
    </div>
  );
}

export default function Team() {
  const { user } = useAuth();
  const toast = useToast();
  const { rows, err } = useUsers(user);
  const staff = rows.filter((u) => u.role !== 'seller').sort((a, b) => (b.isOwner ? 1 : 0) - (a.isOwner ? 1 : 0) || (a.createdMs || 0) - (b.createdMs || 0));
  const [add, setAdd] = useState(null);
  const [perm, setPerm] = useState(null);
  const [pw, setPw] = useState(null);
  const [made, setMade] = useState(null);
  const me = rows.find((u) => u.id === user.uid);
  const iAmOwner = me?.isOwner === true;

  const call = async (body, ok) => { try { const r = await api('manage-user', body, await user.getToken()); if (ok) toast(ok); return r; } catch (e) { toast(e.message, 'error'); return null; } };
  const create = async (e) => {
    e.preventDefault();
    const body = { action: 'create', ...add, permissions: add.role === 'staff' ? toMap(POSITIONS[add.position] || []) : undefined };
    if (await call(body, 'Akun dibuat')) { setMade(add); setAdd(null); }
  };

  return (
    <div>
      <PageHead kicker="Workspace / Tim & akses" title="Tim & hak akses" sub="Buat akun Team dan atur izin per orang. Izin dicek di server dan Firestore Rules, bukan hanya disembunyikan di tampilan.">
        <button className={btn} onClick={() => setAdd({ name: '', email: '', password: genPassword(), role: 'staff', position: 'Customer Service' })}><UserPlus size={14} /> Tambah anggota</button>
      </PageHead>
      {err && <div className="mb-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600">{err}</div>}
      <div className="mb-4 rounded-xl bg-primary-50 p-3.5 text-[11px] text-primary-700">
        <b>Founder</b> akses penuh • <b>Team</b> izin diatur di sini • <b>Pemroses pesanan</b> (reseller) mengambil & menyelesaikan pesanan reguler. Akun seller dikelola di menu <b>Seller</b>.
      </div>
      <div className={card}>
        <DataList rows={staff} empty="Belum ada anggota." cols={[
          { h: 'Nama', primary: true, cell: (u) => <><span className="font-semibold">{u.name}</span>{u.isOwner && <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-700">FOUNDER UTAMA</span>}<div className="text-[10px] font-normal text-slate-400">{u.email}</div></> },
          { h: 'Peran', cell: (u) => <>{ROLE_LABEL[u.role]}{u.position ? <div className="text-[10px] text-slate-400">{u.position}</div> : null}</> },
          { h: 'Izin', cell: (u) => (u.role === 'devweb' ? 'Semua' : u.role === 'staff' ? `${Object.values(u.permissions || {}).filter(Boolean).length || 'bawaan lama'} izin` : '—') },
          { h: 'Status', cell: (u) => <Badge tone={u.active === false ? 'red' : 'green'}>{u.active === false ? 'Nonaktif' : 'Aktif'}</Badge> },
          { h: 'Dibuat', cell: (u) => fmtDate(u.createdMs) },
          { h: 'Aksi', className: 'text-right', cell: (u) => {
            const self = u.id === user.uid; const locked = u.isOwner || self || (u.role === 'devweb' && !iAmOwner);
            return (
              <div className="flex flex-wrap justify-end gap-1 text-slate-500">
                {u.role === 'staff' && <button className="rounded-lg border border-slate-200 p-2.5" aria-label="Atur izin" onClick={() => setPerm({ uid: u.id, name: u.name, position: u.position || '', permissions: u.permissions ? { ...u.permissions } : toMap(['orders.view', 'orders.manage', 'products.view', 'products.stock']) })}><Shield size={15} /></button>}
                {!u.isOwner && !(u.role === 'devweb' && !iAmOwner) && !self && <button className="rounded-lg border border-slate-200 p-2.5" aria-label="Atur ulang sandi" onClick={() => setPw({ uid: u.id, password: genPassword() })}><KeyRound size={15} /></button>}
                {!locked && <button className="rounded-lg border border-slate-200 p-2.5" aria-label="Aktif/nonaktif" onClick={() => (u.active !== false && !confirm(`Nonaktifkan ${u.name}?`)) ? 0 : call({ action: 'setActive', uid: u.id, active: u.active === false }, u.active === false ? 'Diaktifkan' : 'Dinonaktifkan')}><Power size={15} /></button>}
                {!locked && <button className="rounded-lg border border-rose-200 p-2.5 text-rose-500" aria-label="Hapus" onClick={() => confirm(`Hapus akun ${u.email}?`) && call({ action: 'delete', uid: u.id }, 'Akun dihapus')}><Trash2 size={15} /></button>}
                {(u.isOwner || self) && <span className="px-1 py-2 text-[10px] text-slate-300">{u.isOwner ? 'dilindungi' : 'akunmu'}</span>}
              </div>);
          } },
        ]} />
      </div>

      {add && (
        <Modal wide title="Tambah anggota" onClose={() => setAdd(null)}>
          <form onSubmit={create} className="grid gap-3 sm:grid-cols-2">
            <Field label="Nama *"><input required className={inputCls} value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} /></Field>
            <Field label="Email login *"><input required type="email" className={inputCls} value={add.email} onChange={(e) => setAdd({ ...add, email: e.target.value })} /></Field>
            <Field label="Peran"><select className={inputCls} value={add.role} onChange={(e) => setAdd({ ...add, role: e.target.value })}><option value="staff">Team (izin diatur)</option><option value="reseller">Pemroses pesanan (reseller)</option>{iAmOwner && <option value="devweb">Founder (akses penuh)</option>}</select></Field>
            {add.role === 'staff' && <Field label="Jabatan (preset izin)"><select className={inputCls} value={add.position} onChange={(e) => setAdd({ ...add, position: e.target.value })}>{Object.keys(POSITIONS).map((p) => <option key={p}>{p}</option>)}</select></Field>}
            <Field label="Kata sandi awal *" className="sm:col-span-2" hint="Minimal 8 karakter. Tidak disimpan; salin & berikan ke anggota. Izin bisa diubah detail setelah dibuat."><div className="flex gap-2"><input required minLength={8} className={inputCls} value={add.password} onChange={(e) => setAdd({ ...add, password: e.target.value })} /><button type="button" className={btn2} onClick={() => setAdd({ ...add, password: genPassword() })}>Acak</button></div></Field>
            <button className={`${btn} sm:col-span-2`}>Buat akun</button>
          </form>
        </Modal>
      )}
      {made && <Modal title="Akun dibuat" onClose={() => setMade(null)}><p className="text-xs text-slate-500">Berikan ke anggota (kata sandi hanya tampil sekali):</p>
        <pre className="mt-3 whitespace-pre-wrap break-all rounded-xl bg-primary-50 p-3 text-xs">{`Login: ${location.origin}/admin/masuk\nEmail: ${made.email}\nKata sandi: ${made.password}`}</pre>
        <button className={`${btn} mt-3 w-full`} onClick={() => navigator.clipboard.writeText(`Login: ${location.origin}/admin/masuk\nEmail: ${made.email}\nKata sandi: ${made.password}`).then(() => toast('Disalin'))}>Salin</button></Modal>}
      {perm && (
        <Modal wide title={`Izin — ${perm.name}`} onClose={() => setPerm(null)}>
          <Field label="Jabatan"><select className={inputCls} value={POSITIONS[perm.position] ? perm.position : ''} onChange={(e) => e.target.value && setPerm({ ...perm, position: e.target.value, permissions: toMap(POSITIONS[e.target.value]) })}><option value="">Kustom</option>{Object.keys(POSITIONS).map((p) => <option key={p}>{p}</option>)}</select></Field>
          <div className="my-3 border-t border-slate-100 pt-3"><PermEditor value={perm.permissions} onChange={(permissions) => setPerm({ ...perm, permissions })} /></div>
          <button className={`${btn} w-full`} onClick={async () => { if (await call({ action: 'update', uid: perm.uid, position: perm.position || 'Kustom', permissions: perm.permissions }, 'Izin disimpan')) setPerm(null); }}>Simpan izin</button>
        </Modal>
      )}
      {pw && <Modal title="Atur ulang kata sandi" onClose={() => setPw(null)}><form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (await call({ action: 'setPassword', ...pw }, 'Kata sandi diatur ulang (disalin)')) { navigator.clipboard?.writeText(pw.password); setPw(null); } }}>
        <Field label="Kata sandi baru"><div className="flex gap-2"><input required minLength={8} className={inputCls} value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} /><button type="button" className={btn2} onClick={() => setPw({ ...pw, password: genPassword() })}>Acak</button></div></Field><button className={`${btn} w-full`}>Simpan & salin</button></form></Modal>}
    </div>
  );
}
