import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { isFirebaseConfigured } from '../firebase';
import { useToast } from '../components/Toast';
import {
  IconQr,
  IconSun,
  IconMoon,
  IconAlert,
  IconLogIn
} from '../components/Icons';

export default function LoginPage() {
  const {
    user,
    loading,
    loginWithEmail,
    resetPassword,
    authError,
    setAuthError
  } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      const from = location.state?.from;
      if (from && from.startsWith('/check-in/')) {
        navigate(from, { replace: true });
        return;
      }
      navigate(user.role === 'admin' ? '/admin' : '/', { replace: true });
    }
  }, [user, loading, navigate, location.state]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) return;

    setSubmitting(true);
    try {
      const profile = await loginWithEmail(email, password);
      if (profile) {
        const from = location.state?.from;
        if (from && from.startsWith('/check-in/')) {
          navigate(from, { replace: true });
          return;
        }
        navigate(profile.role === 'admin' ? '/admin' : '/', { replace: true });
      }
    } catch {
      // authError AuthContext ichida o'rnatilgan
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async () => {
    if (!email.trim()) {
      setAuthError('Parolni tiklash uchun avval email manzilingizni kiriting.');
      return;
    }
    try {
      await resetPassword(email);
      showToast('Parolni tiklash havolasi emailingizga yuborildi', 'success');
    } catch {
      // authError AuthContext ichida ko'rsatiladi
    }
  };

  return (
    <div className="login-page">
      <div className="login-bg-orb login-bg-orb--one" aria-hidden="true" />
      <div className="login-bg-orb login-bg-orb--two" aria-hidden="true" />

      <button
        type="button"
        className="icon-btn login-theme-btn"
        onClick={toggleTheme}
        aria-label="Mavzuni almashtirish"
      >
        {theme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
      </button>

      <main className="login-card fade-in-up">
        <div className="login-logo">
          <IconQr size={34} />
        </div>

        <h1 className="login-title">QR Davomat Tizimi</h1>
        <p className="login-subtitle">
          Admin tomonidan berilgan email va parol bilan kiring
        </p>

        {!isFirebaseConfigured && (
          <div className="alert-box alert-box--warning" style={{ width: '100%', textAlign: 'left' }}>
            <IconAlert size={18} />
            <span>
              <strong>Diqqat:</strong> <code>.env</code> faylida Firebase kalitlari hali kiritilmagan.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              className="form-input"
              placeholder="example@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>

          <div className="form-group">
            <label htmlFor="auth-password">Parol</label>
            <input
              id="auth-password"
              type="password"
              className="form-input"
              placeholder="Parolingizni kiriting"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete="current-password"
            />
          </div>

          {authError && (
            <div className="alert-box alert-box--error" style={{ textAlign: 'left' }}>
              <IconAlert size={18} />
              <span>{authError}</span>
            </div>
          )}

          <button
            type="submit"
            className="btn btn--primary btn--lg btn--full"
            disabled={submitting}
          >
            {submitting ? <span className="spinner spinner--sm" /> : <IconLogIn size={19} />}
            <span>{submitting ? 'Kirilmoqda...' : 'Kirish'}</span>
          </button>
        </form>

        <button type="button" className="text-link-btn" onClick={handleReset}>
          Parolni unutdingizmi?
        </button>

        <p className="login-foot">
          Yangi ishchilarni faqat <strong>admin</strong> tizimga qo‘sha oladi.
        </p>
      </main>
    </div>
  );
}
