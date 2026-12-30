import { useEffect } from 'react';
import type { RefObject } from 'react';

// Escape and a click elsewhere close the open <details> inside box.
export function useDismiss(box: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const close = (event: Event): void => {
      const open = box.current?.querySelector<HTMLDetailsElement>('details[open]');
      if (!open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== 'Escape') return;
        if (open.contains(document.activeElement)) open.querySelector('summary')?.focus();
      } else if (open.contains(event.target as Node)) return;
      open.open = false;
    };
    document.addEventListener('keydown', close);
    document.addEventListener('pointerdown', close);
    return () => {
      document.removeEventListener('keydown', close);
      document.removeEventListener('pointerdown', close);
    };
  }, [box]);
}
