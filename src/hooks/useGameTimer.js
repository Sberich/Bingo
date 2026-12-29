import { useState, useEffect } from 'react';

export function useGameTimer(timerData) {
  const [remainingTime, setRemainingTime] = useState(0);

  useEffect(() => {
    if (!timerData) {
      setRemainingTime(0);
      return;
    }

    const receivedAt = Date.now();
    const duration = Number(timerData.duration) > 0 ? Number(timerData.duration) : 30;
    const baseRemainingMs = timerData.isPaused
      ? Math.max(0, Number(timerData.remainingTime) || 0)
      : Math.max(0, (Number(timerData.expiresAt) || 0) - (Number(timerData.serverTime) || receivedAt));

    const computeSeconds = () => {
      if (timerData.isPaused) {
        return Math.min(duration, Math.max(0, Math.ceil(baseRemainingMs / 1000)));
      }
      const elapsed = Date.now() - receivedAt;
      return Math.min(duration, Math.max(0, Math.ceil((baseRemainingMs - elapsed) / 1000)));
    };

    // Immediate calculation to avoid a 500ms stale-0 flash
    setRemainingTime(computeSeconds());

    if (timerData.isPaused) {
      return;
    }

    const tick = setInterval(() => {
      setRemainingTime(computeSeconds());
    }, 250);

    return () => {
      clearInterval(tick);
    };
  }, [timerData]);

  return remainingTime;
}
