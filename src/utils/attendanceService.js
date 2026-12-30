import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  getDocs,
  addDoc,
  query,
  orderBy,
  where,
  runTransaction,
  serverTimestamp,
  onSnapshot
} from 'firebase/firestore';
import { db, createWorkerAuthAccount } from '../firebase';
import {
  DEFAULT_RULES,
  calculateArrivalMetrics,
  calculateWorkedMinutes,
  generateSecureToken,
  getTashkentDateKey
} from './dateTime';

const RULES_DOC_REF = () => doc(db, 'settings', 'attendance_rules');

export async function getAttendanceRules() {
  try {
    const snap = await getDoc(RULES_DOC_REF());
    if (!snap.exists()) return { ...DEFAULT_RULES };
    const data = snap.data();
    return {
      timezone: data.timezone || DEFAULT_RULES.timezone,
      workStartTime: data.workStartTime || DEFAULT_RULES.workStartTime,
      lateCutoffTime: data.lateCutoffTime || DEFAULT_RULES.lateCutoffTime,
      fineEndTime: data.fineEndTime || DEFAULT_RULES.fineEndTime,
      finePerMinute: Number(data.finePerMinute ?? DEFAULT_RULES.finePerMinute)
    };
  } catch (err) {
    console.warn('Qoidalarni yuklashda xatolik, standart ishlatiladi:', err);
    return { ...DEFAULT_RULES };
  }
}

export async function saveAttendanceRules(rules) {
  const payload = {
    timezone: rules.timezone || DEFAULT_RULES.timezone,
    workStartTime: rules.workStartTime || DEFAULT_RULES.workStartTime,
    lateCutoffTime: rules.lateCutoffTime || DEFAULT_RULES.lateCutoffTime,
    fineEndTime: rules.fineEndTime || DEFAULT_RULES.fineEndTime,
    finePerMinute: Math.max(0, Number(rules.finePerMinute || 0)),
    updatedAt: serverTimestamp()
  };
  await setDoc(RULES_DOC_REF(), payload, { merge: true });
  return payload;
}

/**
 * Bugungi QR hujjatini olish yoki yo'q bo'lsa yangisini yaratish.
 * Base64 rasm SAQLANMAYDI — faqat token, url, date, createdAt, records: []
 */
export async function getOrCreateTodayQR() {
  const rules = await getAttendanceRules();
  const todayKey = getTashkentDateKey(new Date(), rules.timezone);
  const attRef = doc(db, 'attendance', todayKey);
  const snap = await getDoc(attRef);

  if (snap.exists()) {
    const data = snap.data();
    const expectedUrl = `${window.location.origin}/check-in/${todayKey}/${data.token}`;
    return {
      date: data.date || todayKey,
      token: data.token,
      url: data.url || expectedUrl,
      records: Array.isArray(data.records) ? data.records : [],
      createdAt: data.createdAt || null
    };
  }

  const token = generateSecureToken(24);
  const url = `${window.location.origin}/check-in/${todayKey}/${token}`;
  const newDoc = {
    date: todayKey,
    token,
    url,
    createdAt: new Date().toISOString(),
    records: []
  };

  await setDoc(attRef, newDoc);
  return newDoc;
}

export async function getAttendanceByDate(dateKey) {
  const attRef = doc(db, 'attendance', dateKey);
  const snap = await getDoc(attRef);
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    id: snap.id,
    date: data.date || snap.id,
    token: data.token,
    url: data.url,
    createdAt: data.createdAt || null,
    records: Array.isArray(data.records) ? data.records : []
  };
}

