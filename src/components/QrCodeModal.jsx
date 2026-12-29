import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function QrCodeModal({ show, roomCode, joinUrl, onClose, onCopyLink }) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrError, setQrError] = useState(false);

  useEffect(() => {
    let active = true;
    if (!show || !joinUrl) {
      setQrDataUrl('');
      setQrError(false);
      return;
    }

    QRCode.toDataURL(joinUrl, {
      width: 260,
      margin: 2,
      color: {
        dark: '#121212',
        light: '#ffffff'
      }
    })
      .then((url) => {
        if (active) {
          setQrDataUrl(url);
          setQrError(false);
        }
      })
      .catch(() => {
        if (active) {
          setQrDataUrl('');
          setQrError(true);
        }
      });

    return () => {
      active = false;
    };
  }, [show, joinUrl]);

  return (
    <div className={`modal-overlay ${show ? 'show' : ''}`} onClick={onClose}>
      <div className="modal-content glass-panel qr-modal" onClick={(e) => e.stopPropagation()}>
        <h2 className="section-title" style={{ marginBottom: '0.25rem' }}>สแกนเข้าห้องเรียน</h2>
        <div className="gold-divider-small" style={{ margin: '0.75rem auto 1rem' }}></div>

        <div className="qr-card">
          {qrDataUrl ? (
            <img src={qrDataUrl} alt={`QR Code ห้อง ${roomCode}`} className="qr-image" />
          ) : (
            <div className="qr-placeholder">
              {qrError ? 'ไม่สามารถสร้าง QR Code ได้' : 'กำลังสร้าง QR Code...'}
            </div>
          )}
        </div>

        <p className="qr-room-code">รหัสห้อง: <span>{roomCode}</span></p>
        <p className="description" style={{ fontSize: '0.82rem', wordBreak: 'break-all', marginTop: '0.25rem' }}>
          {joinUrl}
        </p>

        <div className="modal-actions mt-4">
          <button className="btn-luxury" onClick={onCopyLink}>
            <span className="btn-text-main">📋 คัดลอกลิงก์เข้าห้อง</span>
          </button>
          <button className="btn-luxury-outline" onClick={onClose}>
            <span className="btn-text-main">ปิดหน้าต่าง</span>
          </button>
        </div>
      </div>
    </div>
  );
}
