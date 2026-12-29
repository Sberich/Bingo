import React, { useEffect, useMemo, useState, useRef } from 'react';
import confetti from 'canvas-confetti';
import { analyzeMarkedBoard } from '../utils/bingoLogic';
import { soundFX } from '../utils/soundEffects';
import { getEraInfo } from '../utils/eraFacts';

export function StudentGame({ 
  playerName, roomCode, latestClueText, latestEra = '', revealedFlashcard = null,
  timerData, remainingTime, card, marked, toggleMark, loading, onBingo, players = [],
  soundEnabled = true, onToggleSound
}) {
  const [announcement, setAnnouncement] = useState(null);
  const announcedRef = useRef(new Set());
  const popupTimerRef = useRef(null);
  const confettiIntervalRef = useRef(null);
  const prevClueRef = useRef(latestClueText);
  const prevRemainingRef = useRef(remainingTime);
  const prevNearCountRef = useRef(0);

  const isMeBingo = players.some(p => p.name === playerName && Boolean(p.isBingo));
  const { hasCompleteLine, nearWinCells } = useMemo(() => analyzeMarkedBoard(marked), [marked]);

  useEffect(() => {
    return () => {
      if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
      if (confettiIntervalRef.current) clearInterval(confettiIntervalRef.current);
    };
  }, []);

  // Sound when a new clue arrives
  useEffect(() => {
    if (latestClueText && latestClueText !== prevClueRef.current) {
      if (prevClueRef.current !== null && prevClueRef.current !== undefined) {
        soundFX.playDrawClue();
      }
    }
    prevClueRef.current = latestClueText;
  }, [latestClueText]);

  // Sound when player enters Near-Win state ("อีกช่องเดียว!")
  useEffect(() => {
    const count = nearWinCells.size;
    if (!isMeBingo && !hasCompleteLine && prevNearCountRef.current === 0 && count > 0) {
      soundFX.playNearWin();
    }
    prevNearCountRef.current = count;
  }, [nearWinCells, isMeBingo, hasCompleteLine]);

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

  useEffect(() => {
    if (!players || players.length === 0) return;

    // หาคนอื่นที่ BINGO และยังไม่ได้ถูกประกาศ (ผูกกับชื่อผู้เล่นแทน timestamp เพื่อกันตกหล่นเมื่อบิงโกพร้อมกัน)
    const newOtherWinners = players.filter(
      p => Boolean(p.isBingo) && p.name !== playerName && !announcedRef.current.has(p.name)
    );
    
    if (newOtherWinners.length > 0) {
      // เรียงตามเวลาที่ Bingo (จากน้อยไปมาก)
      const sorted = [...newOtherWinners].sort((a, b) => {
        if (typeof a.isBingo === 'number' && typeof b.isBingo === 'number') return a.isBingo - b.isBingo;
        return 0;
      });
      
      // บันทึกว่าประกาศผู้เล่นทุกคนในรอบนี้ไปแล้ว
      sorted.forEach(p => announcedRef.current.add(p.name));

      const names = sorted.map(p => p.name);
      soundFX.playBingoFanfare();
      setAnnouncement(
        names.length === 1
          ? `${names[0]} BINGO แล้ว! 🎉`
          : `${names.join(', ')} BINGO แล้ว! 🎉`
      );
      
      // จุดพลุฉลองให้เพื่อน (เคลียร์รอบเดิมก่อนกันซ้อน)
      if (confettiIntervalRef.current) {
        clearInterval(confettiIntervalRef.current);
      }
      const duration = 4 * 1000;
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

      // ปิด Popup หลังผ่านไป 4.5 วินาที
      if (popupTimerRef.current) {
        clearTimeout(popupTimerRef.current);
      }
      popupTimerRef.current = setTimeout(() => {
        setAnnouncement(null);
        popupTimerRef.current = null;
      }, 4500);
    }
  }, [players, playerName]);

  const timerPct = timerData && timerData.duration > 0
    ? Math.min(100, Math.max(0, (remainingTime / timerData.duration) * 100))
    : 0;
  const isTimeUp = Boolean(timerData && !timerData.isPaused && remainingTime === 0);
  const flashcardInfo = revealedFlashcard && isTimeUp ? getEraInfo(revealedFlashcard.era) : null;

  return (
    <>
      <div className="glass-panel wide-panel" style={{ position: 'relative' }}>
        {announcement && (
          <div style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            background: 'rgba(20, 20, 20, 0.95)',
            border: '2px solid var(--color-gold)',
            boxShadow: '0 0 30px rgba(212, 175, 55, 0.5)',
            padding: '2rem',
            borderRadius: '15px',
            zIndex: 9999,
            textAlign: 'center',
            width: '85%',
            maxWidth: '400px',
            animation: 'pulseGlow 1.5s infinite'
          }}>
            <h2 style={{ color: 'var(--color-gold)', margin: 0, fontSize: '1.5rem', lineHeight: '1.4' }}>
              {announcement}
            </h2>
          </div>
        )}

        <div className="top-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', minWidth: 0, flex: 1, marginRight: '10px' }}>
            <span style={{ flexShrink: 0, marginRight: '5px' }}>👤</span>
            <span 
              className="player-name-display"
              style={{ 
                display: 'block', 
                whiteSpace: 'nowrap', 
                overflow: 'hidden', 
                textOverflow: 'ellipsis',
                minWidth: 0,
                width: '100%'
              }}
            >
              {playerName}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
            {onToggleSound && (
              <button
                type="button"
                className="btn-sound-mini"
                onClick={onToggleSound}
                aria-label={soundEnabled ? 'ปิดเสียง' : 'เปิดเสียง'}
                title={soundEnabled ? 'ปิดเสียงเอฟเฟกต์' : 'เปิดเสียงเอฟเฟกต์'}
              >
                {soundEnabled ? '🔊' : '🔇'}
              </button>
            )}
            <span className="room-badge" style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
              รหัสห้อง: {roomCode}
            </span>
          </div>
        </div>
        
        <div className="clue-display student-clue">
          <div className="clue-header-row">
            <h5 style={{ margin: '0', fontWeight: '400', color: 'var(--color-gold-light)' }}>คำใบ้ล่าสุดจากห้องเรียน:</h5>
            {latestEra && <span className="era-badge">🏛️ ยุคสมัย: {latestEra}</span>}
          </div>
          <div className="clue-box animated-reveal">
            {latestClueText ? latestClueText : 'รอคุณครูสุ่มคำใบ้...'}
          </div>
          {timerData && (
            <div className="timer-container mt-4">
              <div className="timer-bar" style={{ width: `${timerPct}%`, backgroundColor: remainingTime <= 5 ? '#ff4d4f' : 'var(--color-gold)' }}></div>
              <div className="timer-text" style={{ color: remainingTime <= 5 ? '#ff4d4f' : 'var(--color-gold-light)' }}>
                {timerData.isPaused ? 'หยุดเวลาชั่วคราว' : remainingTime > 0 ? `เหลือเวลา ${remainingTime} วินาที` : 'หมดเวลา! ล็อกการตอบ'}
              </div>
            </div>
          )}
          {revealedFlashcard && isTimeUp && (
            <div className="flashcard-box animated-reveal">
              <div className="flashcard-header">
                <span>📖 เฉลย &amp; เกร็ดประวัติศาสตร์</span>
                {flashcardInfo?.period && <span className="flashcard-period">{flashcardInfo.period}</span>}
              </div>
              <div className="flashcard-answer">เฉลย: {revealedFlashcard.answer}</div>
              <div className="flashcard-fact">
                {revealedFlashcard.fact || flashcardInfo?.summary}
              </div>
            </div>
          )}
        </div>

        {!isMeBingo && (hasCompleteLine || nearWinCells.size > 0) && (
          <div className={`tension-banner ${hasCompleteLine ? 'ready' : ''}`}>
            {hasCompleteLine
              ? '✨ ครบแถวแล้ว! กดปุ่ม BINGO! ด้านล่างได้เลย'
              : `🔥 ลุ้นตัวโก่ง! อีกช่องเดียวจะ BINGO (${nearWinCells.size} ช่อง)`}
          </div>
        )}

        <div className="bingo-board">
          {card.map((item, index) => {
            const isNearWin = !isMeBingo && !hasCompleteLine && nearWinCells.has(index);
            return (
              <div 
                key={index} 
                className={`bingo-cell ${marked[index] ? 'marked' : ''} ${item === 'FREE SPACE' ? 'free-space' : ''} ${isNearWin ? 'near-win' : ''}`}
                onClick={() => toggleMark(index)}
              >
                {item}
              </div>
            );
          })}
        </div>

        <button className="btn-luxury bingo-btn" onClick={onBingo} disabled={loading || isMeBingo}>
          <span className="btn-text-main">
            {loading && <span className="spinner"></span>}
            {isMeBingo ? '👑 คุณ BINGO แล้ว!' : loading ? 'กำลังตรวจสอบ...' : 'BINGO!'}
          </span>
        </button>

        {/* Player List Section */}
        {players && players.length > 0 && (
          <div className="player-list-container" style={{
            marginTop: '20px',
            padding: '10px',
            background: 'rgba(0, 0, 0, 0.2)',
            borderRadius: '10px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            maxHeight: '100px',
            overflowY: 'auto'
          }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-gold-light)', marginBottom: '8px', textAlign: 'center' }}>
              👥 ผู้ร่วมชะตากรรมในห้อง ({players.length} คน)
            </div>
            <div style={{ 
              display: 'flex', 
              flexWrap: 'wrap', 
              gap: '6px', 
              justifyContent: 'center',
              fontSize: '0.75rem',
              color: '#eee'
            }}>
              {players.map((p) => (
                <span key={p.name} style={{
                  background: p.name === playerName ? 'rgba(212, 175, 55, 0.3)' : 'rgba(255,255,255,0.1)',
                  padding: '3px 8px',
                  borderRadius: '12px',
                  border: p.name === playerName ? '1px solid var(--color-gold)' : '1px solid transparent',
                  whiteSpace: 'nowrap'
                }}>
                  {p.name} {p.isBingo ? '👑' : ''}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
