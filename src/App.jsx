import React, { useState, useEffect, useCallback, useRef } from 'react';
import confetti from 'canvas-confetti';
import './App.css';

// Hooks
import { useToast } from './hooks/useToast';
import { useGameTimer } from './hooks/useGameTimer';
import { useRoomPolling } from './hooks/useRoomPolling';

// Utils
import { soundFX } from './utils/soundEffects';

// Components
import { Toast } from './components/Toast';
import { ConfirmModal } from './components/ConfirmModal';
import { RoleSelect } from './components/RoleSelect';
import { StudentJoin } from './components/StudentJoin';
import { StudentGame } from './components/StudentGame';
import { TeacherLogin } from './components/TeacherLogin';
import { TeacherSetup } from './components/TeacherSetup';
import { TeacherDashboard } from './components/TeacherDashboard';

const SCRIPT_URL = import.meta.env.VITE_SCRIPT_URL;

function safeParseJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(fallback) && !Array.isArray(parsed) ? fallback : parsed;
  } catch {
    return fallback;
  }
}

function App() {
  const { toast, showToast } = useToast();
  const confettiIntervalRef = useRef(null);
  
  // App State
  const [role, setRole] = useState(() => localStorage.getItem('role') || null); 
  const [roomCode, setRoomCode] = useState(() => localStorage.getItem('roomCode') || '');
  const [playerName, setPlayerName] = useState(() => localStorage.getItem('playerName') || '');
  const [teacherPhone, setTeacherPhone] = useState('');
  const [teacherName, setTeacherName] = useState(() => localStorage.getItem('teacherName') || '');
  const [teacherToken, setTeacherToken] = useState(() => localStorage.getItem('teacherToken') || '');
  const [startId, setStartId] = useState('1');
  const [endId, setEndId] = useState('50');
  
  const [loading, setLoading] = useState(false);
  const [inGame, setInGame] = useState(() => localStorage.getItem('inGame') === 'true');
  const [card, setCard] = useState(() => safeParseJSON('card', []));
  const [marked, setMarked] = useState(() => safeParseJSON('marked', []));
  
  const [currentClues, setCurrentClues] = useState([]);
  const [latestClueText, setLatestClueText] = useState(null);
  const [latestAnswer, setLatestAnswer] = useState(null);
  const [latestEra, setLatestEra] = useState('');
  const [latestFact, setLatestFact] = useState('');
  const [revealedFlashcard, setRevealedFlashcard] = useState(null);
  const [nearBingoCount, setNearBingoCount] = useState(0);
  const [readyBingoCount, setReadyBingoCount] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(() => soundFX.isEnabled());
  const [players, setPlayers] = useState([]);
  const [timerData, setTimerData] = useState(null);
  const [timeLimit, setTimeLimit] = useState('30');
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // Auto-fill student room code from QR code URL (?room=XXXXXX)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const roomParam = params.get('room');
      if (roomParam && !inGame) {
        const cleanCode = roomParam.trim().toUpperCase();
        setRole('student');
        setRoomCode(cleanCode);
        window.history.replaceState({}, '', window.location.pathname);
        showToast('กรอกรหัสห้องให้อัตโนมัติแล้ว กรุณาระบุชื่อของคุณ', 'info');
      }
    } catch {
      // Ignore URL parsing errors
    }
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled(prev => {
      const next = !prev;
      soundFX.setEnabled(next);
      if (next) {
        soundFX.unlock();
        soundFX.playMarkCell(true);
      }
      return next;
    });
  }, []);

  // Sync to localStorage
  useEffect(() => {
    if (role) localStorage.setItem('role', role);
    else localStorage.removeItem('role');
    
    if (roomCode) localStorage.setItem('roomCode', roomCode);
    else localStorage.removeItem('roomCode');
    
    if (playerName) localStorage.setItem('playerName', playerName);
    else localStorage.removeItem('playerName');
    
    if (teacherName) localStorage.setItem('teacherName', teacherName);
    else localStorage.removeItem('teacherName');

    if (teacherToken) localStorage.setItem('teacherToken', teacherToken);
    else localStorage.removeItem('teacherToken');
    
    localStorage.setItem('inGame', inGame.toString());
    localStorage.setItem('card', JSON.stringify(card));
    localStorage.setItem('marked', JSON.stringify(marked));
  }, [role, roomCode, playerName, teacherName, teacherToken, inGame, card, marked]);

  useEffect(() => {
    return () => {
      if (confettiIntervalRef.current) {
        clearInterval(confettiIntervalRef.current);
        confettiIntervalRef.current = null;
      }
    };
  }, []);

  const remainingTime = useGameTimer(timerData);

  const resetGame = useCallback(() => {
    if (confettiIntervalRef.current) {
      clearInterval(confettiIntervalRef.current);
      confettiIntervalRef.current = null;
    }
    setRole(null);
    setRoomCode('');
    setPlayerName('');
    setTeacherPhone('');
    setTeacherName('');
    setTeacherToken('');
    setInGame(false);
    setCard([]);
    setMarked([]);
    setCurrentClues([]);
    setLatestClueText(null);
    setLatestAnswer(null);
    setLatestEra('');
    setLatestFact('');
    setRevealedFlashcard(null);
    setNearBingoCount(0);
    setReadyBingoCount(0);
    setTimerData(null);
    setShowConfirmModal(false);
    
    // Clear only app specific keys so we don't wipe out other apps on the same domain
    ['role', 'roomCode', 'playerName', 'teacherName', 'teacherToken', 'inGame', 'card', 'marked'].forEach(key => localStorage.removeItem(key));
  }, []);

  const handleUnauthorized = useCallback((data) => {
    if (data && data.code === 'UNAUTHORIZED') {
      setTeacherName('');
      setTeacherToken('');
      setInGame(false);
      localStorage.removeItem('teacherName');
      localStorage.removeItem('teacherToken');
      showToast(data.message || 'กรุณาเข้าสู่ระบบครูใหม่', 'error');
      return true;
    }
    return false;
  }, [showToast]);

  useRoomPolling({
    roomCode,
    inGame,
    scriptUrl: SCRIPT_URL,
    setPlayers,
    setCurrentClues,
    setLatestClueText,
    setTimerData,
    setNearBingoCount,
    setReadyBingoCount,
    setLatestEra,
    setRevealedFlashcard,
    resetGame,
    showToast
  });

  const handleJoinRoom = async () => {
    const code = roomCode.trim().toUpperCase();
    const name = playerName.trim();
    if (!code || !name) return showToast('กรอกข้อมูลไม่ครบถ้วน', 'error');
    
    setRoomCode(code);
    setPlayerName(name);
    setLoading(true);
    try {
      const res = await fetch(`${SCRIPT_URL}?action=joinRoom&roomCode=${encodeURIComponent(code)}&playerName=${encodeURIComponent(name)}&_t=${Date.now()}`);
      if (!res.ok) throw new Error('Network response was not ok');
      const data = await res.json();
      if (data.status === 'success') {
        setCard(data.card);
        setInGame(true);
        const newMarked = Array(25).fill(false);
        const freeIndex = data.card.indexOf('FREE SPACE');
        if(freeIndex !== -1) newMarked[freeIndex] = true;
        setMarked(newMarked);
        showToast('เข้าสู่ห้องสอบสำเร็จ', 'success');
      } else {
        showToast(data.message || 'ไม่สามารถเข้าร่วมห้องได้', 'error');
      }
    } catch (err) {
      showToast('เชื่อมต่อล้มเหลว ตรวจสอบอินเทอร์เน็ต', 'error');
    }
    setLoading(false);
  };

  const toggleMark = (index) => {
    if (card[index] === 'FREE SPACE') return;
    if (timerData && !timerData.isPaused && remainingTime <= 0) {
      return showToast('หมดเวลาตอบข้อนี้แล้ว!', 'error');
    }
    
    const newMarked = [...marked];
    
    if (!newMarked[index]) {
      const currentMarkedCount = newMarked.filter(Boolean).length;
      const maxAllowed = currentClues.length + 1; // +1 for Free Space
      if (currentMarkedCount >= maxAllowed) {
        return showToast('คุณเลือกคำตอบไปแล้ว', 'error');
      }
    }
    
    const wasMarked = Boolean(newMarked[index]);
    newMarked[index] = !wasMarked;
    setMarked(newMarked);
    soundFX.unlock();
    soundFX.playMarkCell(!wasMarked);
  };

  const confirmBingo = async () => {
    setShowConfirmModal(false);
    setLoading(true);
    try {
      const markedStr = encodeURIComponent(JSON.stringify(marked));
      const res = await fetch(`${SCRIPT_URL}?action=bingo&roomCode=${encodeURIComponent(roomCode)}&playerName=${encodeURIComponent(playerName)}&marked=${markedStr}&_t=${Date.now()}`);
      if (!res.ok) throw new Error('Network response was not ok');
      const data = await res.json();
      if (data.status === 'success') {
        if (data.alreadyBingo) {
          showToast(data.message || 'คุณได้รับสถานะ BINGO ไปแล้ว!', 'info');
        } else {
          soundFX.unlock();
          soundFX.playBingoFanfare();
          showToast('🎉 บันทึกสถานะ BINGO สำเร็จ! 🎉', 'success');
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
      } else if (data.status === 'cheat') {
        soundFX.unlock();
        soundFX.playCheatBuzzer();
        showToast(data.message, 'error');
        setTimeout(() => resetGame(), 3000); // Kick out
      } else {
        showToast(data.message || 'ไม่สามารถบันทึกสถานะได้', 'error');
      }
    } catch (err) {
      showToast('การเชื่อมต่อล้มเหลว', 'error');
    }
    setLoading(false);
  };

  const handleTeacherLogin = async () => {
    const phone = teacherPhone.trim();
    if (!phone) return showToast('กรุณากรอกเบอร์โทรศัพท์', 'error');
    setLoading(true);
    try {
      const res = await fetch(`${SCRIPT_URL}?action=teacherLogin&phone=${encodeURIComponent(phone)}&_t=${Date.now()}`);
      if (!res.ok) throw new Error('Network response was not ok');
      const data = await res.json();
      if (data.status === 'success') {
        setTeacherName(data.name);
        setTeacherToken(data.token || '');
        showToast(`ยินดีต้อนรับ ครู${data.name}`, 'success');
      } else {
        showToast(data.message || 'ขออภัย ไม่พบข้อมูลการลงทะเบียน', 'error');
      }
    } catch (err) {
      showToast('เชื่อมต่อล้มเหลว ตรวจสอบอินเทอร์เน็ต', 'error');
    }
    setLoading(false);
  };

  const handleCreateRoom = async () => {
    const sId = Number.isNaN(parseInt(startId, 10)) ? 1 : parseInt(startId, 10);
    const eId = Number.isNaN(parseInt(endId, 10)) ? 50 : parseInt(endId, 10);
    
    if (sId < 1) {
      return showToast('ข้อเริ่มต้นต้องตั้งแต่ 1 ขึ้นไป', 'error');
    }
    if (eId - sId < 49) {
      return showToast('ระยะคำถามต้องห่างกัน 50 ข้อขึ้นไป', 'error');
    }
    
    setLoading(true);
    try {
      const res = await fetch(`${SCRIPT_URL}?action=createRoom&startId=${sId}&endId=${eId}&token=${encodeURIComponent(teacherToken)}&_t=${Date.now()}`);
      if (!res.ok) throw new Error('Network response was not ok');
      const data = await res.json();
      if (handleUnauthorized(data)) {
        setLoading(false);
        return;
      }
      if (data.status === 'success') {
        setRoomCode(data.roomCode);
        setInGame(true);
        showToast('เปิดห้องเรียนสำเร็จ', 'success');
      } else {
        showToast(data.message || 'ไม่สามารถสร้างห้องได้', 'error');
      }
    } catch (err) {
      showToast('เชื่อมต่อล้มเหลว', 'error');
    }
    setLoading(false);
  };

  const drawNextClue = async () => {
    const safeDuration = Math.max(5, parseInt(timeLimit, 10) || 30);
    setLoading(true);
    try {
      const res = await fetch(`${SCRIPT_URL}?action=drawClue&roomCode=${encodeURIComponent(roomCode)}&duration=${safeDuration}&token=${encodeURIComponent(teacherToken)}&_t=${Date.now()}`);
      if (!res.ok) throw new Error('Network response was not ok');
      const data = await res.json();
      if (handleUnauthorized(data)) {
        setLoading(false);
        return;
      }
      if (data.status === 'success') {
        soundFX.unlock();
        soundFX.playDrawClue();
        setLatestClueText(data.clue);
        setLatestAnswer(data.answer);
        setLatestEra(data.era || '');
        setLatestFact(data.fact || '');
        setRevealedFlashcard(null);
        setCurrentClues(data.allClues);
        setTimerData({
          ...data.timerData,
          serverTime: data.serverTime || (data.timerData && data.timerData.serverTime) || Date.now()
        });
        showToast('สุ่มคำใบ้ใหม่สำเร็จ', 'success');
      } else {
        showToast(data.message || 'ไม่มีคำใบ้เหลือแล้ว', 'error');
      }
    } catch (err) {
      showToast('ดึงคำใบ้ล้มเหลว', 'error');
    }
    setLoading(false);
  };

  const handleEndRoom = async () => {
    if (!roomCode) {
      resetGame();
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${SCRIPT_URL}?action=endRoom&roomCode=${encodeURIComponent(roomCode)}&token=${encodeURIComponent(teacherToken)}&_t=${Date.now()}`);
      if (res.ok) {
        const data = await res.json();
        if (handleUnauthorized(data)) {
          setLoading(false);
          return;
        }
      }
      showToast('ปิดห้องเรียนสำเร็จ', 'success');
      resetGame();
    } catch (err) {
      console.error(err);
      resetGame();
    }
    setLoading(false);
  };

  const togglePause = async () => {
    if (!timerData) return;
    setLoading(true);
    const act = timerData.isPaused ? 'resumeTimer' : 'pauseTimer';
    try {
      const res = await fetch(`${SCRIPT_URL}?action=${act}&roomCode=${encodeURIComponent(roomCode)}&token=${encodeURIComponent(teacherToken)}&_t=${Date.now()}`);
      if (!res.ok) throw new Error('Network response was not ok');
      const data = await res.json();
      if (handleUnauthorized(data)) {
        setLoading(false);
        return;
      }
      if (data.status === 'success') {
        setTimerData({
          ...data.timerData,
          serverTime: data.serverTime || (data.timerData && data.timerData.serverTime) || Date.now()
        });
      }
    } catch (err) { 
      console.error(err);
    }
    setLoading(false);
  };

  return (
    <div className={`app-container ${inGame ? 'full-width' : ''}`}>
      <div className="golden-dust"></div>
      <div className="meteor meteor-1"></div>
      <div className="meteor meteor-2"></div>
      <div className="meteor meteor-3"></div>
      <div className="meteor meteor-4"></div>
      <Toast toast={toast} />
      <ConfirmModal 
        show={showConfirmModal} 
        onConfirm={confirmBingo} 
        onCancel={() => setShowConfirmModal(false)} 
      />

      {!role && <RoleSelect setRole={setRole} />}

      {role === 'student' && !inGame && (
        <StudentJoin 
          roomCode={roomCode} setRoomCode={setRoomCode}
          playerName={playerName} setPlayerName={setPlayerName}
          onJoin={handleJoinRoom} onBack={resetGame} loading={loading}
        />
      )}

      {role === 'student' && inGame && (
        <StudentGame 
          playerName={playerName} roomCode={roomCode}
          latestClueText={latestClueText} latestEra={latestEra}
          revealedFlashcard={revealedFlashcard}
          timerData={timerData} remainingTime={remainingTime}
          card={card} marked={marked} toggleMark={toggleMark}
          onBingo={() => setShowConfirmModal(true)} loading={loading}
          players={players}
          soundEnabled={soundEnabled} onToggleSound={toggleSound}
        />
      )}

      {role === 'teacher' && (!teacherName || !teacherToken) && (
        <TeacherLogin 
          teacherPhone={teacherPhone} setTeacherPhone={setTeacherPhone}
          onLogin={handleTeacherLogin} onBack={resetGame} loading={loading}
        />
      )}

      {role === 'teacher' && teacherName && teacherToken && !inGame && (
        <TeacherSetup 
          teacherName={teacherName} 
          startId={startId} setStartId={setStartId} 
          endId={endId} setEndId={setEndId}
          onCreateRoom={handleCreateRoom} onBack={resetGame} loading={loading}
        />
      )}

      {role === 'teacher' && teacherName && teacherToken && inGame && (
        <TeacherDashboard 
          roomCode={roomCode} teacherName={teacherName}
          timeLimit={timeLimit} setTimeLimit={setTimeLimit}
          latestClueText={latestClueText} latestAnswer={latestAnswer}
          latestEra={latestEra} latestFact={latestFact}
          currentClues={currentClues}
          timerData={timerData} remainingTime={remainingTime}
          players={players} nearBingoCount={nearBingoCount} readyBingoCount={readyBingoCount}
          loading={loading}
          soundEnabled={soundEnabled} onToggleSound={toggleSound}
          showToast={showToast}
          onDrawClue={drawNextClue} onTogglePause={togglePause} onEndRoom={handleEndRoom}
        />
      )}
    </div>
  );
}

export default App;
