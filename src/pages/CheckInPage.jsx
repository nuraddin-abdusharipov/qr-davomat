import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import {
  getAttendanceByDate,
  getAttendanceRules,
  performCheckIn,
  performCheckOut
} from '../utils/attendanceService';
import {
  DEFAULT_RULES,
  formatCurrency,
  formatDateUz,
  formatTimeFromISO,
  formatWorkedDuration,
  getTashkentDateKey
} from '../utils/dateTime';
import { setCachedTodayRecord } from '../utils/storage';
import {
  IconAlert,
  IconArrowLeft,
  IconCheck,
  IconClock,
  IconLogIn,
  IconLogOut
} from '../components/Icons';

export default function CheckInPage() {
  const { date, token } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [rules, setRules] = useState(DEFAULT_RULES);
  const [status, setStatus] = useState('loading'); // loading | invalid | ready | error
  const [record, setRecord] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let mounted = true;

    async function validateQR() {
      setStatus('loading');
      setErrorMsg('');

      try {
        const loadedRules = await getAttendanceRules();
        if (!mounted) return;
        setRules(loadedRules);

        const todayKey = getTashkentDateKey(new Date(), loadedRules.timezone);
        if (!date || !token || date !== todayKey) {
          setStatus('invalid');
          setErrorMsg('QR kod yaroqsiz yoki eskirgan (bugungi sanaga mos kelmadi).');
          return;
        }

        const attDoc = await getAttendanceByDate(date);
        if (!mounted) return;

        if (!attDoc || attDoc.token !== token) {
          setStatus('invalid');
          setErrorMsg('QR kod yaroqsiz yoki eskirgan.');
          return;
        }

        const myRec = attDoc.records?.find((r) => r.userId === user?.uid) || null;
        setRecord(myRec);
        if (myRec) setCachedTodayRecord(todayKey, myRec);
        setStatus('ready');
      } catch (err) {
        if (!mounted) return;
        setStatus('error');
        setErrorMsg(err?.message || 'Ma’lumotni tekshirishda xatolik yuz berdi.');
      }
    }

    if (user?.uid) {
      validateQR();
    }

    return () => {
      mounted = false;
    };
  }, [date, token, user?.uid]);

  const handleCheckIn = async () => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      const result = await performCheckIn({ dateKey: date, token, user, rules });
      setRecord(result.record);
      setCachedTodayRecord(date, result.record);
      if (result.alreadyCheckedIn) {
        showToast('Siz allaqachon "Ishga keldim" deb belgilagansiz', 'warning');
      } else if (result.record.lateMinutes > 0) {
        showToast(
          `Kelish belgilandi (${result.record.lateMinutes} daq. kechikish)`,
          'warning'
        );
      } else {
        showToast('Ishga kelganingiz muvaffaqiyatli belgilandi!', 'success');
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Belgilashda xatolik yuz berdi.');
      showToast(err?.message || 'Xatolik yuz berdi', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckOut = async () => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      const result = await performCheckOut({ dateKey: date, token, user });
      setRecord(result.record);
      setCachedTodayRecord(date, result.record);
      if (result.alreadyCheckedOut) {
        showToast('Bugungi davomat allaqachon yakunlangan', 'warning');
      } else {
        showToast(
          `Yakunlandi! Ishlagan vaqt: ${formatWorkedDuration(result.record.workedMinutes)}`,
          'success'
        );
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Ketishni belgilashda xatolik yuz berdi.');
      showToast(err?.message || 'Xatolik yuz berdi', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-shell">
      <AppHeader />

      <main className="container container--narrow">
        <Link to="/" className="back-link">
          <IconArrowLeft size={18} />
          <span>Asosiy sahifaga qaytish</span>
        </Link>

        {status === 'loading' && (
          <section className="card checkin-card fade-in-up">
            <div className="spinner spinner--lg" />
            <h2>QR kod tekshirilmoqda...</h2>
            <p className="muted-text">Iltimos, bir soniya kuting.</p>
          </section>
        )}

        {(status === 'invalid' || status === 'error') && (
          <section className="card checkin-card checkin-card--error fade-in-up">
            <div className="state-icon state-icon--danger">
              <IconAlert size={36} />
            </div>
            <h1>QR kod yaroqsiz yoki eskirgan</h1>
            <p className="muted-text">{errorMsg}</p>
            <Link to="/" className="btn btn--primary btn--full">
              Bosh sahifaga qaytish
            </Link>
          </section>
        )}

        {status === 'ready' && (
          <section className="card checkin-card fade-in-up">
            <p className="checkin-date">{formatDateUz(date)}</p>
            <h1 className="checkin-title">Assalomu alaykum, {user?.name}</h1>

            {/* Holat 1: Hali kelmagan */}
            {!record?.checkIn && (
              <>
                <div className="checkin-badge-row">
                  <span className="status-badge status-badge--neutral">
                    <IconClock size={15} />
                    Ish boshlanishi: {rules.workStartTime}
                  </span>
                </div>

                <button
                  type="button"
                  className="btn btn--success btn--xl btn--full checkin-main-btn"
                  onClick={handleCheckIn}
                  disabled={submitting}
                >
                  {submitting ? (
                    <span className="spinner spinner--sm" />
                  ) : (
                    <IconLogIn size={24} />
                  )}
                  <span>{submitting ? 'Saqlanmoqda...' : 'Ishga keldim'}</span>
                </button>

                <p className="muted-text">
                  <strong>{rules.workStartTime}–{rules.fineEndTime || '11:00'}</strong> oralig‘ida kechiksangiz, har daqiqaga{' '}
                  <strong>{formatCurrency(rules.finePerMinute)}</strong> jarima hisoblanadi.
                </p>
              </>
            )}

            {/* Holat 2: Kelgan, lekin hali ketmagan */}
            {record?.checkIn && !record?.checkOut && (
              <>
                <div className="checkin-summary-grid">
                  <div className="summary-tile">
                    <span className="summary-tile__label">Kelgan vaqti</span>
                    <strong className="summary-tile__value">
                      {formatTimeFromISO(record.checkIn, rules.timezone)}
                    </strong>
                  </div>
                  <div className="summary-tile">
                    <span className="summary-tile__label">Kechikish</span>
                    <strong
                      className={`summary-tile__value ${
                        record.lateMinutes > 0 ? 'text-warning' : 'text-success'
                      }`}
                    >
                      {record.lateMinutes > 0 ? `${record.lateMinutes} daqiqa` : 'O‘z vaqtida'}
                    </strong>
                  </div>
                </div>

                {record.lateMinutes > 0 && (
                  <div
                    className={`alert-box ${
                      record.status === 'very_late' ? 'alert-box--error' : 'alert-box--warning'
                    }`}
                  >
                    <IconAlert size={18} />
                    <span>
                      {record.status === 'very_late'
                        ? `10:00+ kechikish qayd etildi! Jarima: ${formatCurrency(record.fineAmount)}`
                        : `Jarima summasi: ${formatCurrency(record.fineAmount)}`}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  className="btn btn--danger btn--xl btn--full checkin-main-btn"
                  onClick={handleCheckOut}
                  disabled={submitting}
                >
                  {submitting ? (
                    <span className="spinner spinner--sm" />
                  ) : (
                    <IconLogOut size={24} />
                  )}
                  <span>{submitting ? 'Saqlanmoqda...' : 'Ishdan ketdim'}</span>
                </button>

                <p className="muted-text">
                  Ishni tugatganingizda ushbu tugmani bosing — jami ishlagan soatingiz avtomatik hisoblanadi.
                </p>
              </>
            )}

            {/* Holat 3: Ikkalasini ham belgilagan */}
            {record?.checkIn && record?.checkOut && (
              <>
                <div className="state-icon state-icon--success">
                  <IconCheck size={38} />
                </div>
                <h2 className="done-heading">Bugungi davomat yakunlangan</h2>

                <div className="checkin-summary-grid checkin-summary-grid--3">
                  <div className="summary-tile">
                    <span className="summary-tile__label">Kelgan vaqti</span>
                    <strong className="summary-tile__value">
                      {formatTimeFromISO(record.checkIn, rules.timezone)}
                    </strong>
                  </div>
                  <div className="summary-tile">
                    <span className="summary-tile__label">Ketgan vaqti</span>
                    <strong className="summary-tile__value">
                      {formatTimeFromISO(record.checkOut, rules.timezone)}
                    </strong>
                  </div>
                  <div className="summary-tile summary-tile--accent">
                    <span className="summary-tile__label">Jami ishlagan</span>
                    <strong className="summary-tile__value">
                      {formatWorkedDuration(record.workedMinutes)}
                    </strong>
                  </div>
                </div>

                {record.lateMinutes > 0 && (
                  <div className="alert-box alert-box--warning">
                    <IconAlert size={18} />
                    <span>
                      Kechikish: {record.lateMinutes} daq. • Jarima:{' '}
                      <strong>{formatCurrency(record.fineAmount)}</strong>
                    </span>
                  </div>
                )}

                <Link to="/" className="btn btn--primary btn--full">
                  Kabinetga qaytish
                </Link>
              </>
            )}

            {errorMsg && <div className="alert-box alert-box--error">{errorMsg}</div>}
          </section>
        )}
      </main>
    </div>
  );
}
