import { classifySwipe, createGalleryState } from './gallery-state.js';

export function initArtDiary() {
  const diaryRoot = document.querySelector('.art-diary');
  const triggers = Array.from(document.querySelectorAll('.art-trigger'));
  const cinema = document.getElementById('cinema');
  if (!diaryRoot || !cinema || triggers.length === 0) return;

  const mainShell = document.getElementById('main');
  const imgEl = document.getElementById('cinema-img');
  const counterEl = document.getElementById('cinema-counter');
  const chapterEl = document.getElementById('cinema-chapter');
  const captionEl = document.getElementById('cinema-caption');
  const prevBtn = document.getElementById('cinema-prev');
  const nextBtn = document.getElementById('cinema-next');
  const closeBtn = document.getElementById('cinema-close');
  const backdropEl = document.getElementById('cinema-backdrop');
  const watermarkEl = document.getElementById('cinema-watermark');

  // Prevent right-click "Open image in new tab" / "Save image" and drag-out on artworks.
  const blockImageActions = (event) => {
    event.preventDefault();
  };
  diaryRoot.addEventListener('contextmenu', blockImageActions);
  diaryRoot.addEventListener('dragstart', blockImageActions);
  cinema.addEventListener('contextmenu', blockImageActions);
  cinema.addEventListener('dragstart', blockImageActions);

  const items = triggers.map((trigger) => {
    const thumbImg = trigger.querySelector('img');
    return {
      trigger,
      fullSrc: trigger.dataset.full || (thumbImg ? thumbImg.src : ''),
      thumbSrc: thumbImg ? thumbImg.currentSrc || thumbImg.src : '',
      alt: thumbImg ? thumbImg.alt : '',
      chapter: trigger.dataset.chapter || '',
      caption: trigger.dataset.caption || '',
      watermark: !trigger.closest('[data-watermark="false"]'),
    };
  });

  const state = createGalleryState(items.length);
  const preloaded = new Set();
  let lastTrigger = null;
  let loadToken = 0;

  function preloadFull(index) {
    const item = items[index];
    if (!item || !item.fullSrc || preloaded.has(item.fullSrc)) return;
    preloaded.add(item.fullSrc);
    const loader = new Image();
    loader.decoding = 'async';
    loader.src = item.fullSrc;
  }

  function renderActive() {
    const idx = state.activeIndex;
    const item = items[idx];
    if (!item) return;

    counterEl.textContent = state.getCounter();
    chapterEl.textContent = item.chapter;

    if (item.caption) {
      captionEl.textContent = item.caption;
      captionEl.hidden = false;
    } else {
      captionEl.textContent = '';
      captionEl.hidden = true;
    }

    if (watermarkEl) {
      watermarkEl.hidden = !item.watermark;
    }

    const token = ++loadToken;
    imgEl.alt = item.alt;

    if (!preloaded.has(item.fullSrc) && item.thumbSrc) {
      imgEl.src = item.thumbSrc;
      imgEl.classList.add('is-swapping');
      const fullImg = new Image();
      fullImg.decoding = 'async';
      fullImg.onload = () => {
        preloaded.add(item.fullSrc);
        if (token !== loadToken) return;
        imgEl.src = item.fullSrc;
        imgEl.classList.remove('is-swapping');
      };
      fullImg.onerror = () => {
        if (token !== loadToken) return;
        imgEl.classList.remove('is-swapping');
      };
      fullImg.src = item.fullSrc;
    } else {
      imgEl.classList.remove('is-swapping');
      imgEl.src = item.fullSrc;
    }

    for (const neighbor of state.getAdjacent()) {
      preloadFull(neighbor);
    }
  }

  function openAt(index, opener) {
    lastTrigger = opener || items[index]?.trigger || null;
    state.open(index);
    renderActive();

    cinema.hidden = false;
    document.documentElement.classList.add('cinema-open');
    if (mainShell) mainShell.setAttribute('aria-hidden', 'true');

    requestAnimationFrame(() => {
      cinema.classList.add('is-visible');
      closeBtn.focus({ preventScroll: true });
    });
  }

  function closeCinema() {
    if (!state.isOpen) return;
    state.close();
    cinema.classList.remove('is-visible');
    cinema.hidden = true;
    document.documentElement.classList.remove('cinema-open');
    if (mainShell) mainShell.removeAttribute('aria-hidden');

    if (lastTrigger && typeof lastTrigger.focus === 'function') {
      lastTrigger.focus({ preventScroll: true });
    }
    lastTrigger = null;
  }

  function stepNext() {
    if (!state.isOpen) return;
    state.next();
    renderActive();
  }

  function stepPrev() {
    if (!state.isOpen) return;
    state.prev();
    renderActive();
  }

  triggers.forEach((trigger, index) => {
    trigger.addEventListener('click', () => openAt(index, trigger));
  });

  prevBtn.addEventListener('click', stepPrev);
  nextBtn.addEventListener('click', stepNext);
  closeBtn.addEventListener('click', closeCinema);
  backdropEl.addEventListener('click', closeCinema);

  document.addEventListener('keydown', (event) => {
    if (!state.isOpen) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      closeCinema();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      stepNext();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      stepPrev();
    } else if (event.key === 'Home') {
      event.preventDefault();
      state.goTo(0);
      renderActive();
    } else if (event.key === 'End') {
      event.preventDefault();
      state.goTo(items.length - 1);
      renderActive();
    } else if (event.key === 'Tab') {
      const focusable = [closeBtn, prevBtn, nextBtn].filter((el) => !el.disabled);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  let touchStartX = 0;
  let touchStartY = 0;
  let trackingTouch = false;

  cinema.addEventListener(
    'touchstart',
    (event) => {
      if (!state.isOpen || event.touches.length !== 1) return;
      if (event.target instanceof Element && event.target.closest('button')) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
      trackingTouch = true;
    },
    { passive: true },
  );

  cinema.addEventListener(
    'touchend',
    (event) => {
      if (!trackingTouch || !state.isOpen || event.changedTouches.length === 0) return;
      trackingTouch = false;
      const dx = event.changedTouches[0].clientX - touchStartX;
      const dy = event.changedTouches[0].clientY - touchStartY;
      const direction = classifySwipe(dx, dy);
      if (direction === 'next') stepNext();
      else if (direction === 'prev') stepPrev();
    },
    { passive: true },
  );
}
