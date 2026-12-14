import { createBreeze } from './breeze';
import { createCatContact } from './cat-contact';
import { createCatLight } from './cat-light';
import { createCatMotion } from './cat-motion';
import {
  blend,
  contrast,
  daylight,
  type Light,
  lightingAt,
  nightfall,
  singaporeMinute,
  soft,
  stillAt,
} from './lighting';

// A day override belongs to one Singapore night (noon to noon). A night
// override belongs to one local day. Do not resurrect yesterday's choice.
function period(night: boolean) {
  return Math.floor((Date.now() / 60000 + 480 + (night ? 0 : 720)) / 1440);
}

type LightOverride = { night: boolean; period: number };

function savedLight(): LightOverride | null {
  const saved = history.state?.roomLight;
  return typeof saved?.night === 'boolean' && typeof saved.period === 'number'
    ? saved
    : null;
}

function rememberLight(roomLight: LightOverride | null) {
  history.replaceState({ ...history.state, roomLight }, '');
}

export function attachRoom(
  room: HTMLElement,
  cat: HTMLButtonElement,
  canvas: HTMLCanvasElement
) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const theme = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]'
  );
  const events = new AbortController();
  const { signal } = events;
  let override = savedLight();
  let minute = singaporeMinute();
  let natural = lightingAt(minute);
  let light = natural;
  let progress = 0;
  let animation = 0;
  const motion = createCatMotion(cat, reduced, restGaze);
  const contact = createCatContact(cat, motion, signal);
  const illuminate = createCatLight(cat);
  const breeze = createBreeze(
    canvas,
    present,
    process.env.NODE_ENV === 'development'
      ? () => room.hasAttribute('data-skip-ears') || motion.breeze()
      : motion.breeze
  );
  let fixedMinute: number | null = null;
  let duskBlink = 0;
  let gazeFrame = 0;

  // Apply ink and crop with the corresponding frame, even if the worker
  // is a frame behind during a reversal. The still doubles as fallback.
  function present(frame: Light, rendered: boolean, shade?: number[]) {
    illuminate(frame, shade);
    const { sun } = frame;
    const dark = sun < 0.5;
    room.toggleAttribute('data-dark', dark);
    room.toggleAttribute('data-rendered', rendered);
    room.style.setProperty('--dusk', `${contrast(frame) * 100}%`);
    room.style.setProperty('--crop-y', `${50 - 35 * sun}%`);
    if (!rendered) {
      // With no worker, dim the still through neutral grey at the ink
      // switch. Only the natural scene and its opposite are ever fetched.
      const local = dark === natural.sun < 0.5;
      const distance = local ? Math.abs(natural.sun - 0.5) : 0.5;
      const opacity = distance
        ? Math.min(1, Math.abs(sun - 0.5) / distance)
        : 1;
      room.style.setProperty(
        '--still',
        stillAt(local ? minute : dark ? 0 : 750, dark)
      );
      room.style.setProperty('--still-opacity', String(opacity));
    }
    const color = dark ? nightfall : daylight;
    if (theme && theme.content !== color) theme.content = color;
  }

  function paint(frame: Light) {
    light = frame;
    breeze.paint(frame, !reduced.matches);
  }

  function syncClock(instant = false) {
    if (document.hidden) return;
    minute =
      process.env.NODE_ENV === 'development' && fixedMinute !== null
        ? fixedMinute
        : singaporeMinute();
    natural = lightingAt(minute);
    const night = natural.sun < 0.5;
    // A suspended tab can miss the entire interval when natural light matches.
    if (
      override &&
      (override.night === night ||
        (fixedMinute === null && override.period !== period(override.night)))
    ) {
      override = null;
      if (history.state?.roomLight) rememberLight(null);
    }
    const target = override ? lightingAt(override.night ? 0 : 750) : natural;
    const dark = target.sun < 0.5;
    const changed = cat.getAttribute('aria-pressed') !== String(dark);
    cat.setAttribute('aria-pressed', String(dark));
    if (!changed && !instant) {
      if (!animation && override === null) paint(target);
      return;
    }
    cancelAnimationFrame(animation);
    animation = 0;
    clearTimeout(duskBlink);
    const end = Number(dark);
    if (instant || reduced.matches || progress === end) {
      progress = end;
      paint(target);
      return;
    }
    const start = performance.now(),
      from = light,
      at = progress;
    const duration = 1600 * Math.abs(end - at);
    if (from.sun < 0.5 !== dark) {
      const fraction = (0.5 - from.sun) / (target.sun - from.sun);
      const midpoint = 0.5 - Math.sin(Math.asin(1 - 2 * fraction) / 3);
      duskBlink = window.setTimeout(
        motion.flash,
        Math.max(0, duration * midpoint - 170)
      );
    }
    function tick(now: number) {
      const t = Math.min(1, (now - start) / duration);
      const eased = soft(t);
      progress = at + (end - at) * eased;
      paint(blend(from, target, eased));
      animation = t < 1 ? requestAnimationFrame(tick) : 0;
    }
    animation = requestAnimationFrame(tick);
  }

  function restGaze() {
    cancelAnimationFrame(gazeFrame);
    gazeFrame = 0;
    cat.style.removeProperty('--look-x');
    cat.style.removeProperty('--look-y');
    cat.style.removeProperty('--tilt');
  }

  function look(x: number, y: number, link: Element | null) {
    if (reduced.matches || document.hidden) return;
    // A new focus target wins over an earlier pointer event in the same frame.
    cancelAnimationFrame(gazeFrame);
    gazeFrame = requestAnimationFrame(() => {
      gazeFrame = 0;
      motion.wake();
      motion.track();
      const box = cat.getBoundingClientRect();
      if (!link) contact.inspect(x, y, box);
      else contact.leave();
      if (link) {
        const bounds = link.getBoundingClientRect();
        x = bounds.left + bounds.width / 2;
        y = bounds.top + bounds.height / 2;
      }
      const dx = x - box.left - box.width * 0.31;
      const dy = y - box.top - box.height * 0.48;
      const distance = Math.max(28, Math.hypot(dx, dy));
      cat.style.setProperty('--look-x', `${(dx / distance) * 3}px`);
      cat.style.setProperty('--look-y', `${(dy / distance) * 2.5}px`);
      cat.style.setProperty('--tilt', `${(dx / distance) * 4}deg`);
    });
  }

  function reset() {
    contact.reset();
    if (document.hidden) {
      cancelAnimationFrame(animation);
      animation = 0;
      clearTimeout(duskBlink);
      breeze.pause();
    } else syncClock(true);
    motion.reset();
  }

  cat.disabled = false;
  cat.addEventListener(
    'click',
    (event) => {
      if (contact.dragged(event)) return;
      const night = cat.getAttribute('aria-pressed') !== 'true';
      override = { night, period: period(night) };
      syncClock();
      if (fixedMinute === null && override !== null) rememberLight(override);
      motion.wake();
    },
    { signal }
  );
  room.addEventListener(
    'pointermove',
    (event) => {
      if (reduced.matches || document.hidden || !event.isPrimary) return;
      contact.drag(event);
      if (event.pointerType === 'touch') return;
      const link =
        event.target instanceof Element ? event.target.closest('a') : null;
      look(event.clientX, event.clientY, link);
    },
    { signal }
  );
  room.addEventListener(
    'pointerleave',
    () => {
      contact.leave();
      restGaze();
    },
    { signal }
  );
  room.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType === 'touch') restGaze();
      if (
        !reduced.matches &&
        event.target instanceof Node &&
        cat.contains(event.target)
      )
        contact.down(event);
      motion.wake();
    },
    { signal }
  );
  room.addEventListener('focusout', restGaze, { signal });
  room.addEventListener(
    'focusin',
    (event) => {
      if (event.target instanceof HTMLAnchorElement) {
        look(0, 0, event.target);
      } else {
        restGaze();
        motion.wake();
        if (event.target === cat && cat.matches(':focus-visible'))
          motion.focus();
      }
    },
    { signal }
  );
  document.addEventListener('visibilitychange', reset, { signal });
  reduced.addEventListener('change', reset, { signal });
  reset();
  if (
    process.env.NODE_ENV === 'development' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) &&
    new URLSearchParams(location.search).get('debug') === 'true'
  ) {
    void import('./room-debug').then(({ mountRoomDebug }) => {
      if (
        signal.aborted ||
        !('debugMotion' in motion) ||
        !('debugBreeze' in breeze)
      )
        return;
      mountRoomDebug({
        room,
        cat,
        signal,
        reduced,
        motion: motion.debugMotion,
        breeze: breeze.debugBreeze,
        getTime: () => ({
          minute,
          override: override?.night ?? null,
          fixed: fixedMinute !== null,
        }),
        setTime(value) {
          fixedMinute = value;
          override = null;
          if (history.state?.roomLight) rememberLight(null);
          syncClock(true);
          if (!cat.hasAttribute('data-asleep')) motion.wake();
        },
        reset() {
          contact.reset();
          breeze.stop();
          fixedMinute = null;
          override = null;
          if (history.state?.roomLight) rememberLight(null);
          syncClock(true);
          motion.debugMotion.reset();
        },
      });
    });
  }
  const clock = window.setInterval(() => {
    if (!document.hidden) syncClock();
  }, 15000);
  return () => {
    events.abort();
    breeze.stop();
    clearInterval(clock);
    clearTimeout(duskBlink);
    motion.stop();
    cancelAnimationFrame(animation);
  };
}
