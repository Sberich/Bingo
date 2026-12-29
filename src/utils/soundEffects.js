const STORAGE_KEY = 'bingo_sound';

let audioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, startOffset = 0, duration = 0.14, type = 'sine', peakGain = 0.12) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // Ignore audio errors on restricted devices
  }
}

export const soundFX = {
  isEnabled() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  },

  setEnabled(enabled) {
    try {
      localStorage.setItem(STORAGE_KEY, enabled ? 'true' : 'false');
    } catch {
      // Ignore storage errors
    }
  },

  unlock() {
    try {
      getAudioContext();
    } catch {
      // Ignore
    }
  },

  playDrawClue() {
    if (!this.isEnabled()) return;
    playTone(392, 0, 0.12, 'triangle', 0.12);
    playTone(523.25, 0.09, 0.16, 'triangle', 0.13);
    playTone(659.25, 0.18, 0.28, 'sine', 0.14);
  },

  playMarkCell(isMarking = true) {
    if (!this.isEnabled()) return;
    if (isMarking) {
      playTone(680, 0, 0.09, 'sine', 0.1);
      playTone(920, 0.04, 0.1, 'sine', 0.08);
    } else {
      playTone(420, 0, 0.08, 'sine', 0.08);
    }
  },

  playTick(isUrgent = false) {
    if (!this.isEnabled()) return;
    playTone(isUrgent ? 980 : 740, 0, 0.06, 'triangle', isUrgent ? 0.14 : 0.09);
  },

  playTimeUp() {
    if (!this.isEnabled()) return;
    playTone(440, 0, 0.2, 'sawtooth', 0.1);
    playTone(330, 0.16, 0.35, 'sawtooth', 0.1);
  },

  playNearWin() {
    if (!this.isEnabled()) return;
    playTone(587.33, 0, 0.12, 'triangle', 0.11);
    playTone(783.99, 0.08, 0.14, 'triangle', 0.12);
    playTone(1046.5, 0.16, 0.28, 'sine', 0.14);
  },

  playBingoFanfare() {
    if (!this.isEnabled()) return;
    playTone(523.25, 0, 0.14, 'triangle', 0.14);
    playTone(659.25, 0.1, 0.14, 'triangle', 0.14);
    playTone(783.99, 0.2, 0.16, 'triangle', 0.15);
    playTone(1046.5, 0.32, 0.45, 'triangle', 0.18);
    playTone(659.25, 0.32, 0.45, 'sine', 0.08);
  },

  playCheatBuzzer() {
    if (!this.isEnabled()) return;
    playTone(210, 0, 0.22, 'sawtooth', 0.14);
    playTone(165, 0.2, 0.35, 'sawtooth', 0.15);
  }
};
