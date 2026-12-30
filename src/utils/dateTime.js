export const DEFAULT_RULES = {
  timezone: 'Asia/Tashkent',
  workStartTime: '09:00',
  lateCutoffTime: '10:00',
  fineEndTime: '11:00',
  finePerMinute: 2000
};

/**
 * Asia/Tashkent bo'yicha YYYY-MM-DD formatidagi sana
 */
export function getTashkentDateKey(date = new Date(), timeZone = DEFAULT_RULES.timezone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

export function getTashkentMonthKey(date = new Date(), timeZone = DEFAULT_RULES.timezone) {
  return getTashkentDateKey(date, timeZone).slice(0, 7);
}

/**
 * Asia/Tashkent bo'yicha soat va daqiqa
 */
export function getTashkentTimeParts(date = new Date(), timeZone = DEFAULT_RULES.timezone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    hour: Number(map.hour === '24' ? 0 : map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
    formatted: `${map.hour === '24' ? '00' : map.hour}:${map.minute}`
  };
}

export function parseTimeToMinutes(timeStr = '09:00') {
  const [h, m] = String(timeStr).split(':').map((n) => Number(n) || 0);
  return h * 60 + m;
}

export function formatTimeFromISO(value, timeZone = DEFAULT_RULES.timezone) {
  if (!value) return '—';
  const date = typeof value === 'string' || typeof value === 'number' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('uz-UZ', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date);
}

export function formatDateUz(dateKey) {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey || '—';
  const [year, month, day] = dateKey.split('-');
  const months = [
    'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
    'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'
  ];
  return `${Number(day)} ${months[Number(month) - 1]} ${year}`;
}

export function formatMonthLabel(monthKey) {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey || '';
  const [year, month] = monthKey.split('-');
  const months = [
    'Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun',
    'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'
  ];
  return `${months[Number(month) - 1]} ${year}`;
}

/**
 * Daqiqalarni chiroyli ko'rinishga o'tkazish: "8 soat 45 daqiqa"
 */
export function formatWorkedDuration(totalMinutes) {
  const mins = Number(totalMinutes);
  if (!Number.isFinite(mins) || mins < 0) return '—';
  if (mins === 0) return '0 daqiqa';
  const hours = Math.floor(mins / 60);
  const remain = Math.round(mins % 60);
  if (hours === 0) return `${remain} daqiqa`;
  if (remain === 0) return `${hours} soat`;
  return `${hours} soat ${remain} daqiqa`;
}

export function formatCurrency(amount) {
  const num = Number(amount || 0);
  const formatted = Math.round(num)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${formatted} so'm`;
}

/**
 * Kechikish va jarimani hisoblash (Asia/Tashkent / UTC+5)
 */
export function calculateArrivalMetrics(checkInDate = new Date(), rules = DEFAULT_RULES) {
  const tz = rules?.timezone || DEFAULT_RULES.timezone;
  const startMinutes = parseTimeToMinutes(rules?.workStartTime || DEFAULT_RULES.workStartTime);
  const cutoffMinutes = parseTimeToMinutes(rules?.lateCutoffTime || DEFAULT_RULES.lateCutoffTime);
  const fineEndMinutes = parseTimeToMinutes(rules?.fineEndTime || DEFAULT_RULES.fineEndTime);
  const finePerMinute = Number(rules?.finePerMinute ?? DEFAULT_RULES.finePerMinute);

  const { hour, minute } = getTashkentTimeParts(checkInDate, tz);
  const arrivalMinutes = hour * 60 + minute;

  const lateMinutes = Math.max(0, arrivalMinutes - startMinutes);
  // Jarima faqat fineEndTime (standart 11:00) gacha hisoblanadi
  const cappedArrival = Math.min(arrivalMinutes, Math.max(startMinutes, fineEndMinutes));
  const fineMinutes = Math.max(0, cappedArrival - startMinutes);
  const fineAmount = fineMinutes * finePerMinute;

  let status = 'on_time';
  if (arrivalMinutes >= cutoffMinutes) {
    status = 'very_late'; // 10:00+ kechikkan / belgilanmagan
  } else if (lateMinutes > 0) {
    status = 'late';
  }

  return { lateMinutes, fineAmount, status };
}

export function calculateWorkedMinutes(checkInISO, checkOutISO) {
  if (!checkInISO || !checkOutISO) return 0;
  const start = new Date(checkInISO).getTime();
  const end = new Date(checkOutISO).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  return Math.round((end - start) / 60000);
}

export function getStatusMeta(record) {
  if (!record || !record.checkIn) {
    return { key: 'absent', label: 'Hali kelmagan', tone: 'neutral' };
  }
  if (record.status === 'very_late' && !record.checkOut) {
    return { key: 'very_late', label: '10:00+ kechikkan (Ishda)', tone: 'danger' };
  }
  if (record.checkIn && !record.checkOut) {
    return {
      key: record.lateMinutes > 0 ? 'working_late' : 'working',
      label: record.lateMinutes > 0 ? 'Ishda (kechikkan)' : 'Ishda',
      tone: record.lateMinutes > 0 ? 'warning' : 'success'
    };
  }
  if (record.status === 'very_late') {
    return { key: 'very_late_done', label: '10:00+ kechikkan / yakunlangan', tone: 'danger' };
  }
  if (record.lateMinutes > 0) {
    return { key: 'done_late', label: 'Ishdan ketgan (kechikkan)', tone: 'warning' };
  }
  return { key: 'done', label: 'Ishdan ketgan', tone: 'info' };
}

export function generateSecureToken(length = 24) {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const array = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(array);
  } else {
    for (let i = 0; i < length; i += 1) {
      array[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(array, (byte) => chars[byte % chars.length]).join('');
}
