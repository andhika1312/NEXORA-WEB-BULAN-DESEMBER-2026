import { collection, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '../firebase';

/** Daftar akun (Founder: semua; Team berizin sellers.view: hanya seller — dibatasi Firestore Rules). */
export function useUsers(user, onlyRole) {
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!user) return;
    return onSnapshot(collection(db, 'users'), (s) => { setRows(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((u) => !onlyRole || u.role === onlyRole)); setErr(''); }, (e) => setErr(e.message));
  }, [user?.uid, onlyRole]); // eslint-disable-line
  return { rows, err };
}

export const genPassword = () => { const A = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const a = crypto.getRandomValues(new Uint32Array(12)); return Array.from(a, (n) => A[n % A.length]).join(''); };
