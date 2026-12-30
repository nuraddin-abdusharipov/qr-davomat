const KEYS = {
  PROFILE: 'qrd_cached_profile',
  LAST_CHECK_DATE: 'qrd_last_check_date',
  LAST_RECORD: 'qrd_last_record',
  THEME: 'qrd_ui_theme',
  UI_STATE: 'qrd_ui_state'
};

function safeRead(key, fallback = null) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage to'lgan yoki bloklangan bo'lishi mumkin
  }
}

export function getCachedProfile() {
  const data = safeRead(KEYS.PROFILE, null);
  if (!data || !data.uid) return null;
  // Hech qachon parol yoki maxfiy token saqlanmaydi
  return {
    uid: data.uid,
    name: data.name || '',
    email: data.email || '',
    photoURL: data.photoURL || '',
    role: data.role || 'worker',
    position: data.position || '',
    monthlySalary: Number(data.monthlySalary || 0)
  };
}

export function setCachedProfile(profile) {
  if (!profile?.uid) return;
  safeWrite(KEYS.PROFILE, {
    uid: profile.uid,
    name: profile.name || '',
    email: profile.email || '',
    photoURL: profile.photoURL || '',
    role: profile.role || 'worker',
    position: profile.position || '',
    monthlySalary: Number(profile.monthlySalary || 0),
    cachedAt: Date.now()
  });
}

export function clearCachedSession() {
  try {
    window.localStorage.removeItem(KEYS.PROFILE);
    window.localStorage.removeItem(KEYS.LAST_CHECK_DATE);
    window.localStorage.removeItem(KEYS.LAST_RECORD);
  } catch {
    // ignore
  }
}

export function getLastCheckDate() {
  return safeRead(KEYS.LAST_CHECK_DATE, '');
}

export function setLastCheckDate(dateStr) {
  safeWrite(KEYS.LAST_CHECK_DATE, dateStr || '');
}

export function getCachedTodayRecord(todayDate) {
  const cached = safeRead(KEYS.LAST_RECORD, null);
  if (!cached || cached.date !== todayDate) return null;
  return cached.record || null;
}

export function setCachedTodayRecord(todayDate, record) {
  if (!todayDate) return;
  safeWrite(KEYS.LAST_RECORD, {
    date: todayDate,
    record: record || null,
    updatedAt: Date.now()
  });
  setLastCheckDate(todayDate);
}

export function getStoredTheme() {
  try {
    const saved = window.localStorage.getItem(KEYS.THEME);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches) {
    return 'light';
  }
  return 'dark';
}

export function setStoredTheme(theme) {
  try {
    window.localStorage.setItem(KEYS.THEME, theme);
  } catch {
    // ignore
  }
}

export function getUiState() {
  return safeRead(KEYS.UI_STATE, { filterMode: 'current', selectedMonth: '', selectedWorker: 'all' });
}

export function setUiState(partial) {
  const prev = getUiState();
  safeWrite(KEYS.UI_STATE, { ...prev, ...partial });
}
