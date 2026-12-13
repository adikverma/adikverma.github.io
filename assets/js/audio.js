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
  let playing = false;
  let starting = false;
  let wantsPlay = true;
  let pausedByHidden = false;
  let unlockArmed = false;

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
    btn.classList.toggle('is-playing', playing);
    btn.classList.toggle('is-enabled', wantsPlay);
    btn.setAttribute('aria-pressed', String(wantsPlay));
    btn.setAttribute('aria-label', playing ? 'Pause ambient audio' : 'Play ambient audio');
    label.textContent = playing ? 'Playing' : wantsPlay ? 'Sound' : 'Muted';
  };

  const disarmUnlock = () => {
    if (!unlockArmed) return;
    unlockArmed = false;
    window.removeEventListener('pointerdown', handleFirstGesture, true);
    window.removeEventListener('touchstart', handleFirstGesture, true);
    window.removeEventListener('touchend', handleFirstGesture, true);
    window.removeEventListener('click', handleFirstGesture, true);
    window.removeEventListener('keydown', handleFirstGesture, true);
  };

  const startPlayback = async () => {
    if (starting) return false;
    starting = true;
    cancelFade();
    audio.muted = false;
    audio.volume = 0;
    try {
      await audio.play();
      playing = true;
      disarmUnlock();
      syncUI();
      fadeTo(TARGET_VOLUME, FADE_IN_MS);
      return true;
    } catch {
      playing = false;
      syncUI();
      return false;
    } finally {
      starting = false;
    }
  };

  const stopPlayback = () => {
    playing = false;
    syncUI();
    if (audio.paused) {
      cancelFade();
      return;
    }
    fadeTo(0, FADE_OUT_MS, () => {
      if (!playing) audio.pause();
    });
  };

  function handleFirstGesture(event) {
    if (!wantsPlay || playing) {
      disarmUnlock();
      return;
    }
    // Let the toggle button handle its own click directly without double-toggling.
    if (event.target instanceof Element && event.target.closest('#audio-toggle')) {
      disarmUnlock();
      return;
    }
    startPlayback().then((ok) => {
      if (ok) disarmUnlock();
    });
  }

  const armUnlock = () => {
    if (unlockArmed) return;
    unlockArmed = true;
    window.addEventListener('pointerdown', handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('touchend', handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('click', handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('keydown', handleFirstGesture, { capture: true, passive: true });
  };

  btn.addEventListener('click', () => {
    disarmUnlock();
    if (playing) {
      wantsPlay = false;
      pausedByHidden = false;
      writeSaved('off');
      stopPlayback();
    } else {
      wantsPlay = true;
      pausedByHidden = false;
      writeSaved('on');
      startPlayback();
    }
  });

  audio.addEventListener('pause', () => {
    if (playing && !pausedByHidden && audio.volume > 0.01) {
      playing = false;
      syncUI();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (playing) {
        pausedByHidden = true;
        cancelFade();
        audio.pause();
      }
    } else if (pausedByHidden && wantsPlay) {
      pausedByHidden = false;
      startPlayback();
    }
  });

  // Sound is ON by default unless the visitor explicitly muted it.
  // Attempts immediate playback; if the browser blocks autoplay, unlocks on first interaction.
  if (readSaved() === 'off') {
    wantsPlay = false;
    audio.pause();
    syncUI();
  } else {
    wantsPlay = true;
    syncUI();
    startPlayback().then((ok) => {
      if (!ok && wantsPlay) armUnlock();
    });
  }
}
