import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { IconX, IconAlert, IconScan } from './Icons';

function extractCheckInPath(rawText) {
  if (!rawText) return null;
  const trimmed = rawText.trim();

  // Agar to'liq URL bo'lsa
  try {
    const parsed = new URL(trimmed);
    const match = parsed.pathname.match(/\/check-in\/([^/]+)\/([^/]+)/);
    if (match) {
      return `/check-in/${match[1]}/${match[2]}`;
    }
  } catch {
    // Nisbiy yo'l bo'lishi mumkin
  }

  const relativeMatch = trimmed.match(/\/?check-in\/([^/\s]+)\/([^/\s]+)/);
  if (relativeMatch) {
    return `/check-in/${relativeMatch[1]}/${relativeMatch[2]}`;
  }

  return null;
}

async function safeStopAndClear(instance) {
  if (!instance) return;
  try {
    if (instance.isScanning) {
      await instance.stop();
    }
  } catch {
    // html5-qrcode ba'zan sinxron string xato tashlaydi:
    // "Cannot stop, scanner is not running or paused."
  }
  try {
    instance.clear();
  } catch {
    // ignore
  }
}

export default function QrScannerModal({ isOpen, onClose, onScanSuccess }) {
  const scannerRef = useRef(null);
  const handledRef = useRef(false);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(true);

  useEffect(() => {
    if (!isOpen) return undefined;

    let mounted = true;
    handledRef.current = false;
    setError('');
    setStarting(true);

    const readerId = 'qr-reader-container';

    const startScanner = async () => {
      try {
        const html5QrCode = new Html5Qrcode(readerId);
        scannerRef.current = html5QrCode;

        await html5QrCode.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: { width: 240, height: 240 },
            aspectRatio: 1.0
          },
          async (decodedText) => {
            if (handledRef.current || !mounted) return;
            const path = extractCheckInPath(decodedText);
            if (!path) {
              setError('Bu QR kod davomat tizimiga tegishli emas.');
              return;
            }
            handledRef.current = true;
            const activeInstance = scannerRef.current;
            scannerRef.current = null;
            await safeStopAndClear(activeInstance);
            if (mounted) {
              onScanSuccess(path);
            }
          },
          () => {
            // Har kadrda QR topilmasa normal — jim o'tkazamiz
          }
        );

        if (mounted) {
          setStarting(false);
        }
      } catch (err) {
        if (!mounted) return;
        setStarting(false);
        const msg = String(err?.message || err || '');
        if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('denied')) {
          setError('Kameraga ruxsat berilmadi. Brauzer sozlamalaridan kamerani yoqing.');
        } else if (msg.toLowerCase().includes('not found')) {
          setError('Qurilmada kamera topilmadi.');
        } else {
          setError('Kamerani ochib bo‘lmadi. HTTPS ulanishda ekaningizni tekshiring.');
        }
      }
    };

    const timer = setTimeout(startScanner, 120);

    return () => {
      mounted = false;
      clearTimeout(timer);
      const instance = scannerRef.current;
      scannerRef.current = null;
      safeStopAndClear(instance);
    };
  }, [isOpen, onScanSuccess]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="QR kod skaneri">
      <div className="modal-card modal-card--scanner">
        <div className="modal-header">
          <div className="modal-title-group">
            <span className="modal-icon-badge">
              <IconScan size={18} />
            </span>
            <div>
              <h3>QR kodni skaner qiling</h3>
              <p className="muted-text">Kamerani ofisdagi bugungi QR kodga qarating</p>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Skanerni yopish"
          >
            <IconX size={20} />
          </button>
        </div>

        <div className="scanner-viewport">
          <div id="qr-reader-container" className="scanner-feed" />
          <div className="scanner-overlay" aria-hidden="true">
            <div className="scanner-frame">
              <span className="scanner-corner tl" />
              <span className="scanner-corner tr" />
              <span className="scanner-corner bl" />
              <span className="scanner-corner br" />
              <span className="scanner-laser" />
            </div>
          </div>
          {starting && !error && (
            <div className="scanner-loading">
              <div className="spinner" />
              <span>Kamera ishga tushmoqda...</span>
            </div>
          )}
        </div>

        {error && (
          <div className="alert-box alert-box--error">
            <IconAlert size={18} />
            <span>{error}</span>
          </div>
        )}

        <div className="modal-footer">
          <button type="button" className="btn btn--secondary btn--full" onClick={onClose}>
            Bekor qilish
          </button>
        </div>
      </div>
    </div>
  );
}
