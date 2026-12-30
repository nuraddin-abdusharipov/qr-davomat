import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import QrScannerModal from '../components/QrScannerModal';
import { useAuth } from '../context/AuthContext';
import {
  getAttendanceRules,
  subscribeAttendanceByDate,
  getUserPayouts
} from '../utils/attendanceService';
import {
  DEFAULT_RULES,
  formatCurrency,
  formatDateUz,
  formatTimeFromISO,
  formatWorkedDuration,
  getStatusMeta,
  getTashkentDateKey,
  getTashkentTimeParts
} from '../utils/dateTime';
import { getCachedTodayRecord, setCachedTodayRecord } from '../utils/storage';
import { IconScan, IconClock, IconAlert, IconWallet, IconCheck } from '../components/Icons';

export default function WorkerDashboard() {
  const { user, syncing } = useAuth();
  const navigate = useNavigate();

  const [rules, setRules] = useState(DEFAULT_RULES);
  const [todayKey, setTodayKey] = useState(() => getTashkentDateKey());
  const [todayRecord, setTodayRecord] = useState(() => getCachedTodayRecord(getTashkentDateKey()));
  const [payouts, setPayouts] = useState([]);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [clockText, setClockText] = useState(() => getTashkentTimeParts().formatted);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    const timer = setInterval(() => {
      setClockText(getTashkentTimeParts(new Date(), rules.timezone).formatted);
    }, 1000 * 15);
    return () => clearInterval(timer);
  }, [rules.timezone]);

  useEffect(() => {
    let unsub = null;
    let mounted = true;

    async function init() {
      const loadedRules = await getAttendanceRules();
      if (!mounted) return;
      setRules(loadedRules);

      const dateKey = getTashkentDateKey(new Date(), loadedRules.timezone);
      setTodayKey(dateKey);

      const cached = getCachedTodayRecord(dateKey);
      if (cached) {
        setTodayRecord(cached);
      }

      unsub = subscribeAttendanceByDate(
        dateKey,
        (attDoc) => {
          if (!mounted) return;
          const myRec = attDoc?.records?.find((r) => r.userId === user?.uid) || null;
          setTodayRecord(myRec);
          setCachedTodayRecord(dateKey, myRec);
          setLoadingData(false);
        },
        () => {
          if (mounted) setLoadingData(false);
        }
      );

      if (user?.uid) {
        try {
          const list = await getUserPayouts(user.uid);
          if (mounted) setPayouts(list.slice(0, 5));
        } catch {
          // Index hali yaratilmagan bo'lsa e'tiborsiz qoldiramiz
        }
      }
    }

    if (user?.uid) {
      init();
    }

    return () => {
      mounted = false;
      if (unsub) unsub();
    };
  }, [user?.uid]);

  const handleScanSuccess = useCallback(
    (path) => {
      setScannerOpen(false);
      navigate(path);
    },
    [navigate]
  );

  const statusMeta = getStatusMeta(todayRecord);
  const avatarFallback = (user?.name || 'I').charAt(0).toUpperCase();

  return (
    <div className="page-shell">
      <AppHeader />

      <main className="container container--worker">
        {/* Profil kartasi */}
        <section className="card profile-hero fade-in-up">
          <div className="profile-hero__left">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.name}
                className="avatar avatar--lg"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="avatar avatar--lg avatar--fallback">{avatarFallback}</div>
            )}
            <div>
              <p className="muted-text">
                {formatDateUz(todayKey)} • {clockText}
              </p>
              <div className="name-with-role">
                <h1 className="profile-name">{user?.name || 'Ishchi'}</h1>
                {user?.position && <span className="role-pill">{user.position}</span>}
              </div>
              <p className="muted-text profile-email">{user?.email}</p>
            </div>
          </div>

          <div className="profile-hero__right">
            <span className={`status-badge status-badge--${statusMeta.tone}`}>
              <span className="status-dot" />
              {statusMeta.label}
            </span>
            {syncing && <small className="sync-hint">Sinxronlanmoqda...</small>}
          </div>
        </section>

        {/* Katta QR Skaner tugmasi */}
        <section className="card scanner-cta fade-in-up" style={{ animationDelay: '60ms' }}>
          <div className="scanner-cta__text">
            <h2>Kunlik QR Davomat</h2>
            <p className="muted-text">
              Ishga kelayotganda ham, ishdan ketayotganda ham bugungi QR kodni skaner qiling.
            </p>
          </div>
          <button
            type="button"
            className="btn btn--primary btn--xl btn--full scan-trigger-btn"
            onClick={() => setScannerOpen(true)}
          >
            <IconScan size={24} />
            <span>QR kodni skaner qilish</span>
          </button>
          <div className="rule-strip">
            <IconClock size={15} />
            <span>
              Ish vaqti: <strong>{rules.workStartTime}</strong> • Jarima:{' '}
              <strong>{rules.workStartTime}–{rules.fineEndTime || '11:00'}</strong> ({formatCurrency(rules.finePerMinute)}/daq)
            </span>
          </div>
        </section>

        {/* Bugungi natijalar */}
        <section className="stats-grid fade-in-up" style={{ animationDelay: '120ms' }}>
          <div className="card stat-card">
            <span className="stat-card__label">Kelgan vaqti</span>
            <strong className="stat-card__value">
              {loadingData && !todayRecord ? (
                <span className="skeleton skeleton--inline" />
              ) : (
                formatTimeFromISO(todayRecord?.checkIn, rules.timezone)
              )}
            </strong>
          </div>

          <div className="card stat-card">
            <span className="stat-card__label">Ketgan vaqti</span>
            <strong className="stat-card__value">
              {loadingData && !todayRecord ? (
                <span className="skeleton skeleton--inline" />
              ) : (
                formatTimeFromISO(todayRecord?.checkOut, rules.timezone)
              )}
            </strong>
          </div>

          <div className="card stat-card stat-card--highlight">
            <span className="stat-card__label">Ishlagan soati</span>
            <strong className="stat-card__value stat-card__value--sm">
              {todayRecord?.checkOut
                ? formatWorkedDuration(todayRecord.workedMinutes)
                : todayRecord?.checkIn
                  ? 'Jarayonda...'
                  : '—'}
            </strong>
          </div>
        </section>

        {/* Kechikish / Jarima ogohlantirishi */}
        {todayRecord?.lateMinutes > 0 && (
          <section className="alert-box alert-box--warning fade-in-up">
            <IconAlert size={20} />
            <div>
              <strong>
                Bugun {todayRecord.lateMinutes} daqiqa kechikish qayd etildi
                {todayRecord.status === 'very_late' ? ' (10:00+)' : ''}
              </strong>
              <p className="alert-sub">
                Hisoblangan jarima: <strong>{formatCurrency(todayRecord.fineAmount)}</strong>
              </p>
            </div>
          </section>
        )}

        {todayRecord?.checkIn && todayRecord?.checkOut && (
          <section className="alert-box alert-box--success fade-in-up">
            <IconCheck size={20} />
            <div>
              <strong>Bugungi davomat yakunlangan</strong>
              <p className="alert-sub">
                Jami ishlagan vaqtingiz: <strong>{formatWorkedDuration(todayRecord.workedMinutes)}</strong>
              </p>
            </div>
          </section>
        )}

        {/* Oxirgi to'lovlar (agar mavjud bo'lsa) */}
        {payouts.length > 0 && (
          <section className="card fade-in-up" style={{ animationDelay: '180ms' }}>
            <div className="section-head">
              <div className="section-head__title">
                <span className="modal-icon-badge modal-icon-badge--accent">
                  <IconWallet size={17} />
                </span>
                <h2>Oxirgi to‘lovlarim</h2>
              </div>
            </div>
            <div className="payout-list">
              {payouts.map((p) => (
                <div key={p.id} className="payout-item">
                  <div>
                    <strong>{p.monthKey}</strong>
                    {p.reason && <p className="muted-text">{p.reason}</p>}
                  </div>
                  <div className="payout-item__right">
                    <strong className="text-success">{formatCurrency(p.amountPaid)}</strong>
                    {Number(p.deductedAmount) > 0 && (
                      <small className="text-danger">
                        −{formatCurrency(p.deductedAmount)} ushlanma
                      </small>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <QrScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScanSuccess={handleScanSuccess}
      />
    </div>
  );
}
