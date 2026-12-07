import { useEffect } from 'react';

const FOCUSABLE = '[data-focusable="true"]';
const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

function visibleFocusables(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => {
    if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

function centerOf(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

/**
 * Navigation spatiale façon télécommande : les flèches déplacent le focus
 * vers l'élément le plus proche dans la direction demandée.
 */
export function useSpatialNavigation(enabled = true) {
  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (!ARROWS.includes(event.key)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;

      const items = visibleFocusables();
      if (items.length === 0) return;

      const current = document.activeElement instanceof HTMLElement ? document.activeElement : null;

      if (!current || !items.includes(current)) {
        event.preventDefault();
        items[0].focus();
        return;
      }

      event.preventDefault();
      const from = centerOf(current);
      let best: HTMLElement | null = null;
      let bestScore = Number.POSITIVE_INFINITY;

      for (const item of items) {
        if (item === current) continue;
        const to = centerOf(item);
        const dx = to.x - from.x;
        const dy = to.y - from.y;

        let primary = 0;
        let secondary = 0;

        if (event.key === 'ArrowRight') {
          if (dx <= 4) continue;
          primary = dx;
          secondary = Math.abs(dy);
        } else if (event.key === 'ArrowLeft') {
          if (dx >= -4) continue;
          primary = -dx;
          secondary = Math.abs(dy);
        } else if (event.key === 'ArrowDown') {
          if (dy <= 4) continue;
          primary = dy;
          secondary = Math.abs(dx);
        } else {
          if (dy >= -4) continue;
          primary = -dy;
          secondary = Math.abs(dx);
        }

        const score = primary + secondary * 2.2;
        if (score < bestScore) {
          bestScore = score;
          best = item;
        }
      }

      if (best) best.focus();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}

export function focusFirst(selector = FOCUSABLE) {
  const el = document.querySelector<HTMLElement>(selector);
  el?.focus();
}
