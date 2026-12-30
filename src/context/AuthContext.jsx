import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import {
  auth,
  db,
  loginWithEmailPassword,
  registerWithEmailPassword,
  sendResetEmail,
  logoutUser
} from '../firebase';
import {
  getCachedProfile,
  setCachedProfile,
  clearCachedSession
} from '../utils/storage';

const AuthContext = createContext(null);

function mapAuthError(err) {
  const code = err?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email yoki parol noto‘g‘ri.';
    case 'auth/invalid-email':
      return 'Email manzili noto‘g‘ri kiritilgan.';
    case 'auth/email-already-in-use':
      return 'Bu email bilan foydalanuvchi allaqachon ro‘yxatdan o‘tgan.';
    case 'auth/weak-password':
      return 'Parol kamida 6 ta belgidan iborat bo‘lishi kerak.';
    case 'auth/too-many-requests':
      return 'Juda ko‘p urinish. Birozdan so‘ng qayta urinib ko‘ring.';
    case 'auth/network-request-failed':
      return 'Internet aloqasini tekshiring.';
    case 'auth/operation-not-allowed':
      return 'Firebase Authentication’da Email/Password yoqilmagan.';
    case 'auth/invalid-api-key':
      return 'Firebase API kaliti sozlanmagan (.env faylini tekshiring).';
    default:
      return err?.message || 'Autentifikatsiya xatoligi yuz berdi.';
  }
}

async function syncUserDocument(firebaseUser, fallbackName = '') {
  const userRef = doc(db, 'users', firebaseUser.uid);
  const snap = await getDoc(userRef);

  if (snap.exists()) {
    const data = snap.data();
    const profile = {
      uid: firebaseUser.uid,
      name: data.name || firebaseUser.displayName || fallbackName || 'Ishchi',
      email: data.email || firebaseUser.email || '',
      photoURL: data.photoURL || firebaseUser.photoURL || '',
      role: data.role || 'worker',
      position: data.position || '',
      monthlySalary: Number(data.monthlySalary || 0),
      createdAt: data.createdAt || null
    };
    setCachedProfile(profile);
    return profile;
  }

  // Birinchi marta kirgan foydalanuvchi avtomatik worker bo'lib saqlanadi
  const newProfile = {
    name:
      fallbackName?.trim() ||
      firebaseUser.displayName ||
      firebaseUser.email?.split('@')[0] ||
      'Ishchi',
    email: firebaseUser.email || '',
    photoURL: firebaseUser.photoURL || '',
    role: 'worker',
    monthlySalary: 0,
    createdAt: new Date().toISOString()
  };

  await setDoc(userRef, newProfile);
  const fullProfile = { uid: firebaseUser.uid, ...newProfile };
  setCachedProfile(fullProfile);
  return fullProfile;
}

export function AuthProvider({ children }) {
  // Sayt ochilganda localStorage'dan tezkor holat darhol ko'rinadi
  const [userProfile, setUserProfile] = useState(() => getCachedProfile());
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;

      if (!fbUser) {
        setFirebaseUser(null);
        setUserProfile(null);
        clearCachedSession();
        setLoading(false);
        setSyncing(false);
        return;
      }

      setFirebaseUser(fbUser);
      setSyncing(true);
      setAuthError('');

      const cached = getCachedProfile();
      if (cached && cached.uid === fbUser.uid) {
        setUserProfile(cached);
        setLoading(false);
      }

      try {
        const synced = await syncUserDocument(fbUser);
        if (active) setUserProfile(synced);
      } catch (err) {
        console.error('Profilni Firestore bilan sinxronlashda xatolik:', err);
        if (active) {
          setAuthError('Ma’lumotlarni sinxronlashda xatolik yuz berdi. Internetni tekshiring.');
          if (!cached || cached.uid !== fbUser.uid) {
            setUserProfile({
              uid: fbUser.uid,
              name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Ishchi',
              email: fbUser.email || '',
              photoURL: fbUser.photoURL || '',
              role: 'worker',
              monthlySalary: 0
            });
          }
        }
      } finally {
        if (active) {
          setLoading(false);
          setSyncing(false);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const loginWithEmail = useCallback(async (email, password) => {
    setAuthError('');
    try {
      const fbUser = await loginWithEmailPassword(email, password);
      const profile = await syncUserDocument(fbUser);
      setFirebaseUser(fbUser);
      setUserProfile(profile);
      return profile;
    } catch (err) {
      const msg = mapAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const registerWithEmail = useCallback(async (name, email, password) => {
    setAuthError('');
    try {
      const fbUser = await registerWithEmailPassword(name, email, password);
      const profile = await syncUserDocument(fbUser, name);
      setFirebaseUser(fbUser);
      setUserProfile(profile);
      return profile;
    } catch (err) {
      const msg = mapAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const resetPassword = useCallback(async (email) => {
    setAuthError('');
    try {
      await sendResetEmail(email);
    } catch (err) {
      const msg = mapAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return null;
    setSyncing(true);
    try {
      const synced = await syncUserDocument(auth.currentUser);
      setUserProfile(synced);
      return synced;
    } finally {
      setSyncing(false);
    }
  }, []);

  const logout = useCallback(async () => {
    clearCachedSession();
    setUserProfile(null);
    setFirebaseUser(null);
    await logoutUser();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user: userProfile,
        firebaseUser,
        loading,
        syncing,
        authError,
        setAuthError,
        isAdmin: userProfile?.role === 'admin',
        loginWithEmail,
        registerWithEmail,
        resetPassword,
        refreshProfile,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth AuthProvider ichida ishlatilishi kerak');
  return ctx;
}
