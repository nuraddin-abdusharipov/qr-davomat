import React, { useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { IconX, IconDownload, IconPrinter, IconQr } from './Icons';
import { formatDateUz } from '../utils/dateTime';
import { useToast } from './Toast';

export default function QrCodeModal({ isOpen, onClose, qrData }) {
  const canvasWrapRef = useRef(null);
  const { showToast } = useToast();

  if (!isOpen || !qrData) return null;

  const qrUrl = qrData.url || `${window.location.origin}/check-in/${qrData.date}/${qrData.token}`;

  const handleDownload = () => {
    const canvas = canvasWrapRef.current?.querySelector('canvas');
    if (!canvas) return;
    const pngUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = `qr-davomat-${qrData.date}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('QR kod PNG formatida yuklab olindi', 'success');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(qrUrl);
      showToast('Havola nusxalandi', 'success');
    } catch {
      showToast('Havolani nusxalab bo‘lmadi', 'error');
    }
  };

  return (
    <div className="modal-backdrop print-area-wrapper" role="dialog" aria-modal="true" aria-label="Kunlik QR kod">
      <div className="modal-card modal-card--qr print-area">
        <div className="modal-header no-print">
          <div className="modal-title-group">
            <span className="modal-icon-badge">
              <IconQr size={18} />
            </span>
            <div>
              <h3>Bugungi Davomat QR Kodi</h3>
              <p className="muted-text">{formatDateUz(qrData.date)}</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Yopish">
            <IconX size={20} />
          </button>
        </div>

        <div className="qr-display-body">
          <div className="print-only qr-print-heading">
            <h2>QR Davomat — {formatDateUz(qrData.date)}</h2>
            <p>Ishga kelganda va ketganda ushbu QR kodni skaner qiling</p>
          </div>

          <div className="qr-canvas-frame" ref={canvasWrapRef}>
            <QRCodeCanvas
              value={qrUrl}
              size={250}
              level="H"
              includeMargin
              bgColor="#ffffff"
              fgColor="#0f172a"
            />
          </div>

          <div className="qr-meta-box no-print">
            <div className="qr-meta-row">
              <span>Sana:</span>
              <strong>{qrData.date}</strong>
            </div>
            <div className="qr-meta-row">
              <span>Token:</span>
              <code className="code-pill">{qrData.token?.slice(0, 12)}…</code>
            </div>
          </div>

          <p className="qr-hint">
            Ishchilar <strong>ishga kelayotganda ham, ishdan ketayotganda ham</strong> aynan shu QR kodni skanerlaydi.
          </p>
        </div>

        <div className="modal-footer modal-footer--actions no-print">
          <button type="button" className="btn btn--secondary" onClick={handleCopy}>
            Havola nusxalash
          </button>
          <button type="button" className="btn btn--secondary" onClick={handleDownload}>
            <IconDownload size={16} />
            PNG yuklash
          </button>
          <button type="button" className="btn btn--primary" onClick={handlePrint}>
            <IconPrinter size={16} />
            Chop etish
          </button>
        </div>
      </div>
    </div>
  );
}
