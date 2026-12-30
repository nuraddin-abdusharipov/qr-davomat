import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { IconQr, IconSun, IconMoon, IconLogOut, IconShield } from './Icons';

export default function AppHeader() {
  const { user, isAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();

  return (
    <header className="app-header no-print">
      <div className="app-header__inner">
        <Link to={isAdmin ? '/admin' : '/'} className="brand">
          <span className="brand__logo">
            <IconQr size={20} />
          </span>
          <span className="brand__text">
            <strong>QR Davomat</strong>
            <small>{isAdmin ? 'Admin panel' : 'Ishchi kabineti'}</small>
          </span>
        </Link>

        <div className="header-actions">
          {isAdmin && (
            <nav className="header-nav" aria-label="Asosiy navigatsiya">
              <Link
                to="/admin"
                className={`nav-pill ${location.pathname.startsWith('/admin') ? 'active' : ''}`}
              >
                <IconShield size={15} />
                <span>Admin</span>
              </Link>
              <Link
                to="/"
                className={`nav-pill ${location.pathname === '/' ? 'active' : ''}`}
              >
                <span>Ishchi</span>
              </Link>
            </nav>
          )}

          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label="Mavzuni almashtirish"
            title={theme === 'dark' ? 'Yorug‘ rejim' : 'Tungi rejim'}
          >
            {theme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
          </button>

          {user && (
            <button
              type="button"
              className="icon-btn icon-btn--danger"
              onClick={logout}
              aria-label="Chiqish"
              title="Tizimdan chiqish"
            >
              <IconLogOut size={18} />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
