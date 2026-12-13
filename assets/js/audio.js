const STORAGE_KEY = 'portfolio-audio-v2';
const TARGET_VOLUME = 0.36;
const FADE_IN_MS = 1100;
const FADE_OUT_MS = 300;

export function initAudio() {
  const btn = document.getElementById('audio-toggle');
  const label = document.getElementById('audio-label');
  const audio = document.getElementById('bg-audio');
  if (!btn || !label || !audio) return;

  let fadeRaf = 0;
  let starting = false;
  let pausedByHidden = false;
  // Explicit 3-state UI: 'idle' ("Sound"), 'playing' ("Playing"), 'muted' ("Muted").
  // Only #audio-toggle controls playback; scrolling or other interactions never trigger audio.
  let state = 'idle';

  const readSaved = () => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  };

  const writeSaved = (value) => {
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {}
  };

  const cancelFade = () => {
    if (fadeRaf) {
      cancelAnimationFrame(fadeRaf);
      fadeRaf = 0;
    }
  };

  const fadeTo = (target, durationMs, onDone) => {
    cancelFade();
    const startVol = audio.volume;
    const startTime = performance.now();
    if (durationMs <= 0 || Math.abs(target - startVol) < 0.005) {
      audio.volume = target;
      if (onDone) onDone();
      return;
    }
    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 2);
      audio.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * eased));
      if (t < 1) {
        fadeRaf = requestAnimationFrame(tick);
      } else {
        fadeRaf = 0;
        if (onDone) onDone();
      }
    };
    fadeRaf = requestAnimationFrame(tick);
  };

  const syncUI = () => {
    const isPlaying = state === 'playing';
    const isMuted = state === 'muted';
    btn.classList.toggle('is-playing', isPlaying);
    btn.classList.toggle('is-enabled', !isMuted);
    btn.setAttribute('aria-pressed', String(isPlaying));
    btn.setAttribute('aria-label', isPlaying ? 'Mute ambient audio' : 'Play ambient audio');
    label.textContent = isPlaying ? 'Playing' : isMuted ? 'Muted' : 'Sound';
  };

  const startPlayback = async () => {
    if (starting) return false;
    starting = true;
    cancelFade();
    audio.muted = false;
    audio.volume = 0;
    try {
      await audio.play();
      state = 'playing';
      syncUI();
      fadeTo(TARGET_VOLUME, FADE_IN_MS);
      return true;
    } catch {
      state = 'idle';
      syncUI();
      return false;
    } finally {
      starting = false;
    }
  };

  const stopPlayback = () => {
    state = 'muted';
    syncUI();
    if (audio.paused) {
      cancelFade();
      return;
    }
    fadeTo(0, FADE_OUT_MS, () => {
      if (state !== 'playing') audio.pause();
    });
  };

  btn.addEventListener('click', () => {
    pausedByHidden = false;
    if (state === 'playing') {
      writeSaved('off');
      stopPlayback();
    } else {
      writeSaved('on');
      startPlayback();
    }
  });

  audio.addEventListener('pause', () => {
    if (state === 'playing' && !pausedByHidden && audio.volume > 0.01) {
      state = 'idle';
      syncUI();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (state === 'playing') {
        pausedByHidden = true;
        cancelFade();
        audio.pause();
      }
    } else if (pausedByHidden) {
      pausedByHidden = false;
      startPlayback();
    }
  });

  const saved = readSaved();
  if (saved === 'off') {
    state = 'muted';
    audio.pause();
    syncUI();
  } else if (saved === 'on') {
    state = 'idle';
    syncUI();
    startPlayback();
  } else {
    state = 'idle';
    audio.pause();
    syncUI();
  }
}
