import { createContext, useContext, useEffect, useState } from 'react';
import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db, configured } from './firebase';
import { useAuth } from './auth';
import { priceFor } from '../shared/store.js';

const Ctx = createContext({ products: [], categories: [], settings: {}, sellerPrices: {}, ready: false });
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }) {
  const { user } = useAuth();
  const [products, setP] = useState([]);
  const [categories, setC] = useState([]);
  const [settings, setS] = useState({});
  const [sellerPrices, setSP] = useState({});
  const [ready, setReady] = useState(false);
  const isSeller = !!user && user.role === 'seller' && user.active;

  useEffect(() => {
    if (!configured) { setReady(true); return; }
    const done = () => setReady(true);
    const u1 = onSnapshot(collection(db, 'products'), (s) => { setP(s.docs.map((d) => ({ id: d.id, ...d.data() }))); done(); }, done);
    const u2 = onSnapshot(query(collection(db, 'categories'), orderBy('order')), (s) => setC(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {});
    const u3 = onSnapshot(doc(db, 'settings', 'store'), (s) => setS(s.data() || {}), () => {});
    return () => { u1(); u2(); u3(); };
  }, []);

  // Harga seller hanya dimuat untuk seller yang sudah login (Firestore Rules menolak pembaca lain).
  useEffect(() => {
    if (!configured || !isSeller) { setSP({}); return; }
    return onSnapshot(collection(db, 'sellerPrices'), (s) => setSP(Object.fromEntries(s.docs.map((d) => [d.id, d.data()]))), () => setSP({}));
  }, [isSeller, user?.uid]);

  return <Ctx.Provider value={{ products, categories, settings, sellerPrices, ready, isSeller }}>{children}</Ctx.Provider>;
}

/** Fungsi harga sesuai pengunjung: seller login → harga seller; selain itu harga pelanggan. Hanya tampilan; server menghitung ulang. */
export function usePricer() {
  const { sellerPrices, isSeller } = useStore();
  return (p, vi = 0) => priceFor(p, vi, isSeller ? sellerPrices[p.id] : null);
}

export function useOrder(id) {
  const [o, setO] = useState(undefined);
  useEffect(() => {
    if (!configured) { setO(null); return; }
    return onSnapshot(doc(db, 'orders', id), (s) => setO(s.exists() ? { id: s.id, ...s.data() } : null), () => setO(null));
  }, [id]);
  return o;
}
