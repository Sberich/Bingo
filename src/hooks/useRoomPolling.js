import { useEffect } from 'react';

export function useRoomPolling({
  roomCode,
  inGame,
  scriptUrl,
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
}) {
  useEffect(() => {
    let interval = null;
    let isCancelled = false;
    let isFetching = false;

    const fetchRoomStatus = async () => {
      if (!roomCode || !inGame || isFetching || isCancelled) return;
      isFetching = true;
      try {
        const res = await fetch(`${scriptUrl}?action=getRoomStatus&roomCode=${encodeURIComponent(roomCode)}&_t=${Date.now()}`);
        if (!res.ok) {
          console.error('Network response was not ok');
          return;
        }
        const data = await res.json();
        if (isCancelled) return;
        
        if (data.status === 'success') {
          if (data.roomStatus === 'ended') {
             showToast('ครูปิดห้องเรียนแล้ว', 'info');
             resetGame();
             return;
          }
          setPlayers(data.players || []);
          if (data.clues) {
              setCurrentClues(data.clues);
              if(data.clues.length > 0) {
                  setLatestClueText(data.clues[data.clues.length - 1]);
              }
          }
          if (data.timerData) {
              setTimerData({
                ...data.timerData,
                serverTime: data.serverTime || data.timerData.serverTime || Date.now()
              });
          }
          setNearBingoCount?.(data.nearBingoCount || 0);
          setReadyBingoCount?.(data.readyBingoCount || 0);
          setLatestEra?.(data.latestEra || '');
          setRevealedFlashcard?.(data.revealedFlashcard || null);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error('Polling error:', err);
        }
      } finally {
        isFetching = false;
      }
    };

    if (inGame && roomCode) {
      fetchRoomStatus(); // Initial fetch
      interval = setInterval(fetchRoomStatus, 5000);
    }
    
    return () => {
      isCancelled = true;
      if (interval) clearInterval(interval);
    };
  }, [
    inGame,
    roomCode,
    scriptUrl,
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
  ]);
}