export function subscribeAttendanceByDate(dateKey, callback, onError) {
  const attRef = doc(db, 'attendance', dateKey);
  return onSnapshot(
    attRef,
    (snap) => {
      if (!snap.exists()) {
        callback(null);
        return;
      }
      const data = snap.data();
      callback({
        id: snap.id,
        date: data.date || snap.id,
        token: data.token,
        url: data.url,
        createdAt: data.createdAt || null,
        records: Array.isArray(data.records) ? data.records : []
      });
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function getAllAttendanceDocs() {
  const snap = await getDocs(collection(db, 'attendance'));
  return snap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        date: data.date || d.id,
        token: data.token,
        url: data.url,
        createdAt: data.createdAt || null,
        records: Array.isArray(data.records) ? data.records : []
      };
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

/**
 * runTransaction yordamida xavfsiz "Ishga keldim" (checkIn) belgilash
 */
export async function performCheckIn({ dateKey, token, user, rules }) {
  const activeRules = rules || (await getAttendanceRules());
  const attRef = doc(db, 'attendance', dateKey);
  const now = new Date();
  const nowISO = now.toISOString();
  const { lateMinutes, fineAmount, status } = calculateArrivalMetrics(now, activeRules);

  return runTransaction(db, async (transaction) => {
    const snap = await transaction.get(attRef);
    if (!snap.exists()) {
      throw new Error('Bugungi davomat QR kodi topilmadi.');
    }

    const data = snap.data();
    if (data.token !== token) {
      throw new Error('QR kod yaroqsiz yoki eskirgan.');
    }

    const records = Array.isArray(data.records) ? [...data.records] : [];
    const existingIndex = records.findIndex((r) => r.userId === user.uid);

    if (existingIndex !== -1 && records[existingIndex].checkIn) {
      return {
        alreadyCheckedIn: true,
        record: records[existingIndex]
      };
    }

    const newRecord = {
      userId: user.uid,
      name: user.name || user.displayName || 'Ishchi',
      email: user.email || '',
      checkIn: nowISO,
      checkOut: null,
      workedMinutes: 0,
      lateMinutes,
      fineAmount,
      status
    };

    if (existingIndex === -1) {
      records.push(newRecord);
    } else {
      records[existingIndex] = { ...records[existingIndex], ...newRecord };
    }

    transaction.update(attRef, { records });
    return {
      alreadyCheckedIn: false,
      record: newRecord
    };
  });
}

/**
 * runTransaction yordamida xavfsiz "Ishdan ketdim" (checkOut) belgilash
 */
export async function performCheckOut({ dateKey, token, user }) {
  const attRef = doc(db, 'attendance', dateKey);
  const nowISO = new Date().toISOString();

  return runTransaction(db, async (transaction) => {
    const snap = await transaction.get(attRef);
    if (!snap.exists()) {
      throw new Error('Bugungi davomat QR kodi topilmadi.');
    }

    const data = snap.data();
    if (data.token !== token) {
      throw new Error('QR kod yaroqsiz yoki eskirgan.');
    }

    const records = Array.isArray(data.records) ? [...data.records] : [];
    const existingIndex = records.findIndex((r) => r.userId === user.uid);

    if (existingIndex === -1 || !records[existingIndex].checkIn) {
      throw new Error('Avval "Ishga keldim" tugmasini bosing.');
    }

    const existing = records[existingIndex];
    if (existing.checkOut) {
      return {
        alreadyCheckedOut: true,
        record: existing
      };
    }

    const workedMinutes = calculateWorkedMinutes(existing.checkIn, nowISO);
    const updatedRecord = {
      ...existing,
      checkOut: nowISO,
      workedMinutes
    };

    records[existingIndex] = updatedRecord;
    transaction.update(attRef, { records });

    return {
      alreadyCheckedOut: false,
      record: updatedRecord
    };
  });
}

/**
 * Faqat bitta ishchining belgilangan kundagi jarimasini xavfsiz olib tashlash (runTransaction)
 * Boshqa ishchilarning yozuvlariga tegilmaydi.
 */
export async function clearWorkerFineForDate(dateKey, userId) {
  if (!dateKey || !userId) {
    throw new Error('Sana yoki ishchi ID topilmadi.');
  }
  const attRef = doc(db, 'attendance', dateKey);

  return runTransaction(db, async (transaction) => {
    const snap = await transaction.get(attRef);
    if (!snap.exists()) {
      throw new Error('Ushbu kun uchun davomat hujjati topilmadi.');
    }

    const data = snap.data();
    const records = Array.isArray(data.records) ? [...data.records] : [];
    const targetIndex = records.findIndex((r) => r.userId === userId);

    if (targetIndex === -1) {
      throw new Error('Ushbu ishchining bugungi davomat yozuvi topilmadi.');
    }

    const updatedRecord = {
      ...records[targetIndex],
      fineAmount: 0,
      fineWaived: true
    };

    records[targetIndex] = updatedRecord;
    transaction.update(attRef, { records });

    return updatedRecord;
  });
}

export async function getAllUsers() {
  const snap = await getDocs(collection(db, 'users'));
  return snap.docs
    .map((d) => ({
      uid: d.id,
      ...d.data(),
      monthlySalary: Number(d.data().monthlySalary || 0)
    }))
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

export async function updateWorkerProfile(uid, updates) {
  const userRef = doc(db, 'users', uid);
  const payload = {};
  if (typeof updates.monthlySalary !== 'undefined') {
    payload.monthlySalary = Math.max(0, Number(updates.monthlySalary || 0));
  }
  if (typeof updates.role !== 'undefined') {
    payload.role = updates.role === 'admin' ? 'admin' : 'worker';
  }
  if (typeof updates.name === 'string' && updates.name.trim()) {
    payload.name = updates.name.trim();
  }
  if (typeof updates.position === 'string') {
    payload.position = updates.position.trim();
  }
  await updateDoc(userRef, payload);
  return payload;
}

/**
 * Admin sessiyasini buzmasdan yangi ishchi yaratish (Firebase Auth + Firestore)
 */
export async function createWorkerByAdmin({ name, email, password, position, monthlySalary }) {
  const authUser = await createWorkerAuthAccount(name, email, password);
  const profile = {
    name: authUser.name,
    email: authUser.email,
    photoURL: '',
    role: 'worker',
    position: (position || '').trim(),
    monthlySalary: Math.max(0, Number(monthlySalary || 0)),
    createdAt: new Date().toISOString()
  };
  await setDoc(doc(db, 'users', authUser.uid), profile);
  return { uid: authUser.uid, ...profile };
}

export async function createPayout({
  userId,
  workerName,
  monthKey,
  amountDue,
  amountPaid,
  deductedAmount,
  reason,
  adminId
}) {
  const payload = {
    userId,
    workerName: workerName || 'Ishchi',
    monthKey,
    amountDue: Math.max(0, Number(amountDue || 0)),
    amountPaid: Math.max(0, Number(amountPaid || 0)),
    deductedAmount: Math.max(0, Number(deductedAmount || 0)),
    reason: (reason || '').trim(),
    paidAt: new Date().toISOString(),
    adminId
  };
  const docRef = await addDoc(collection(db, 'payouts'), payload);
  return { id: docRef.id, ...payload };
}

export async function getAllPayouts() {
  const q = query(collection(db, 'payouts'), orderBy('paidAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function getUserPayouts(userId) {
  const q = query(
    collection(db, 'payouts'),
    where('userId', '==', userId),
    orderBy('paidAt', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
