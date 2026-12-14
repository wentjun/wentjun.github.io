import type { createCatMotion } from './cat-motion';

type Point = { x: number; y: number; t: number };
type Contact = {
  x: number;
  y: number;
  id: number;
  dragged: boolean;
  lift?: () => void;
};

// All stroke distances are in the illustration's 180 × 100 view box.
// Keep the tap and scroll thresholds in screen pixels.
export function createCatContact(
  cat: HTMLButtonElement,
  motion: ReturnType<typeof createCatMotion>,
  signal: AbortSignal
) {
  let trail: Point | undefined,
    last = 0;
  let previous: (Point & { distance: number }) | undefined;
  let contact: Contact | undefined;
  let suppressUntil = 0;
  function inspect(x: number, y: number, box: DOMRect, touch = false) {
    const now = performance.now();
    const u = ((x - box.left) * 180) / box.width;
    const v = ((y - box.top) * 100) / box.height;
    if (!touch) {
      const distance = Math.hypot(u - 55, v - 34);
      if (distance >= 107) motion.leave();
      else if (!previous || previous.distance >= 107) {
        if (previous) {
          const dt = now - previous.t;
          const speed =
            Math.hypot(x - previous.x, y - previous.y) / Math.max(1, dt);
          if (dt < 240 && speed < 0.85) motion.approach();
        }
        motion.linger();
      } else if (Math.hypot(x - previous.x, y - previous.y) > 3)
        motion.linger();
      previous = { x, y, t: now, distance };
    }
    const margin = touch ? Math.min(17, (7 * 180) / box.width) : 0;
    if (
      u < 10 - margin ||
      u > 100 + margin ||
      v < -9 - margin ||
      v > 41 + margin
    ) {
      trail = undefined;
      return;
    }
    if (!trail || now - last > 380 || now - trail.t > 1400)
      trail = { x: u, y: v, t: now };
    last = now;
    const dx = u - trail.x,
      dy = v - trail.y,
      ms = now - trail.t;
    const distance = touch ? Math.max(27, (10 * 180) / box.width) : 30;
    if (
      ms >= (touch ? 65 : 115) &&
      Math.abs(dx) >= distance &&
      Math.abs(dy) < Math.abs(dx) * 0.58 &&
      Math.min(trail.x, u) < 61 &&
      Math.max(trail.x, u) > 49 &&
      Math.abs(dx) / ms < 0.59
    ) {
      const lift = motion.pet(Math.sign(dx), touch);
      if (contact && lift) contact.lift = lift;
      trail = undefined;
    }
  }
  function leave() {
    previous = undefined;
    trail = undefined;
    motion.leave();
  }
  function reset() {
    leave();
    contact = undefined;
    suppressUntil = 0;
  }
  function down(e: PointerEvent) {
    suppressUntil = 0;
    if (!e.isPrimary || e.button !== 0) return;
    leave();
    contact = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      dragged: false,
    };
    inspect(
      e.clientX,
      e.clientY,
      cat.getBoundingClientRect(),
      e.pointerType === 'touch'
    );
  }
  function drag(e: PointerEvent) {
    if (!contact || contact.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - contact.x, e.clientY - contact.y) > 9)
      contact.dragged = true;
    if (e.pointerType === 'touch')
      inspect(e.clientX, e.clientY, cat.getBoundingClientRect(), true);
  }
  function release(e: PointerEvent) {
    if (!contact || contact.id !== e.pointerId) return;
    if (
      contact.dragged ||
      Math.hypot(e.clientX - contact.x, e.clientY - contact.y) > 9
    )
      suppressUntil = performance.now() + 650;
    contact.lift?.();
    contact = undefined;
    trail = undefined;
  }
  window.addEventListener('pointerup', release, { signal, capture: true });
  window.addEventListener('pointercancel', reset, { signal });
  // A real new tap resets suppression on pointerdown. Keyboard activations
  // have no click count and must never be swallowed after a swipe.
  function dragged(e: MouseEvent) {
    return e.detail > 0 && performance.now() < suppressUntil;
  }
  return { reset, down, drag, inspect, leave, dragged };
}
