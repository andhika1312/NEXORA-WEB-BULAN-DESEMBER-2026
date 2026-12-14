// Firestore tiruan di memori: cukup untuk menguji logika transaksi (termasuk retry optimistic concurrency).
const get = (o, path) => path.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
export function makeFs() {
  const store = new Map(); // "col/id" -> { v, d }
  let auto = 0;
  const K = (c, i) => `${c}/${i}`;
  const read = (c, i) => store.get(K(c, i));
  const write = (c, i, d) => store.set(K(c, i), { v: (read(c, i)?.v || 0) + 1, d: structuredClone(d) });
  const snap = (c, i) => { const r = read(c, i); return { id: i, exists: !!r, data: () => structuredClone(r.d), ref: ref(c, i) }; };
  const ref = (c, i) => ({
    id: i, path: K(c, i),
    get: async () => snap(c, i),
    set: async (d) => write(c, i, d),
    update: async (p) => { if (!read(c, i)) throw new Error('NOT_FOUND ' + K(c, i)); write(c, i, { ...read(c, i).d, ...p }); },
    delete: async () => store.delete(K(c, i)),
  });
  const query = (c, filters = [], lim = 1e9) => ({
    where: (f, op, v) => query(c, [...filters, [f, op, v]], lim),
    limit: (n) => query(c, filters, n),
    get: async () => {
      const docs = [...store.entries()].filter(([k, r]) => k.startsWith(c + '/') && filters.every(([f, , v]) => get(r.d, f) === v)).slice(0, lim).map(([k]) => snap(c, k.slice(c.length + 1)));
      return { docs, empty: !docs.length };
    },
  });
  const fs = {
    _store: store,
    collection: (c) => ({ doc: (i) => ref(c, i ?? 'auto' + ++auto), add: async (d) => { const i = 'auto' + ++auto; write(c, i, d); return ref(c, i); }, ...query(c) }),
    seed: (c, i, d) => write(c, i, d),
    peek: (c, i) => read(c, i)?.d,
    async runTransaction(fn) {
      for (let attempt = 0; attempt < 10; attempt++) {
        const seen = new Map(); const writes = []; let wrote = false;
        const t = {
          get: async (r) => { if (wrote) throw new Error('Firestore: semua read harus sebelum write'); await Promise.resolve(); const [c, i] = r.path.split('/'); seen.set(r.path, read(c, i)?.v || 0); return snap(c, i); },
          set: (r, d) => { wrote = true; writes.push(() => r.set(d)); },
          update: (r, p) => { wrote = true; writes.push(() => r.update(p)); },
        };
        const out = await fn(t);
        const stale = [...seen].some(([p, v]) => (store.get(p)?.v || 0) !== v);
        if (stale) continue; // dokumen berubah saat transaksi berjalan -> ulangi, seperti Firestore asli
        for (const w of writes) await w();
        return out;
      }
      throw new Error('transaksi gagal: terlalu banyak konflik');
    },
  };
  return fs;
}
export const FV = { serverTimestamp: () => Date.now() };
