import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// PWA Service Worker ro'yxatdan o'tkazish
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('Service worker xatolik:', err);
    });
  });
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
