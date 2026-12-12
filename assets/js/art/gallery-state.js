/**
 * Pure state helpers for the Cinema Focus Mode lightbox.
 * Decoupled from the DOM so navigation, wrap-around, counter formatting,
 * and preload neighbor selection can be tested directly.
 */

export function normalizeIndex(index, total) {
  if (!Number.isInteger(total) || total <= 0) return -1;
  const n = Number.isInteger(index) ? index : 0;
  return ((n % total) + total) % total;
}

export function getAdjacentIndices(index, total) {
  if (!Number.isInteger(total) || total <= 1) return [];
  const current = normalizeIndex(index, total);
  const prev = normalizeIndex(current - 1, total);
  const next = normalizeIndex(current + 1, total);
  return prev === next ? [next] : [prev, next];
}

export function formatCounter(index, total) {
  if (!Number.isInteger(total) || total <= 0 || index < 0) return '';
  const pad = total >= 10 ? 2 : 1;
  const current = String(normalizeIndex(index, total) + 1).padStart(pad, '0');
  const max = String(total).padStart(pad, '0');
  return `${current} / ${max}`;
}

export function classifySwipe(deltaX, deltaY, threshold = 42) {
  if (Math.abs(deltaX) < threshold) return null;
  if (Math.abs(deltaY) > Math.abs(deltaX) * 0.85) return null;
  return deltaX < 0 ? 'next' : 'prev';
}

export function createGalleryState(total) {
  let isOpen = false;
  let activeIndex = -1;

  return {
    get isOpen() {
      return isOpen;
    },
    get activeIndex() {
      return activeIndex;
    },
    get total() {
      return total;
    },
    open(index) {
      if (total <= 0) return -1;
      activeIndex = normalizeIndex(index, total);
      isOpen = true;
      return activeIndex;
    },
    close() {
      isOpen = false;
      return activeIndex;
    },
    next() {
      if (!isOpen || total <= 0) return activeIndex;
      activeIndex = normalizeIndex(activeIndex + 1, total);
      return activeIndex;
    },
    prev() {
      if (!isOpen || total <= 0) return activeIndex;
      activeIndex = normalizeIndex(activeIndex - 1, total);
      return activeIndex;
    },
    goTo(index) {
      if (!isOpen || total <= 0) return activeIndex;
      activeIndex = normalizeIndex(index, total);
      return activeIndex;
    },
    getAdjacent() {
      return isOpen ? getAdjacentIndices(activeIndex, total) : [];
    },
    getCounter() {
      return isOpen ? formatCounter(activeIndex, total) : '';
    },
  };
}
