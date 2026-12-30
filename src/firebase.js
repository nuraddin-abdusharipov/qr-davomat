import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  inMemoryPersistence,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  signOut
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'DEMO_API_KEY',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'demo-project.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'demo-project',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'demo-project.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '000000000000',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:000000000000:web:000000000000'
};

export const isFirebaseConfigured = Boolean(
  import.meta.env.VITE_FIREBASE_API_KEY &&
    import.meta.env.VITE_FIREBASE_PROJECT_ID &&
    !import.meta.env.VITE_FIREBASE_API_KEY.includes('your_api_key')
);

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// Ishchilar har safar qayta login qilmasligi uchun local persistence
export const authPersistenceReady = setPersistence(auth, browserLocalPersistence).catch(
  (err) => {
    console.warn('Auth persistence sozlashda xatolik:', err);
  }
);

/**
 * Email va parol orqali kirish
 */
export async function loginWithEmailPassword(email, password) {
  await authPersistenceReady;
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

/**
 * Yangi foydalanuvchi o'zi ro'yxatdan o'tishi (role: worker)
 */
export async function registerWithEmailPassword(name, email, password) {
  await authPersistenceReady;
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (name?.trim()) {
    await updateProfile(cred.user, { displayName: name.trim() }).catch(() => {});
  }
  return cred.user;
}

/**
 * Parolni tiklash havolasini yuborish
 */
export async function sendResetEmail(email) {
  await sendPasswordResetEmail(auth, email.trim());
}

/**
 * Admin sessiyasini buzmasdan yangi ishchi Auth akkauntini yaratish
 * (ikkinchi Firebase app instance va inMemoryPersistence orqali)
 */
export async function createWorkerAuthAccount(name, email, password) {
  const secondaryName = 'admin-worker-creator';
  const existing = getApps().find((a) => a.name === secondaryName);
  const secondaryApp = existing || initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);

  await setPersistence(secondaryAuth, inMemoryPersistence);
  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      email.trim(),
      password
    );
    if (name?.trim()) {
      await updateProfile(cred.user, { displayName: name.trim() }).catch(() => {});
    }
    const created = {
      uid: cred.user.uid,
      email: cred.user.email || email.trim(),
      name: name?.trim() || email.trim().split('@')[0]
    };
    await signOut(secondaryAuth).catch(() => {});
    return created;
  } catch (err) {
    await signOut(secondaryAuth).catch(() => {});
    throw err;
  }
}

export async function logoutUser() {
  await signOut(auth);
}
