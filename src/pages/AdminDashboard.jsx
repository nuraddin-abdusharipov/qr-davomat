import React, { useEffect, useMemo, useState, useCallback } from 'react';
import AppHeader from '../components/AppHeader';
import QrCodeModal from '../components/QrCodeModal';
import PayoutModal from '../components/PayoutModal';
import AddWorkerModal from '../components/AddWorkerModal';
import MonthlyChart from '../components/MonthlyChart';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import {
  getAllAttendanceDocs,
  getAllPayouts,
  getAllUsers,
  getAttendanceRules,
  getOrCreateTodayQR,
  saveAttendanceRules,
  updateWorkerProfile,
  createWorkerByAdmin,
  clearWorkerFineForDate,
  createPayout
} from '../utils/attendanceService';
import {
  DEFAULT_RULES,
  formatCurrency,
  formatDateUz,
  formatMonthLabel,
  formatTimeFromISO,
  formatWorkedDuration,
  getStatusMeta,
  getTashkentDateKey,
  getTashkentMonthKey
} from '../utils/dateTime';
import { getUiState, setUiState } from '../utils/storage';
import {
  IconQr,
  IconUsers,
  IconSettings,
  IconWallet,
  IconClock,
  IconAlert
} from '../components/Icons';

export default function AdminDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const initialUi = getUiState();
  const currentMonthKey = getTashkentMonthKey();
  const todayKey = getTashkentDateKey();

  const [activeTab, setActiveTab] = useState('overview'); // overview | payouts | settings
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [attendanceDocs, setAttendanceDocs] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [rules, setRules] = useState(DEFAULT_RULES);
  const [rulesForm, setRulesForm] = useState(DEFAULT_RULES);

  // Filtrlar (standart: faqat joriy oy)
  const [filterMode, setFilterMode] = useState(initialUi.filterMode || 'current');
  const [selectedMonth, setSelectedMonth] = useState(initialUi.selectedMonth || currentMonthKey);
  const [selectedWorker, setSelectedWorker] = useState(initialUi.selectedWorker || 'all');

  // Modallar
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrData, setQrData] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [payoutTarget, setPayoutTarget] = useState(null);
  const [addWorkerOpen, setAddWorkerOpen] = useState(false);
  const [waivingFineId, setWaivingFineId] = useState(null);
  const [savingRules, setSavingRules] = useState(false);
  const [salaryEdits, setSalaryEdits] = useState({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [loadedRules, loadedUsers, loadedAtt, loadedPayouts] = await Promise.all([
        getAttendanceRules(),
        getAllUsers(),
        getAllAttendanceDocs(),
        getAllPayouts().catch(() => [])
      ]);
      setRules(loadedRules);
      setRulesForm(loadedRules);
      setUsers(loadedUsers);
      setAttendanceDocs(loadedAtt);
      setPayouts(loadedPayouts);

      const editMap = {};
      loadedUsers.forEach((u) => {
        editMap[u.uid] = String(u.monthlySalary || 0);
      });
      setSalaryEdits(editMap);
    } catch (err) {
      showToast(err?.message || 'Ma’lumotlarni yuklashda xatolik', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    setUiState({ filterMode, selectedMonth, selectedWorker });
  }, [filterMode, selectedMonth, selectedWorker]);

  const activeMonthKey =
    filterMode === 'month' && selectedMonth ? selectedMonth : currentMonthKey;

  const handleOpenQR = async () => {
    setQrLoading(true);
    try {
      const qr = await getOrCreateTodayQR();
      setQrData(qr);
      setQrModalOpen(true);
    } catch (err) {
      showToast(err?.message || 'QR kod yaratishda xatolik', 'error');
    } finally {
      setQrLoading(false);
    }
  };

  // Bugungi attendance hujjati
  const todayDoc = useMemo(
    () => attendanceDocs.find((d) => d.date === todayKey) || null,
    [attendanceDocs, todayKey]
  );

  // Filtrlangan davr bo'yicha yig'indilar
  const workerSummaries = useMemo(() => {
    const filteredDocs = attendanceDocs.filter((doc) => {
      const mKey = (doc.date || '').slice(0, 7);
      if (filterMode === 'current') return mKey === currentMonthKey;
      if (filterMode === 'month' && selectedMonth) return mKey === selectedMonth;
      return true;
    });

    const workers = users.filter((u) =>
      selectedWorker === 'all' ? true : u.uid === selectedWorker
    );

    return workers.map((worker) => {
      let daysWorked = 0;
      let totalWorkedMinutes = 0;
      let totalLateMinutes = 0;
      let totalFine = 0;
      let veryLateCount = 0;

      filteredDocs.forEach((doc) => {
        const rec = doc.records?.find((r) => r.userId === worker.uid);
        if (!rec || !rec.checkIn) return;
        daysWorked += 1;
        totalWorkedMinutes += Number(rec.workedMinutes || 0);
        totalLateMinutes += Number(rec.lateMinutes || 0);
        totalFine += Number(rec.fineAmount || 0);
        if (rec.status === 'very_late') veryLateCount += 1;
      });

      const todayRecord = todayDoc?.records?.find((r) => r.userId === worker.uid) || null;
      const monthPayouts = payouts.filter(
        (p) =>
          p.userId === worker.uid &&
          (filterMode === 'all' ? true : p.monthKey === activeMonthKey)
      );
      const alreadyPaid = monthPayouts.reduce((sum, p) => sum + Number(p.amountPaid || 0), 0);
      const suggestedDue = Math.max(0, Number(worker.monthlySalary || 0) - totalFine - alreadyPaid);

      return {
        worker,
        todayRecord,
        daysWorked,
        totalWorkedMinutes,
        totalLateMinutes,
        totalFine,
        veryLateCount,
        alreadyPaid,
        suggestedDue
      };
    });
  }, [
    attendanceDocs,
    users,
    todayDoc,
    payouts,
    filterMode,
    selectedMonth,
    selectedWorker,
    currentMonthKey,
    activeMonthKey
  ]);

  const kpi = useMemo(() => {
    const totalWorkers = users.filter((u) => u.role !== 'admin').length;
    const presentToday = todayDoc?.records?.filter((r) => r.checkIn).length || 0;
    const veryLateToday =
      todayDoc?.records?.filter((r) => r.status === 'very_late').length || 0;
    const totalFine = workerSummaries.reduce((sum, s) => sum + s.totalFine, 0);
    const totalWorkedMinutes = workerSummaries.reduce(
      (sum, s) => sum + s.totalWorkedMinutes,
      0
    );
    return { totalWorkers, presentToday, veryLateToday, totalFine, totalWorkedMinutes };
  }, [users, todayDoc, workerSummaries]);

  // Tanlangan bitta ishchining sana bo'yicha barcha kelish-ketish va to'lov tarixi
  const selectedWorkerHistory = useMemo(() => {
    if (selectedWorker === 'all') return [];
    const inPeriod = (dateKey) => {
      const mKey = (dateKey || '').slice(0, 7);
      if (filterMode === 'current') return mKey === currentMonthKey;
      if (filterMode === 'month' && selectedMonth) return mKey === selectedMonth;
      return true;
    };

    const byDate = new Map();

    attendanceDocs.forEach((doc) => {
      if (!inPeriod(doc.date)) return;
      const rec = doc.records?.find((r) => r.userId === selectedWorker);
      if (rec && rec.checkIn) {
        byDate.set(doc.date, {
          date: doc.date,
          ...rec,
          paidToday: 0,
          paidNotes: []
        });
      }
    });

    payouts.forEach((p) => {
      if (p.userId !== selectedWorker || !p.paidAt) return;
      const pDate = getTashkentDateKey(new Date(p.paidAt), rules.timezone);
      if (!inPeriod(pDate)) return;
      const existing = byDate.get(pDate) || {
        date: pDate,
        userId: selectedWorker,
        checkIn: null,
        checkOut: null,
        workedMinutes: 0,
        lateMinutes: 0,
        fineAmount: 0,
        status: null,
        paidToday: 0,
        paidNotes: []
      };
      existing.paidToday += Number(p.amountPaid || 0);
      if (p.reason) existing.paidNotes.push(p.reason);
      byDate.set(pDate, existing);
    });

    return Array.from(byDate.values()).sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [
    attendanceDocs,
    payouts,
    selectedWorker,
    filterMode,
    selectedMonth,
    currentMonthKey,
    rules.timezone
  ]);

  const handleSaveSalary = async (uid) => {
    const salary = Number(salaryEdits[uid] || 0);
    try {
      await updateWorkerProfile(uid, { monthlySalary: salary });
      setUsers((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, monthlySalary: Math.max(0, salary) } : u))
      );
      showToast('Oylik maosh saqlandi', 'success');
    } catch (err) {
      showToast(err?.message || 'Maoshni saqlashda xatolik', 'error');
    }
  };

  const handleAddWorker = async (payload) => {
    const newWorker = await createWorkerByAdmin(payload);
    setUsers((prev) =>
      [...prev, newWorker].sort((a, b) => (a.name || '').localeCompare(b.name || ''))
    );
    setSalaryEdits((prev) => ({
      ...prev,
      [newWorker.uid]: String(newWorker.monthlySalary || 0)
    }));
    showToast(`${newWorker.name} muvaffaqiyatli qo‘shildi`, 'success');
  };

  const handleWaiveTodayFine = async (worker, todayRecord) => {
    if (!worker?.uid || !todayRecord || Number(todayRecord.fineAmount || 0) <= 0) return;
    const confirmed = window.confirm(
      `${worker.name} ning bugungi ${formatCurrency(todayRecord.fineAmount)} jarimasini olib tashlaysizmi?\n\n(Boshqa ishchilarning jarimasiga tegilmaydi.)`
    );
    if (!confirmed) return;

    setWaivingFineId(worker.uid);
    try {
      const updated = await clearWorkerFineForDate(todayKey, worker.uid);
      setAttendanceDocs((prev) =>
        prev.map((docItem) => {
          if (docItem.date !== todayKey) return docItem;
          return {
            ...docItem,
            records: (docItem.records || []).map((rec) =>
              rec.userId === worker.uid ? updated : rec
            )
          };
        })
      );
      showToast(`${worker.name} ning bugungi jarimasi olib tashlandi`, 'success');
    } catch (err) {
      showToast(err?.message || 'Jarimani olib tashlashda xatolik', 'error');
    } finally {
      setWaivingFineId(null);
    }
  };

  const handlePayoutSubmit = async (payload) => {
    const saved = await createPayout({ ...payload, adminId: user.uid });
    setPayouts((prev) => [saved, ...prev]);
    showToast(`${payload.workerName} uchun to‘lov saqlandi`, 'success');
  };

  const handleSaveRules = async (e) => {
    e.preventDefault();
    setSavingRules(true);
    try {
      const updated = await saveAttendanceRules(rulesForm);
      setRules(updated);
      showToast('Davomat qoidalari yangilandi', 'success');
    } catch (err) {
      showToast(err?.message || 'Qoidalarni saqlashda xatolik', 'error');
    } finally {
      setSavingRules(false);
    }
  };

  return (
    <div className="page-shell">
      <AppHeader />

      <main className="container container--admin">
        {/* Yuqori sarlavha va QR tugma */}
        <section className="admin-hero fade-in-up">
          <div>
            <p className="muted-text">Bugun: {formatDateUz(todayKey)}</p>
            <h1>Admin Boshqaruv Paneli</h1>
          </div>
          <div className="admin-hero__actions">
            <button type="button" className="btn btn--secondary" onClick={loadAll}>
              Yangilash
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setAddWorkerOpen(true)}
            >
              <IconUsers size={18} />
              <span>+ Ishchi qo‘shish</span>
            </button>
            <button
              type="button"
              className="btn btn--primary btn--lg"
              onClick={handleOpenQR}
              disabled={qrLoading}
            >
              <IconQr size={20} />
              <span>{qrLoading ? 'Yuklanmoqda...' : 'QR kodni ochish'}</span>
            </button>
          </div>
        </section>

        {/* Tab navigatsiya */}
        <div className="tabs fade-in-up" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'overview'}
            className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <IconUsers size={16} />
            <span>Davomat va Analitika</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'payouts'}
            className={`tab-btn ${activeTab === 'payouts' ? 'active' : ''}`}
            onClick={() => setActiveTab('payouts')}
          >
            <IconWallet size={16} />
            <span>To‘lovlar tarixi</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'settings'}
            className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <IconSettings size={16} />
            <span>Sozlamalar</span>
          </button>
        </div>

        {activeTab === 'overview' && (
          <>
            {/* KPI kartalar */}
            <section className="kpi-grid fade-in-up">
              <div className="card kpi-card">
                <span className="stat-card__label">Jami ishchilar</span>
                <strong className="kpi-card__value">{kpi.totalWorkers}</strong>
                <small className="muted-text">Tizimda ro‘yxatdan o‘tgan</small>
              </div>
              <div className="card kpi-card">
                <span className="stat-card__label">Bugun kelganlar</span>
                <strong className="kpi-card__value text-success">{kpi.presentToday}</strong>
                <small className="muted-text">
                  {kpi.veryLateToday > 0
                    ? `${kpi.veryLateToday} ta 10:00+ kechikkan`
                    : 'Barchasi nazoratda'}
                </small>
              </div>
              <div className="card kpi-card">
                <span className="stat-card__label">Jami ishlagan vaqt</span>
                <strong className="kpi-card__value kpi-card__value--sm">
                  {formatWorkedDuration(kpi.totalWorkedMinutes)}
                </strong>
                <small className="muted-text">Tanlangan davr bo‘yicha</small>
              </div>
              <div className="card kpi-card">
                <span className="stat-card__label">Jami jarimalar</span>
                <strong className="kpi-card__value kpi-card__value--sm text-danger">
                  {formatCurrency(kpi.totalFine)}
                </strong>
                <small className="muted-text">
                  1 daq = {formatCurrency(rules.finePerMinute)}
                </small>
              </div>
            </section>

            {/* Filtrlar paneli */}
            <section className="card filter-bar fade-in-up">
              <div className="filter-pills">
                <button
                  type="button"
                  className={`filter-pill ${filterMode === 'current' ? 'active' : ''}`}
                  onClick={() => setFilterMode('current')}
                >
                  Joriy oy ({formatMonthLabel(currentMonthKey)})
                </button>
                <button
                  type="button"
                  className={`filter-pill ${filterMode === 'all' ? 'active' : ''}`}
                  onClick={() => setFilterMode('all')}
                >
                  Barcha davrlar
                </button>
              </div>

              <div className="filter-inputs">
                <label className="inline-field">
                  <span>Oy tanlash:</span>
                  <input
                    type="month"
                    className="form-input form-input--compact"
                    value={selectedMonth}
                    onChange={(e) => {
                      setSelectedMonth(e.target.value);
                      setFilterMode('month');
                    }}
                  />
                </label>

                <label className="inline-field">
                  <span>Ishchi:</span>
                  <select
                    className="form-input form-input--compact"
                    value={selectedWorker}
                    onChange={(e) => setSelectedWorker(e.target.value)}
                  >
                    <option value="all">Barcha ishchilar</option>
                    {users.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>

            {/* Oyma-oy grafik */}
            <MonthlyChart
              attendanceDocs={attendanceDocs}
              filterMode={filterMode}
              selectedMonth={selectedMonth}
              selectedWorker={selectedWorker}
              currentMonthKey={currentMonthKey}
            />

            {/* Ishchilar ro'yxati va kunlik/oylik jadval */}
            <section className="card fade-in-up">
              <div className="section-head">
                <div className="section-head__title">
                  <span className="modal-icon-badge">
                    <IconUsers size={18} />
                  </span>
                  <div>
                    <h2>Ishchilar jadvali</h2>
                    <p className="muted-text">
                      Bugungi kelish-ketish va tanlangan davr bo‘yicha natijalar
                    </p>
                  </div>
                </div>
              </div>

              {loading ? (
                <div className="skeleton-table">
                  <div className="skeleton skeleton--row" />
                  <div className="skeleton skeleton--row" />
                  <div className="skeleton skeleton--row" />
                </div>
              ) : workerSummaries.length === 0 ? (
                <div className="empty-state">
                  <p>Hali ishchilar ro‘yxatdan o‘tmagan.</p>
                </div>
              ) : (
                <div className="workers-grid">
                  {workerSummaries.map((item) => {
                    const { worker, todayRecord } = item;
                    const st = getStatusMeta(todayRecord);
                    return (
                      <article key={worker.uid} className="worker-card">
                        <div className="worker-card__head">
                          <div className="worker-card__id">
                            {worker.photoURL ? (
                              <img
                                src={worker.photoURL}
                                alt={worker.name}
                                className="avatar avatar--md"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="avatar avatar--md avatar--fallback">
                                {(worker.name || 'I').charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <div className="name-with-role">
                                <strong>{worker.name}</strong>
                                {worker.position && (
                                  <span className="role-pill">{worker.position}</span>
                                )}
                              </div>
                              <small className="muted-text">{worker.email}</small>
                            </div>
                          </div>
                          <span className={`status-badge status-badge--${st.tone}`}>
                            {st.label}
                          </span>
                        </div>

                        {todayRecord?.status === 'very_late' && (
                          <div className="mini-warning">
                            <IconAlert size={14} />
                            <span>10:00+ kechikkan / belgilanmagan</span>
                          </div>
                        )}

                        <div className="worker-metrics">
                          <div className="metric-cell">
                            <span>Kelgan</span>
                            <strong>
                              {formatTimeFromISO(todayRecord?.checkIn, rules.timezone)}
                            </strong>
                          </div>
                          <div className="metric-cell">
                            <span>Ketgan</span>
                            <strong>
                              {formatTimeFromISO(todayRecord?.checkOut, rules.timezone)}
                            </strong>
                          </div>
                          <div className="metric-cell">
                            <span>Bugun ishlagan</span>
                            <strong>
                              {todayRecord?.checkOut
                                ? formatWorkedDuration(todayRecord.workedMinutes)
                                : '—'}
                            </strong>
                          </div>
                          <div className="metric-cell">
                            <span>Davr ishlagan</span>
                            <strong>{formatWorkedDuration(item.totalWorkedMinutes)}</strong>
                          </div>
                          <div className="metric-cell">
                            <span>Kechikish</span>
                            <strong
                              className={item.totalLateMinutes > 0 ? 'text-warning' : ''}
                            >
                              {item.totalLateMinutes} daq.
                            </strong>
                          </div>
                          <div className="metric-cell">
                            <span>Jarima</span>
                            <strong className={item.totalFine > 0 ? 'text-danger' : ''}>
                              {formatCurrency(item.totalFine)}
                            </strong>
                          </div>
                        </div>

                        <div className="worker-salary-row">
                          <label className="salary-inline">
                            <span>Oylik maosh:</span>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              className="form-input form-input--compact"
                              value={salaryEdits[worker.uid] ?? ''}
                              onChange={(e) =>
                                setSalaryEdits((prev) => ({
                                  ...prev,
                                  [worker.uid]: e.target.value
                                }))
                              }
                            />
                          </label>
                          <button
                            type="button"
                            className="btn btn--secondary btn--sm"
                            onClick={() => handleSaveSalary(worker.uid)}
                          >
                            Saqlash
                          </button>
                        </div>

                        <div className="worker-card__foot">
                          <div className="muted-text">
                            Berish kerak: <strong>{formatCurrency(item.suggestedDue)}</strong>
                            {todayRecord?.fineWaived && (
                              <div className="text-success" style={{ fontSize: '0.75rem' }}>
                                Bugungi jarima bekor qilingan
                              </div>
                            )}
                          </div>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                            {todayRecord && Number(todayRecord.fineAmount || 0) > 0 && (
                              <button
                                type="button"
                                className="btn btn--secondary btn--sm text-danger"
                                disabled={waivingFineId === worker.uid}
                                onClick={() => handleWaiveTodayFine(worker, todayRecord)}
                              >
                                {waivingFineId === worker.uid
                                  ? 'O‘chirilmoqda...'
                                  : 'Jarimani olib tashlash'}
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn--primary btn--sm"
                              onClick={() => setPayoutTarget(item)}
                            >
                              <IconWallet size={15} />
                              <span>Pul berish</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {selectedWorker !== 'all' && (
                <div className="worker-history-block">
                  <div className="worker-history-head">
                    <h3>Kelish-ketish tarixi (sana bo‘yicha)</h3>
                    <span className="muted-text">
                      Jami {selectedWorkerHistory.length} kun
                    </span>
                  </div>

                  {selectedWorkerHistory.length === 0 ? (
                    <div className="empty-state empty-state--compact">
                      <p>Tanlangan davrda ushbu ishchining kelish-ketish yozuvlari yo‘q.</p>
                    </div>
                  ) : (
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Sana</th>
                            <th>Kelgan</th>
                            <th>Ketgan</th>
                            <th>Ishlagan</th>
                            <th>Kechikish</th>
                            <th>Jarima</th>
                            <th>Berilgan pul</th>
                            <th>Holat</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedWorkerHistory.map((row) => {
                            const rowStatus = getStatusMeta(row);
                            return (
                              <tr key={`${row.date}-${row.userId}`}>
                                <td>
                                  <strong>{formatDateUz(row.date)}</strong>
                                  <div className="muted-text" style={{ fontSize: '0.74rem' }}>
                                    {row.date}
                                  </div>
                                </td>
                                <td>{formatTimeFromISO(row.checkIn, rules.timezone)}</td>
                                <td>{formatTimeFromISO(row.checkOut, rules.timezone)}</td>
                                <td>
                                  {row.checkOut
                                    ? formatWorkedDuration(row.workedMinutes)
                                    : row.checkIn
                                      ? 'Jarayonda...'
                                      : '—'}
                                </td>
                                <td className={row.lateMinutes > 0 ? 'text-warning' : ''}>
                                  {row.lateMinutes > 0 ? `${row.lateMinutes} daq.` : '—'}
                                </td>
                                <td className={row.fineAmount > 0 ? 'text-danger' : ''}>
                                  {row.fineAmount > 0 ? formatCurrency(row.fineAmount) : '0 so‘m'}
                                </td>
                                <td className={row.paidToday > 0 ? 'text-success' : 'muted-text'}>
                                  {row.paidToday > 0 ? (
                                    <>
                                      <strong>{formatCurrency(row.paidToday)}</strong>
                                      {row.paidNotes.length > 0 && (
                                        <div
                                          className="muted-text"
                                          style={{ fontSize: '0.72rem' }}
                                        >
                                          {row.paidNotes.join(', ')}
                                        </div>
                                      )}
                                    </>
                                  ) : (
                                    '—'
                                  )}
                                </td>
                                <td>
                                  {row.checkIn ? (
                                    <span className={`status-badge status-badge--${rowStatus.tone}`}>
                                      {rowStatus.label}
                                    </span>
                                  ) : (
                                    <span className="status-badge status-badge--info">
                                      To‘lov
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === 'payouts' && (
          <section className="card fade-in-up">
            <div className="section-head">
              <div className="section-head__title">
                <span className="modal-icon-badge modal-icon-badge--accent">
                  <IconWallet size={18} />
                </span>
                <div>
                  <h2>To‘lovlar tarixi</h2>
                  <p className="muted-text">Barcha berilgan maosh va ushlanmalar</p>
                </div>
              </div>
            </div>

            {payouts.length === 0 ? (
              <div className="empty-state">
                <p>Hali birorta to‘lov kiritilmagan.</p>
              </div>
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Ishchi</th>
                      <th>Oy</th>
                      <th>Kerakli summa</th>
                      <th>Berilgan pul</th>
                      <th>Ushlanma</th>
                      <th>Sababi</th>
                      <th>Sana</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payouts.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <strong>{p.workerName}</strong>
                        </td>
                        <td>{p.monthKey}</td>
                        <td>{formatCurrency(p.amountDue)}</td>
                        <td className="text-success">
                          <strong>{formatCurrency(p.amountPaid)}</strong>
                        </td>
                        <td className={Number(p.deductedAmount) > 0 ? 'text-danger' : ''}>
                          {formatCurrency(p.deductedAmount)}
                        </td>
                        <td>{p.reason || '—'}</td>
                        <td className="muted-text">
                          {p.paidAt ? new Date(p.paidAt).toLocaleDateString('uz-UZ') : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {activeTab === 'settings' && (
          <section className="card settings-card fade-in-up">
            <div className="section-head">
              <div className="section-head__title">
                <span className="modal-icon-badge">
                  <IconClock size={18} />
                </span>
                <div>
                  <h2>Davomat va jarima qoidalari</h2>
                  <p className="muted-text">
                    Vaqt zonasi: <strong>{rulesForm.timezone}</strong> (UTC+5)
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveRules} className="settings-form">
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="workStartTime">Ish boshlanish vaqti</label>
                  <input
                    id="workStartTime"
                    type="time"
                    className="form-input"
                    value={rulesForm.workStartTime}
                    onChange={(e) =>
                      setRulesForm((prev) => ({ ...prev, workStartTime: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="lateCutoffTime">10:00+ ogohlantirish chegarasi</label>
                  <input
                    id="lateCutoffTime"
                    type="time"
                    className="form-input"
                    value={rulesForm.lateCutoffTime}
                    onChange={(e) =>
                      setRulesForm((prev) => ({ ...prev, lateCutoffTime: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="fineEndTime">Jarima tugash vaqti (nechigacha)</label>
                  <input
                    id="fineEndTime"
                    type="time"
                    className="form-input"
                    value={rulesForm.fineEndTime || '11:00'}
                    onChange={(e) =>
                      setRulesForm((prev) => ({ ...prev, fineEndTime: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="finePerMinute">Har daqiqa jarima (so‘m)</label>
                  <input
                    id="finePerMinute"
                    type="number"
                    min="0"
                    step="any"
                    className="form-input"
                    value={rulesForm.finePerMinute}
                    onChange={(e) =>
                      setRulesForm((prev) => ({
                        ...prev,
                        finePerMinute: Number(e.target.value)
                      }))
                    }
                    required
                  />
                </div>
              </div>

              <button type="submit" className="btn btn--primary" disabled={savingRules}>
                {savingRules ? 'Saqlanmoqda...' : 'Qoidalarni saqlash'}
              </button>
            </form>
          </section>
        )}
      </main>

      <QrCodeModal
        isOpen={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        qrData={qrData}
      />

      <PayoutModal
        isOpen={Boolean(payoutTarget)}
        onClose={() => setPayoutTarget(null)}
        worker={payoutTarget?.worker}
        monthKey={activeMonthKey}
        suggestedDue={payoutTarget?.suggestedDue || 0}
        suggestedDeduction={payoutTarget?.totalFine || 0}
        alreadyPaid={payoutTarget?.alreadyPaid || 0}
        onSubmit={handlePayoutSubmit}
      />

      <AddWorkerModal
        isOpen={addWorkerOpen}
        onClose={() => setAddWorkerOpen(false)}
        onSubmit={handleAddWorker}
      />
    </div>
  );
}
