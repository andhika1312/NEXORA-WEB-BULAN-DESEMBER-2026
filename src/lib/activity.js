import { addDoc, collection } from 'firebase/firestore';
import { db } from '../firebase';

/** Catat aktivitas dashboard (mis. ubah produk). Gagal mencatat tidak boleh mengganggu aksi utama. */
export const logActivity = (user, action, target = '') =>
  addDoc(collection(db, 'activity'), { actorUid: user.uid, actorName: user.name, role: user.role, action, target: String(target).slice(0, 200), ms: Date.now() }).catch(() => {});
