import React, { useEffect, useState } from 'react';
import { IconX, IconWallet } from './Icons';
import { formatCurrency, formatMonthLabel } from '../utils/dateTime';

export default function PayoutModal({
  isOpen,
  onClose,
  worker,
  monthKey,
  suggestedDue,
  suggestedDeduction,
  alreadyPaid,
  onSubmit
}) {
  const [amountPaid, setAmountPaid] = useState('');
  const [deductedAmount, setDeductedAmount] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const netDue = Math.max(0, Math.round(suggestedDue || 0));
    const fine = Math.max(0, Math.round(suggestedDeduction || 0));
    setAmountPaid(String(netDue));
    setDeductedAmount(String(fine));
    setReason('');
    setError('');
  }, [isOpen, suggestedDue, suggestedDeduction, worker?.uid]);

  if (!isOpen || !worker) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const paid = Number(amountPaid);
    const deducted = Number(deductedAmount || 0);

    if (!Number.isFinite(paid) || paid < 0) {
      setError('Berilgan pul summasi to‘g‘ri kiritilmagan.');
      return;
    }
    if (!Number.isFinite(deducted) || deducted < 0) {
      setError('Olib qolingan summa to‘g‘ri kiritilmagan.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        userId: worker.uid,
        workerName: worker.name,
        monthKey,
        amountDue: Math.max(0, Math.round(suggestedDue || 0)),
        amountPaid: Math.round(paid),
        deductedAmount: Math.round(deducted),
        reason: reason.trim()
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'To‘lovni saqlashda xatolik yuz berdi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Pul berish oynasi">
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title-group">
            <span className="modal-icon-badge modal-icon-badge--accent">
              <IconWallet size={18} />
            </span>
            <div>
              <h3>Pul berish</h3>
              <p className="muted-text">
                {worker.name} • {formatMonthLabel(monthKey)}
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Yopish">
            <IconX size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="payout-summary-grid">
            <div className="summary-tile">
              <span className="summary-tile__label">Berish kerak bo‘lgan pul</span>
              <strong className="summary-tile__value">{formatCurrency(suggestedDue)}</strong>
            </div>
            <div className="summary-tile">
              <span className="summary-tile__label">Oldin berilgan</span>
              <strong className="summary-tile__value muted-value">{formatCurrency(alreadyPaid)}</strong>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="payout-paid">Berilgan pul (so‘m)</label>
            <input
              id="payout-paid"
              type="number"
              min="0"
              step="any"
              className="form-input"
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
              placeholder="Masalan: 3500000"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="payout-deducted">Olib qolingan pul — jarima/ushlanma (so‘m)</label>
            <input
              id="payout-deducted"
              type="number"
              min="0"
              step="any"
              className="form-input"
              value={deductedAmount}
              onChange={(e) => setDeductedAmount(e.target.value)}
              placeholder="0"
            />
          </div>

          <div className="form-group">
            <label htmlFor="payout-reason">Sababi (ixtiyoriy)</label>
            <textarea
              id="payout-reason"
              rows={2}
              className="form-input form-textarea"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Masalan: oylik to‘lov, avans, kechikish jarimasi..."
            />
          </div>

          {error && <div className="alert-box alert-box--error">{error}</div>}

          <div className="modal-footer modal-footer--actions">
            <button type="button" className="btn btn--secondary" onClick={onClose}>
              Bekor qilish
            </button>
            <button type="submit" className="btn btn--primary" disabled={submitting}>
              {submitting ? 'Saqlanmoqda...' : 'To‘lovni saqlash'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
