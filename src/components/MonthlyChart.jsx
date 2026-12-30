import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { formatCurrency, formatMonthLabel, formatWorkedDuration } from '../utils/dateTime';
import { IconChart } from './Icons';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip__title">{label}</div>
      <div className="chart-tooltip__row">
        <span className="dot dot--teal" />
        <span>Ishlagan vaqt:</span>
        <strong>{formatWorkedDuration(row.workedMinutes)}</strong>
      </div>
      <div className="chart-tooltip__row">
        <span className="dot dot--amber" />
        <span>Kechikish:</span>
        <strong>{row.lateMinutes} daqiqa</strong>
      </div>
      <div className="chart-tooltip__row">
        <span className="dot dot--rose" />
        <span>Jarima:</span>
        <strong>{formatCurrency(row.fineAmount)}</strong>
      </div>
    </div>
  );
}

export default function MonthlyChart({
  attendanceDocs,
  filterMode,
  selectedMonth,
  selectedWorker,
  currentMonthKey
}) {
  const chartData = useMemo(() => {
    const grouped = new Map();

    attendanceDocs.forEach((doc) => {
      const dateKey = doc.date || doc.id;
      const monthKey = dateKey.slice(0, 7);

      if (filterMode === 'current' && monthKey !== currentMonthKey) return;
      if (filterMode === 'month' && selectedMonth && monthKey !== selectedMonth) return;

      const records = Array.isArray(doc.records) ? doc.records : [];
      const matching =
        selectedWorker === 'all'
          ? records
          : records.filter((r) => r.userId === selectedWorker);

      if (!matching.length) return;

      const bucketKey = filterMode === 'all' ? monthKey : dateKey;
      const existing = grouped.get(bucketKey) || {
        key: bucketKey,
        label:
          filterMode === 'all'
            ? formatMonthLabel(monthKey)
            : `${dateKey.slice(8, 10)}.${dateKey.slice(5, 7)}`,
        workedMinutes: 0,
        workedHours: 0,
        lateMinutes: 0,
        fineAmount: 0,
        checkIns: 0
      };

      matching.forEach((r) => {
        existing.workedMinutes += Number(r.workedMinutes || 0);
        existing.lateMinutes += Number(r.lateMinutes || 0);
        existing.fineAmount += Number(r.fineAmount || 0);
        if (r.checkIn) existing.checkIns += 1;
      });
      existing.workedHours = Number((existing.workedMinutes / 60).toFixed(1));

      grouped.set(bucketKey, existing);
    });

    return Array.from(grouped.values()).sort((a, b) => (a.key < b.key ? -1 : 1));
  }, [attendanceDocs, filterMode, selectedMonth, selectedWorker, currentMonthKey]);

  const titleLabel =
    filterMode === 'current'
      ? `Joriy oy (${formatMonthLabel(currentMonthKey)})`
      : filterMode === 'month' && selectedMonth
        ? formatMonthLabel(selectedMonth)
        : 'Barcha davrlar (oyma-oy)';

  return (
    <section className="card chart-card">
      <div className="section-head">
        <div className="section-head__title">
          <span className="modal-icon-badge">
            <IconChart size={18} />
          </span>
          <div>
            <h2>Analitika grafigi</h2>
            <p className="muted-text">{titleLabel}</p>
          </div>
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="empty-state empty-state--compact">
          <p>Tanlangan filtr bo‘yicha davomat ma’lumotlari hali mavjud emas.</p>
        </div>
      ) : (
        <div className="chart-wrapper">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                axisLine={{ stroke: 'var(--border)' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--surface-hover)' }} />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
              <Bar
                dataKey="workedHours"
                name="Ishlagan soat"
                fill="var(--primary)"
                radius={[8, 8, 0, 0]}
                maxBarSize={42}
              />
              <Bar
                dataKey="lateMinutes"
                name="Kechikish (daq.)"
                fill="var(--warning)"
                radius={[8, 8, 0, 0]}
                maxBarSize={42}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
