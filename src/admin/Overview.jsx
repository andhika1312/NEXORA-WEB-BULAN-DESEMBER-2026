import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../auth';
import { useStore } from '../data';
import { Badge, card, fmtDate, inputCls, rp } from '../lib/util';
import { DataList, PageHead, PRESETS, rangeFor, Spinner, Stat, useOrders } from './hooks';
import { growth, series, summarize } from './analytics';
import { Leaderboard } from './Points';

const C1 = '#6D45E8', C2 = '#14B8A6';
const axisMoney = (v) => (v >= 1e6 ? +(v / 1e6).toFixed(1) + ' jt' : v >= 1e3 ? Math.round(v / 1e3) + ' rb' : v);
const GRAN = [['day', 'Harian'], ['week', 'Mingguan'], ['month', 'Bulanan']];

export default function Overview() {
  const { user } = useAuth();
  const { products } = useStore();
  const money = user.can('finance.view');
  const profitOk = user.can('finance.profit');
  const [preset, setPreset] = useState('30');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [gran, setGran] = useState('day');
  const range = useMemo(() => rangeFor(preset, custom), [preset, custom.from, custom.to]); // eslint-disable-line
  // ambil juga periode sebelumnya (panjang sama) untuk menghitung pertumbuhan
  const span = range.to - range.from;
  const { rows: raw, error, loading } = useOrders({ fromMs: preset === 'all' ? 0 : range.from - span - 1 });
  const rows = useMemo(() => raw.filter((o) => o.createdMs >= range.from && o.createdMs <= range.to), [raw, range]);
  const s = useMemo(() => summarize(rows, products), [rows, products]);
  const g = useMemo(() => (preset === 'all' ? { pct: null } : growth(raw, range.from, range.to)), [raw, range, preset]);
  const first = rows.length ? Math.min(...rows.map((o) => o.createdMs)) : range.from;
  const data = useMemo(() => series(rows, preset === 'all' ? first : range.from, range.to, gran), [rows, range, gran, preset, first]);

  const [sellers, setSellers] = useState(null);
  useEffect(() => {
    if (!user.can('sellers.view')) return;
    return onSnapshot(query(collection(db, 'users'), where('role', '==', 'seller')), (x) => setSellers(x.size), () => setSellers(null));
  }, [user.uid]); // eslint-disable-line
  const [acts, setActs] = useState([]);
  useEffect(() => {
    if (!user.can('activity.view')) return;
    return onSnapshot(query(collection(db, 'activity'), orderBy('ms', 'desc'), limit(8)), (x) => setActs(x.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {});
  }, [user.uid]); // eslint-disable-line

  const greet = new Date().getHours() < 11 ? 'pagi' : new Date().getHours() < 15 ? 'siang' : new Date().getHours() < 18 ? 'sore' : 'malam';
  const tot = s.revenueCustomer + s.revenueSeller;

  return (
    <div>
      <PageHead kicker="Workspace / Ringkasan" title={`Selamat ${greet}, ${user.name.split(' ')[0]}`} sub="Pantau performa Nexora Store. Semua angka dihitung dari transaksi asli." />
      {error && <div className="mb-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600">{error}</div>}

      {user.role !== 'reseller' && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1">
            {[...PRESETS, ['custom', 'Pilih tanggal']].map(([k, l]) => (
              <button key={k} onClick={() => setPreset(k)} className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold ${preset === k ? 'bg-primary-600 text-white' : 'bg-white text-slate-500'}`}>{l}</button>
            ))}
          </div>
          {preset === 'custom' && (
            <div className="flex items-center gap-2 text-xs">
              <input type="date" className={`${inputCls} !w-auto`} value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
              <span className="text-slate-400">s/d</span>
              <input type="date" className={`${inputCls} !w-auto`} value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
            </div>
          )}
        </div>
      )}

      {loading ? <Spinner /> : (<>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {money && <Stat label="Total pendapatan" value={rp(s.revenue)} tone="text-primary-600" sub={g.pct != null ? `${g.pct >= 0 ? '▲' : '▼'} ${Math.abs(g.pct)}% vs periode lalu` : 'dari transaksi berhasil'} />}
          {profitOk && <Stat label="Keuntungan" value={rp(s.profit)} sub={s.profitOrders ? `${s.profitOrders} transaksi punya modal${s.noCostOrders ? `, ${s.noCostOrders} belum` : ''}` : 'isi modal di Produk untuk menghitung'} />}
          <Stat label="Total transaksi" value={s.ordersTotal} sub={`${s.success} berhasil • ${s.pending} pending • ${s.failed} gagal`} />
          <Stat label="Transaksi berhasil" value={s.success} tone="text-emerald-600" />
          <Stat label="Transaksi pending" value={s.pending} tone="text-amber-600" />
          <Stat label="Transaksi gagal / batal" value={s.failed} tone="text-rose-600" />
          {user.can('products.view') && <Stat label="Total produk" value={s.products} sub={s.soldOut ? `${s.soldOut} stok habis` : 'semua tersedia'} />}
          {user.can('products.view') && <Stat label="Total stok" value={s.stockTotal} sub={s.unlimitedStock ? `+ ${s.unlimitedStock} produk tanpa batas` : undefined} />}
          {user.role !== 'reseller' && <Stat label="Total pelanggan" value={s.customers} sub="pembeli unik (email)" />}
          {sellers != null && <Stat label="Total seller" value={sellers} />}
          {user.role !== 'reseller' && <Stat label="Penjualan pelanggan" value={money ? rp(s.revenueCustomer) : s.ordersCustomer} sub={money ? `${s.ordersCustomer} pesanan` : 'pesanan'} />}
          {user.role !== 'reseller' && <Stat label="Penjualan seller" value={money ? rp(s.revenueSeller) : s.ordersSeller} sub={money ? `${s.ordersSeller} pesanan` : 'pesanan'} />}
        </div>

        {money && (
          <>
            <div className={`${card} mt-5`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><h3 className="font-bold">Penjualan</h3><p className="text-[11px] text-slate-400">Pendapatan dari transaksi berhasil</p></div>
                <div className="flex rounded-lg bg-primary-50 p-0.5 text-[11px] font-semibold">{GRAN.map(([k, l]) => <button key={k} onClick={() => setGran(k)} className={`rounded-md px-3 py-1.5 ${gran === k ? 'bg-white text-primary-600 shadow-sm' : 'text-slate-500'}`}>{l}</button>)}</div>
              </div>
              <div className="mt-3 h-60">
                <ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{ left: -8, right: 8 }}>
                  <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={C1} stopOpacity={0.28} /><stop offset="100%" stopColor={C1} stopOpacity={0} /></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEE9FF" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={24} />
                  <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={46} tickFormatter={axisMoney} />
                  <Tooltip formatter={(v) => rp(v)} />
                  <Area type="monotone" dataKey="total" name="Pendapatan" stroke={C1} strokeWidth={2} fill="url(#g1)" />
                </AreaChart></ResponsiveContainer>
              </div>
            </div>

            <div className="mt-5 grid gap-5 lg:grid-cols-2">
              <div className={card}>
                <h3 className="font-bold">Pelanggan vs Seller</h3><p className="text-[11px] text-slate-400">Pendapatan per periode ({GRAN.find((x) => x[0] === gran)[1].toLowerCase()})</p>
                <div className="mt-3 h-52">
                  <ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ left: -8, right: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEE9FF" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={24} />
                    <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={46} tickFormatter={axisMoney} />
                    <Tooltip formatter={(v) => rp(v)} /><Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="customer" name="Pelanggan" stackId="a" fill={C1} /><Bar dataKey="seller" name="Seller" stackId="a" fill={C2} radius={[3, 3, 0, 0]} />
                  </BarChart></ResponsiveContainer>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-teal-100"><div className="h-full bg-primary-600" style={{ width: `${tot ? Math.round((s.revenueCustomer / tot) * 100) : 0}%` }} /></div>
                <div className="mt-2 flex justify-between text-[11px]"><span>Pelanggan {tot ? Math.round((s.revenueCustomer / tot) * 100) : 0}%</span><span>Seller {tot ? Math.round((s.revenueSeller / tot) * 100) : 0}%</span></div>
              </div>
              <div className={card}>
                <div className="flex items-start justify-between"><div><h3 className="font-bold">Pertumbuhan pendapatan</h3><p className="text-[11px] text-slate-400">Akumulasi pendapatan dalam periode</p></div>
                  {g.pct != null && <span className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold ${g.pct >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'}`}>{g.pct >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}{g.pct}%</span>}</div>
                <div className="mt-3 h-52">
                  <ResponsiveContainer width="100%" height="100%"><LineChart data={data} margin={{ left: -8, right: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEE9FF" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={24} />
                    <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={46} tickFormatter={axisMoney} />
                    <Tooltip formatter={(v) => rp(v)} /><Line type="monotone" dataKey="cum" name="Akumulasi" stroke={C1} strokeWidth={2.5} dot={false} />
                  </LineChart></ResponsiveContainer>
                </div>
              </div>
            </div>
          </>
        )}

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          {[['Produk paling laris', s.top, 'Belum ada penjualan pada periode ini.'], ['Produk paling sedikit terjual', s.least, 'Belum ada produk.']].map(([t, list, emp]) => (
            <div key={t} className={card}>
              <h3 className="font-bold">{t}</h3>
              <ul className="mt-3 divide-y divide-slate-50 text-xs">{list.map((r, i) => <li key={r.id} className="flex items-center gap-3 py-2.5"><span className="w-5 text-slate-300">{i + 1}</span><span className="flex-1 font-semibold">{r.name}</span><span className="text-slate-500">{r.sold} terjual</span></li>)}</ul>
              {!list.length && <div className="py-6 text-center text-xs text-slate-400">{emp}</div>}
            </div>
          ))}
        </div>

        {user.role === 'devweb' && <div className="mt-5"><Leaderboard top={5} /></div>}

        <div className={`${card} mt-5`}>
          <div className="mb-3 flex justify-between"><h3 className="font-bold">Transaksi terbaru</h3><Link to="/admin/transaksi" className="text-[11px] font-semibold text-primary-600">Lihat semua →</Link></div>
          <DataList rows={rows.slice(0, 6)} empty="Belum ada transaksi pada periode ini." cols={[
            { h: 'No. pesanan', primary: true, cell: (o) => <span className="font-semibold text-primary-600">{o.code}</span> },
            { h: 'Pembeli', cell: (o) => <>{o.buyer.name}{o.buyerRole === 'seller' && <span className="ml-1.5 rounded bg-primary-600 px-1 py-0.5 text-[9px] font-bold text-white">SELLER</span>}</> },
            { h: 'Produk', cell: (o) => o.product.name },
            { h: 'Total', cell: (o) => <b>{rp(o.total)}</b> },
            { h: 'Status', cell: (o) => <Badge s={o.status} /> },
          ]} />
        </div>

        {user.can('activity.view') && (
          <div className={`${card} mt-5`}>
            <div className="mb-3 flex justify-between"><h3 className="font-bold">Aktivitas terbaru</h3><Link to="/admin/aktivitas" className="text-[11px] font-semibold text-primary-600">Lihat semua →</Link></div>
            <ul className="divide-y divide-slate-50 text-xs">{acts.map((a) => <li key={a.id} className="flex flex-wrap justify-between gap-2 py-2.5"><span><b>{a.actorName}</b> — {a.action}{a.target ? <span className="text-slate-400"> • {a.target}</span> : ''}</span><span className="text-[10px] text-slate-400">{fmtDate(a.ms)}</span></li>)}</ul>
            {!acts.length && <div className="py-4 text-center text-xs text-slate-400">Belum ada aktivitas tercatat.</div>}
          </div>
        )}
      </>)}
    </div>
  );
}
