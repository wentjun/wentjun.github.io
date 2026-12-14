import { useLayoutEffect, useRef } from 'react';
import { CatHead } from '../home/cat';
import { createCatMotion } from '../home/cat-motion';
import home from '../home/home.module.css';
import { createPlayBody, silhouette } from './play-body';
import styles from './whereabouts.module.css';

const rest = silhouette();

type Gaze = { x: number; y: number; side: number };
function attachCat(
  cat: HTMLElement,
  homecoming: boolean,
  eyes: { current: Gaze }
) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const body = createPlayBody(cat);
  const gaze = () => {
    for (const key of ['--look-x', '--look-y', '--tilt'])
      cat.style.removeProperty(key);
  };
  const motion = createCatMotion(cat, reduced, gaze, body);
  const events = new AbortController();
  const { signal } = events;
  let timer = 0;
  let near = false;
  const reset = () => {
    clearTimeout(timer);
    cat.removeAttribute('data-asleep');
    motion.reset();
  };
  reset();
  if (!reduced.matches && !document.hidden) {
    timer = window.setTimeout(() => {
      if (cat.hasAttribute('data-pet')) return;
      if (homecoming) motion.pet(1);
      else body.play('arrival');
    }, 750);
  }
  function follow(e: PointerEvent) {
    if (
      reduced.matches ||
      document.hidden ||
      !e.isPrimary ||
      e.pointerType === 'touch'
    )
      return;
    const { x, y, side } = eyes.current;
    const dx = (e.clientX - x) * side,
      dy = e.clientY - y;
    const distance = Math.hypot(dx, dy),
      d = Math.max(20, distance);
    motion.wake();
    motion.track();
    cat.style.setProperty('--look-x', `${(dx / d) * 3.4}px`);
    cat.style.setProperty('--look-y', `${(dy / d) * 2.5}px`);
    cat.style.setProperty('--tilt', `${(dx / d) * 5}deg`);
    if (distance < 35 && !near) {
      motion.approach();
      motion.linger();
      near = true;
    }
    if (distance > 42 && near) {
      near = false;
      motion.leave();
    }
    if (
      distance < 15 &&
      Math.abs(e.movementX) > 1 &&
      Math.abs(e.movementY) < Math.abs(e.movementX)
    )
      motion.pet(Math.sign(e.movementX) * side);
  }
  let stroke: { x: number; y: number; t: number } | undefined;
  let lift: (() => void) | undefined;
  function release() {
    lift?.();
    lift = undefined;
    stroke = undefined;
  }
  function start(e: TouchEvent) {
    release();
    if (reduced.matches || e.touches.length !== 1) return;
    const { x, y } = eyes.current;
    const touch = e.touches[0];
    if (
      Math.abs(touch.clientX - x) < 28 &&
      Math.abs(touch.clientY - y + 5) < 23
    )
      stroke = { x: touch.clientX, y: touch.clientY, t: performance.now() };
  }
  function move(e: TouchEvent) {
    if (e.touches.length !== 1) return release();
    if (!stroke) return;
    const dx = e.touches[0].clientX - stroke.x,
      dy = e.touches[0].clientY - stroke.y;
    const ms = performance.now() - stroke.t;
    if (ms > 950 || (Math.abs(dy) > 7 && Math.abs(dy) > 0.65 * Math.abs(dx)))
      return release();
    if (Math.abs(dx) >= 12 && ms >= 55 && Math.abs(dy) < Math.abs(dx) * 0.55) {
      motion.wake();
      lift = motion.pet(Math.sign(dx) * eyes.current.side, true);
      stroke = undefined;
    }
  }
  window.addEventListener('pointermove', follow, { signal, passive: true });
  document.documentElement.addEventListener(
    'pointerleave',
    () => {
      motion.leave();
      gaze();
      near = false;
    },
    { signal }
  );
  const map = cat.closest<HTMLElement>('[data-travel-map]');
  map?.addEventListener('touchstart', start, { signal, passive: true });
  map?.addEventListener('touchmove', move, { signal, passive: true });
  map?.addEventListener('touchend', release, { signal, passive: true });
  map?.addEventListener('touchcancel', release, { signal, passive: true });
  document.addEventListener('visibilitychange', reset, { signal });
  reduced.addEventListener('change', reset, { signal });
  return () => {
    clearTimeout(timer);
    events.abort();
    motion.stop();
  };
}

export function TravellingCat({
  x,
  y,
  scale,
  flipped,
  homecoming,
}: {
  x: number;
  y: number;
  scale: number;
  flipped: boolean;
  homecoming: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const eyes = useRef({ x: 0, y: 0, side: 1 });
  useLayoutEffect(() => {
    // Face center in the pin-relative SVG, reflected with the body.
    const side = flipped ? -1 : 1;
    eyes.current = { x: x + 85 * side * scale, y: y - 30 * scale, side };
  }, [x, y, scale, flipped]);
  useLayoutEffect(() => {
    if (ref.current) return attachCat(ref.current, homecoming, eyes);
  }, [homecoming]);
  return (
    <div
      ref={ref}
      className={`${styles.traveller} ${home.companion}`}
      data-travelling-cat=""
      data-flipped={flipped || undefined}
      aria-hidden="true"
      style={{
        width: 300 * scale,
        left: x - (flipped ? 252 : 48) * scale,
        top: y - 135 * scale,
      }}
    >
      <svg
        viewBox="-48 -135 300 200"
        fill="#100f11"
        focusable="false"
        aria-hidden="true"
      >
        <ellipse cx="132" cy="34" rx="94" ry="5" fill="#23160d" opacity=".12" />
        <path
          data-map-tail=""
          d={rest.tail}
          fill="none"
          stroke="#100e11"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <path data-back="" d={rest.back} />
        <path
          data-thigh=""
          d={rest.thigh}
          fill="#19171b"
          stroke="#262229"
          strokeWidth="1.5"
        />
        <path d="M105 -20 Q124 -25 143 -10 Q132 14 106 22 L83 30 Q68 34 61 26 Q57 16 66 12 L89 7Z" />
        <path data-seam="" className={styles.seam} d={rest.seam} />
        <g data-reach="">
          <path d="M124 -29 C125 -15 116 -1 102 2 C85 6 70 -3 58 0 Q45 6 40 -5 C36 -17 47 -23 57 -22 Q95 -19 105 -38Z" />
          <path
            className={styles.seam}
            d="M40 -8Q42 -12 47 -12M42 -3Q44 -6 49 -6M75 1Q99 8 111 -2"
          />
        </g>
        <path
          className={styles.seam}
          d="M65 28Q64 22 70 20M72 30Q71 24 76 23"
        />
        <g transform="translate(30 -78) rotate(-12 55 50)">
          <g data-nod="">
            <CatHead prefix="atlas-cat" />
          </g>
        </g>
      </svg>
    </div>
  );
}
