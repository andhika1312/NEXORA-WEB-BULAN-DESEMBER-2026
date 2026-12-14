import { createContext, useContext, useEffect, useState } from 'react';
import { GoogleAuthProvider, createUserWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signInWithRedirect, signOut, updateProfile } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, configured } from './firebase';
import { api } from './lib/util';
import { ROLES } from '../shared/store.js';
import { can as canDo } from '../shared/permissions.js';

const Ctx = createContext(null);
let pendingSignup = null; // nama/WA dari form daftar, dipakai ensure-profile
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, user: null });
  useEffect(() => {
    if (!configured) { setState({ loading: false, user: null }); return; }
    return onAuthStateChanged(auth, async (u) => {
      if (!u) return setState({ loading: false, user: null });
      let prof = null;
      try { const s = await getDoc(doc(db, 'users', u.uid)); prof = s.exists() ? s.data() : null; } catch { /* rules */ }
      if (!prof) { // akun baru: server membuat profil (master bila email = OWNER_EMAIL, selain itu customer)
        try { await api('ensure-profile', pendingSignup || {}, await u.getIdToken()); pendingSignup = null; const s = await getDoc(doc(db, 'users', u.uid)); prof = s.exists() ? s.data() : null; } catch { /* server belum dikonfigurasi */ }
      }
      const rawRole = prof?.role == null ? null : String(prof.role);
      const role = rawRole && ROLES.includes(rawRole.toLowerCase()) ? rawRole.toLowerCase() : null;
      const profile = prof ? { ...prof, role } : null;
      setState({
        loading: false,
        user: {
          uid: u.uid, email: u.email, name: prof?.name || u.email, role, rawRole, hasProfile: !!prof,
          active: prof ? prof.active !== false : false, position: prof?.position || '', sellerCode: prof?.sellerCode || '', phone: prof?.phone || '',
          createdMs: prof?.createdMs || 0, isOwner: prof?.isOwner === true, permissions: prof?.permissions || null,
          can: (k) => canDo(profile, k), // hanya untuk tampilan; keputusan sebenarnya di server & Firestore Rules
          getToken: () => u.getIdToken(),
        },
      });
    });
  }, []);
  const login = (email, pw) => signInWithEmailAndPassword(auth, email, pw);
  const logout = () => signOut(auth);
  const signUp = async (name, email, pw, phone) => {
    pendingSignup = { name, phone };
    const c = await createUserWithEmailAndPassword(auth, email, pw);
    await updateProfile(c.user, { displayName: name }).catch(() => {});
  };
  const signInGoogle = async () => {
    const prov = new GoogleAuthProvider();
    try { await signInWithPopup(auth, prov); }
    catch (e) { if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') await signInWithRedirect(auth, prov); else throw e; }
  };
  const resetPassword = (email) => sendPasswordResetEmail(auth, email);
  return <Ctx.Provider value={{ ...state, login, logout, resetPassword, signUp, signInGoogle }}>{children}</Ctx.Provider>;
}
