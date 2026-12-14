import { useEffect, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../auth';
import { card, inputCls } from '../lib/util';
import { ROLE_LABEL } from '../../shared/store.js';
import { DataList, PageHead } from './hooks';

export default function Activity() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => onSnapshot(query(collection(db, 'activity'), orderBy('ms', 'desc'), limit(300)), (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => setErr(e.message)), [user.uid]);
  const list = rows.filter((a) => !q || (a.actorName + a.action + a.target).toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <PageHead kicker="Workspace / Aktivitas" title="Aktivitas tim" sub="300 aktivitas terakhir: perubahan produk, stok, status pesanan, dan pengelolaan akun." />
      {err && <div className="mb-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600">{err}</div>}
      <div className={card}>
        <input className={`${inputCls} mb-4 sm:max-w-xs`} placeholder="Cari nama, aksi, target…" value={q} onChange={(e) => setQ(e.target.value)} />
        <DataList rows={list} empty="Belum ada aktivitas tercatat." cols={[
          { h: 'Waktu', cell: (a) => new Date(a.ms).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) },
          { h: 'Anggota', primary: true, cell: (a) => <>{a.actorName} <span className="text-[10px] font-normal text-slate-400">{ROLE_LABEL[a.role] || a.role}</span></> },
          { h: 'Aksi', cell: (a) => a.action }, { h: 'Target', cell: (a) => <span className="text-slate-500">{a.target || '—'}</span> },
        ]} />
      </div>
    </div>
  );
}
