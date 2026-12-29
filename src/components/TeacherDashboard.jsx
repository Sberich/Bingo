import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { QrCodeModal } from './QrCodeModal';
import { soundFX } from '../utils/soundEffects';
import { getEraInfo } from '../utils/eraFacts';

export function TeacherDashboard({ 
  roomCode, teacherName, timeLimit, setTimeLimit, latestClueText, latestAnswer,
  latestEra = '', latestFact = '',
  currentClues, timerData, remainingTime, players,
  nearBingoCount = 0, readyBingoCount = 0,
  loading, soundEnabled = true, onToggleSound, showToast,
  onDrawClue, onTogglePause, onEndRoom 
}) {
  const [showQrModal, setShowQrModal] = useState(false);
  const [showFlashcardManual, setShowFlashcardManual] = useState(false);
  const announcedWinnersRef = useRef(new Set());
  const confettiIntervalRef = useRef(null);
  const prevRemainingRef = useRef(remainingTime);

  const joinUrl = typeof window !== 'undefined'
    ? `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(roomCode)}`
    : '';

  // Reset manual flashcard toggle when moving to a new clue
  useEffect(() => {
    setShowFlashcardManual(false);
  }, [latestClueText]);

  // Countdown tick (1-5s) and time-up sound
  useEffect(() => {
    const prev = prevRemainingRef.current;
    prevRemainingRef.current = remainingTime;
    if (!timerData || timerData.isPaused) return;
    if (remainingTime !== prev) {
      if (remainingTime >= 1 && remainingTime <= 5) {
        soundFX.playTick(remainingTime <= 3);
      } else if (prev > 0 && remainingTime === 0) {
        soundFX.playTimeUp();
      }
    }
  }, [remainingTime, timerData]);

  const handleCopyLink = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      showToast?.('คัดลอกลิงก์เข้าห้องเรียบร้อยแล้ว', 'success');
    } catch {
      showToast?.('ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาคัดลอกจากหน้าต่าง QR', 'error');
    }
  };

  useEffect(() => {
    return () => {
      if (confettiIntervalRef.current) {
        clearInterval(confettiIntervalRef.current);
        confettiIntervalRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const newWinners = players.filter(p => Boolean(p.isBingo) && !announcedWinnersRef.current.has(p.name));
    if (newWinners.length > 0) {
      newWinners.forEach(p => announcedWinnersRef.current.add(p.name));
      soundFX.playBingoFanfare();
      if (confettiIntervalRef.current) {
        clearInterval(confettiIntervalRef.current);
      }
      const duration = 5 * 1000;
      const animationEnd = Date.now() + duration;
      const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 10000 };

      const randomInRange = (min, max) => Math.random() * (max - min) + min;

      confettiIntervalRef.current = setInterval(function() {
        const timeLeft = animationEnd - Date.now();

        if (timeLeft <= 0) {
          clearInterval(confettiIntervalRef.current);
          confettiIntervalRef.current = null;
          return;
        }

        const particleCount = 50 * (timeLeft / duration);
        confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } }));
        confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } }));
      }, 250);
    }
  }, [players]);

  const sortedPlayers = [...players].sort((a, b) => {
    if (a.isBingo && !b.isBingo) return -1;
    if (!a.isBingo && b.isBingo) return 1;
    if (a.isBingo && b.isBingo) {
      // Both have bingo, sort by timestamp if available (ascending)
      if (typeof a.isBingo === 'number' && typeof b.isBingo === 'number') {
        return a.isBingo - b.isBingo;
      }
    }
    return (b.score || 0) - (a.score || 0);
  });

  // Calculate bingo ranks without mutating player state objects
  let currentRank = 1;
  const rankedPlayers = sortedPlayers.map(p => (
    p.isBingo ? { ...p, rank: currentRank++ } : { ...p, rank: null }
  ));

  const timerPct = timerData && timerData.duration > 0
    ? Math.min(100, Math.max(0, (remainingTime / timerData.duration) * 100))
    : 0;
  const isTimeUp = Boolean(latestClueText && timerData && !timerData.isPaused && remainingTime === 0);
  const shouldShowFlashcard = Boolean(latestClueText && (isTimeUp || showFlashcardManual));
  const eraInfo = getEraInfo(latestEra);

  return (
    <div className="glass-panel wide-panel">
      <QrCodeModal
        show={showQrModal}
        roomCode={roomCode}
        joinUrl={joinUrl}
        onClose={() => setShowQrModal(false)}
        onCopyLink={handleCopyLink}
      />
      <div className="teacher-dashboard">
        <div className="dashboard-left">
          <h2 className="room-code-large">รหัสห้อง: <span>{roomCode}</span></h2>
          <div className="teacher-utility-bar">
            <button type="button" className="btn-chip" onClick={() => setShowQrModal(true)}>
              📱 QR เข้าห้อง
            </button>
            <button type="button" className="btn-chip" onClick={handleCopyLink}>
              📋 คัดลอกลิงก์
            </button>
            {onToggleSound && (
              <button type="button" className="btn-chip" onClick={onToggleSound}>
                {soundEnabled ? '🔊 เสียง: เปิด' : '🔇 เสียง: ปิด'}
              </button>
            )}
          </div>
          <p style={{color: 'var(--color-gold-light)', marginTop: '0.5rem', marginBottom: '1rem', opacity: 0.8}}>ผู้ควบคุม: ครู{teacherName}</p>
          <div className="gold-divider-small" style={{ margin: '0 0 1.5rem 0' }}></div>
          
          <div className="clue-display">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h4 style={{ margin: 0, color: 'var(--color-gold)' }}>สุ่มคำถาม {currentClues && currentClues.length > 0 && `(ข้อที่ ${currentClues.length})`}</h4>
              <div className="input-wrapper" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <label style={{ margin: 0 }}>เวลา (วิ)</label>
                <input type="number" value={timeLimit} onChange={e => setTimeLimit(e.target.value)} min="10" style={{ width: '80px', padding: '0.5rem', fontSize: '1em' }} />
              </div>
            </div>
            {latestEra && (
              <div style={{ marginBottom: '0.75rem' }}>
                <span className="era-badge">🏛️ ยุคสมัย: {latestEra}</span>
              </div>
            )}

            <div className="clue-box large animated-reveal" style={{ borderLeft: 'none', textAlign: 'center', minHeight: '120px' }}>
              {latestClueText ? latestClueText : <span style={{ opacity: 0.5 }}>ยังไม่ได้เริ่มสุ่ม</span>}
            </div>
            {latestAnswer && (
              <div className="answer-box" style={{ textAlign: 'center' }}>เฉลย: {latestAnswer}</div>
            )}
            
            {timerData && (
              <div className="timer-container mt-4">
                <div className="timer-bar" style={{ width: `${timerPct}%`, backgroundColor: remainingTime <= 5 ? '#ff4d4f' : 'var(--color-gold)' }}></div>
                <div className="timer-text" style={{ color: remainingTime <= 5 ? '#ff4d4f' : 'var(--color-gold-light)' }}>
                  {timerData.isPaused ? 'หยุดเวลาชั่วคราว' : remainingTime > 0 ? `เหลือเวลา ${remainingTime} วินาที` : 'หมดเวลา'}
                </div>
              </div>
            )}

            {shouldShowFlashcard && (
              <div className="flashcard-box animated-reveal">
                <div className="flashcard-header">
                  <span>📖 แฟลชการ์ดเกร็ดประวัติศาสตร์ ({eraInfo.label})</span>
                  {eraInfo.period && <span className="flashcard-period">{eraInfo.period}</span>}
                </div>
                {latestAnswer && <div className="flashcard-answer">เฉลย: {latestAnswer}</div>}
                <div className="flashcard-fact">{latestFact || eraInfo.summary}</div>
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem', flexDirection: 'column' }}>
              <button className="btn-luxury" onClick={onDrawClue} disabled={loading}>
                <span className="btn-text-main">
                  {loading && <span className="spinner"></span>}
                  {loading ? 'กำลังสุ่ม...' : 'สุ่มคำใบ้ต่อไป'}
                </span>
              </button>
              {timerData && (
                 <button className="btn-luxury-outline" onClick={onTogglePause} disabled={loading}>
                   <span className="btn-text-main">{timerData.isPaused ? '▶ เล่นต่อ' : '⏸ หยุดเวลา'}</span>
                 </button>
              )}
              {latestClueText && !isTimeUp && (
                <button
                  type="button"
                  className="btn-chip"
                  style={{ width: '100%', justifyContent: 'center', padding: '0.55rem 0.9rem' }}
                  onClick={() => setShowFlashcardManual(prev => !prev)}
                >
                  {showFlashcardManual ? 'ซ่อนแฟลชการ์ดเกร็ดความรู้' : '📖 แสดงแฟลชการ์ดเกร็ดความรู้'}
                </button>
              )}
            </div>
          </div>
        </div>
        
        <div className="dashboard-right">
          <h3 style={{ marginTop: 0, color: 'var(--color-gold-light)', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.5rem' }}>ผู้เข้าร่วมสอบ ({players.length})</h3>
          {(nearBingoCount > 0 || readyBingoCount > 0) && (
            <div className="teacher-tension-strip">
              {readyBingoCount > 0 && (
                <div className="tension-banner ready" style={{ margin: 0, fontSize: '0.82rem' }}>
                  ⚡ ครบแถวแล้วแต่ยังไม่กด BINGO: <strong>{readyBingoCount}</strong> คน
                </div>
              )}
              {nearBingoCount > 0 && (
                <div className="tension-banner" style={{ margin: 0, fontSize: '0.82rem' }}>
                  🔥 กำลังลุ้นตัวโก่ง (ขาดอีก 1 ช่อง): <strong>{nearBingoCount}</strong> คน
                </div>
              )}
            </div>
          )}
          <div className="player-list">
            {rankedPlayers.length === 0 ? <p className="description text-muted">รอผู้เล่นเข้าร่วม...</p> : null}
            {rankedPlayers.map((p) => (
              <div key={p.name} className={`player-item ${p.isBingo ? 'winner' : ''}`}>
                <span className="player-name">
                  {p.name}
                  {p.score > 0 && !p.isBingo && <span style={{ fontSize: '0.8em', color: 'var(--color-gold)', marginLeft: '8px' }}>({p.score}/24)</span>}
                </span>
                {p.isBingo && <span className="bingo-tag">BINGO! ลำดับ {p.rank} 🎉</span>}
              </div>
            ))}
          </div>
          
          <button 
            className="btn-back mt-4" 
            style={{ display: 'block', textAlign: 'center', width: '100%', color: '#ef9a9a', marginTop: '3rem' }} 
            onClick={onEndRoom}
          >
            ปิดห้องเรียน (จบเกม)
          </button>
        </div>
      </div>
    </div>
  );
}
