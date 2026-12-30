import React, { useState } from 'react';
import { IconX, IconUsers } from './Icons';

export const WORKER_POSITIONS = [
  'Kassir',
  'Ish boshqaruvchi',
  'Oshpaz',
  'Bosh oshpaz (Shef-povar)',
  'Tandirchi',
  'Ofitsiant',
  'Salatchi',
  'Idish-tovoq yuvuvchi',
  'Tozalovchi'
];

export default function AddWorkerModal({ isOpen, onClose, onSubmit }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [position, setPosition] = useState(WORKER_POSITIONS[0]);
  const [monthlySalary, setMonthlySalary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || password.length < 6) {
      setError('Ism, email va kamida 6 belgili parol kiriting.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        name: name.trim(),
        email: email.trim(),
        password,
        position,
        monthlySalary: Math.max(0, Number(monthlySalary || 0))
      });
      setName('');
      setEmail('');
      setPassword('');
      setPosition(WORKER_POSITIONS[0]);
      setMonthlySalary('');
      onClose();
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/email-already-in-use') {
        setError('Bu email bilan ishchi allaqachon ro‘yxatdan o‘tgan.');
      } else if (code === 'auth/invalid-email') {
        setError('Email manzili noto‘g‘ri.');
      } else if (code === 'auth/weak-password') {
        setError('Parol kamida 6 ta belgidan iborat bo‘lishi kerak.');
      } else {
        setError(err?.message || 'Ishchini qo‘shishda xatolik yuz berdi.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Yangi ishchi qo'shish">
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title-group">
            <span className="modal-icon-badge">
              <IconUsers size={18} />
            </span>
            <div>
              <h3>Yangi ishchi qo‘shish</h3>
              <p className="muted-text">Ishchi uchun lavozim, email va parol yaratish</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Yopish">
            <IconX size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-group">
            <label htmlFor="worker-name">Ism va familiya</label>
            <input
              id="worker-name"
              type="text"
              className="form-input"
              placeholder="Masalan: Jasur Karimov"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="worker-position">Lavozimi</label>
            <select
              id="worker-position"
              className="form-input"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              required
            >
              {WORKER_POSITIONS.map((pos) => (
                <option key={pos} value={pos}>
                  {pos}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="worker-email">Email</label>
            <input
              id="worker-email"
              type="email"
              className="form-input"
              placeholder="jasur@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="worker-password">Parol (ishchiga berish uchun)</label>
            <input
              id="worker-password"
              type="text"
              className="form-input"
              placeholder="Kamida 6 ta belgi"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="worker-salary">Oylik maosh (so‘m)</label>
            <input
              id="worker-salary"
              type="number"
              min="0"
              step="any"
              className="form-input"
              placeholder="Masalan: 4000000"
              value={monthlySalary}
              onChange={(e) => setMonthlySalary(e.target.value)}
            />
          </div>

          {error && <div className="alert-box alert-box--error">{error}</div>}

          <div className="modal-footer modal-footer--actions">
            <button type="button" className="btn btn--secondary" onClick={onClose}>
              Bekor qilish
            </button>
            <button type="submit" className="btn btn--primary" disabled={submitting}>
              {submitting ? 'Qo‘shilmoqda...' : 'Ishchini qo‘shish'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
