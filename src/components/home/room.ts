import { createBreeze } from './breeze';
import { createCatContact } from './cat-contact';
import { createCatLight } from './cat-light';
import { createCatMotion } from './cat-motion';
import {
  activeLight,
  period,
  rememberLight,
  savedLight,
} from './light-preference';
import {
  blend,
  contrast,
  type Light,
  lightingAt,
  setEdgeColor,
  singaporeMinute,
  soft,
  stillAt,
} from './lighting';
import type { LightTransition } from './projection';
import { measureTextPatches } from './text-mask';

const twilightRange = 0.36;

// Start changing the light immediately and ease to rest.
function switchBlend(t: number) {
  return t + t * t * (1 - t);
}

// The ink changes at a different blend for each starting light. Invert the
// same curve once per switch to time the blink within a millisecond.
function switchTime(fraction: number) {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 12; i++) {
    const mid = (low + high) / 2;
    if (switchBlend(mid) < fraction) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

// Map the text into the canvas's object-fit: cover crop. Only the vertical
// position changes with the light, so layout reads can stay off the frame loop.
function readingArea(
  room: HTMLElement,
  canvas: HTMLCanvasElement,
  naturalSun: number
) {
  const title = room.querySelector('h1');
  const bio = room.querySelector('p')?.getBoundingClientRect();
  const box = canvas.getBoundingClientRect();
  if (!title || !bio || !box.width || !box.height) return;
  const heading = title.getBoundingClientRect();
  const scale = Math.max(box.width / canvas.width, box.height / canvas.height);
  const compact = matchMedia('(max-width: 700px)').matches;
  const overflowX = canvas.width - box.width / scale;
  const cropX = overflowX * (compact ? 0.72 : 0.5);
  const height = heading.height / scale;

  // Keep the broad fade when a tap starts near the ink switch. Otherwise
  // bright leaves can appear in a single frame. A wrapped title also needs
  // the broad fade since its box no longer measures one line of type.
  const strength =
    height && title.getClientRects().length === 1
      ? soft((Math.abs(naturalSun - 0.5) - twilightRange) / 0.1)
      : 0;
  const fit = (base: number, fraction: number) =>
    base + strength * (height * fraction - base);
  // Blend the line masks into the broad reading area as twilight approaches.
  const patches = strength
    ? measureTextPatches(room, scale, box.left - cropX * scale, box.top)
    : [];
  const above = compact ? fit(54, 0.44) : 54 - strength * height * 0.17;
  const beyond = compact ? fit(84, 0.62) : 84;
  return {
    patches,
    strength,
    top: (heading.top - box.top) / scale - above,
    right: (heading.right - box.left) / scale + cropX + beyond,
    fadeY: compact ? fit(52, 0.63) : 52,
    fadeX: compact ? fit(78, 0.56) : 78,
    lower: (bio.top - box.top) / scale,
    overflowY: compact ? 0 : canvas.height - box.height / scale,
  };
}

export function attachRoom(
  room: HTMLElement,
  cat: HTMLButtonElement,
  canvas: HTMLCanvasElement
) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  const { signal } = events;
  let override = savedLight();
  let minute = singaporeMinute();
  let natural = lightingAt(minute);
  let light = natural;
  let progress = 0;
  let animation = 0;
  let departing: { minute: number; sun: number } | undefined;
  let stillFade: number | undefined;

  // At a clock crossing, both ends are twilight. A manual switch instead
  // pairs the local light with full daylight or night.
  function endpoint(dark: boolean) {
    if (dark === natural.sun < 0.5) return { minute, sun: natural.sun };
    return departing ?? { minute: dark ? 0 : 750, sun: dark ? 0 : 1 };
  }

  const motion = createCatMotion(cat, reduced, restGaze);
  const contact = createCatContact(cat, motion, signal);
  const illuminate = createCatLight(cat);
  // Warm the renderer near the ink change using the current room's text masks.
  const samples = [0.4, 0.6];
  const breeze = createBreeze(
    canvas,
    present,
    process.env.NODE_ENV === 'development'
      ? () => room.hasAttribute('data-skip-ears') || motion.breeze()
      : motion.breeze,
    () => {
      if (animation) return;
      const fraction = samples.shift();
      if (fraction === undefined) return;
      const opposite = lightingAt(natural.sun < 0.5 ? 750 : 0);
      const light = blend(natural, opposite, fraction);
      return { light, transition: transitionAt(light.sun) };
    }
  );
  let fixedMinute: number | null = null;
  let duskBlink = 0;
  let gazeFrame = 0;

  // Apply ink and crop with the corresponding frame, even if the worker
  // is a frame behind during a reversal. The still doubles as fallback.
  function present(
    frame: Light,
    rendered: boolean,
    shade?: number[],
    transition?: LightTransition
  ) {
    illuminate(frame, shade);
    const { sun } = frame;
    const dark = sun < 0.5;
    setEdgeColor(room, frame);
    room.toggleAttribute('data-dark', dark);
    room.toggleAttribute('data-rendered', rendered);
    room.style.setProperty('--sun', String(sun));
    // The renderer already steers the wall to neutral during an ink change.
    // Release the extra shade in step with that exact frame, including reversals.
    const remaining = transition
      ? soft(Math.abs(sun - 0.5) / Math.min(0.18, transition.range))
      : 1;
    room.style.setProperty('--resting-light', String(remaining));
    room.style.setProperty('--dusk', `${contrast(frame) * 100}%`);
    room.style.setProperty('--crop-y', `${50 - 35 * sun}%`);
    if (!rendered) {
      const still = endpoint(dark);
      // With unchanged ink, dissolve the next still over the visible one.
      if (stillFade !== undefined) {
        room.style.setProperty('--next-still', stillAt(still.minute, dark));
        room.style.setProperty('--next-opacity', String(stillFade));
        return;
      }
      room.style.removeProperty('--next-still');
      room.style.removeProperty('--next-opacity');
      // A change of ink needs a neutral wall at the midpoint.
      const distance = Math.abs(still.sun - 0.5);
      const opacity = distance
        ? Math.min(1, Math.abs(sun - 0.5) / distance)
        : 1;
      room.style.setProperty('--still', stillAt(still.minute, dark));
      room.style.setProperty('--still-opacity', String(opacity));
    }
  }

  let area: ReturnType<typeof readingArea>;
  let exposure = 0;
  const content = room.querySelector('h1')?.parentElement;
  const bio = room.querySelector('p');
  const footer = room.querySelector('footer');
  const resize = new ResizeObserver(() => {
    area = undefined;
    // Only the homepage has a separate footer and reflow shading.
    if (!content || !bio || footer?.parentElement !== room) return;
    const wall = canvas.getBoundingClientRect();
    if (!wall.height) return;
    // Reflow can lift the name or first paragraph into the window light.
    // Measure against the whole wall, including content below the fold.
    const top = (el: Element) =>
      (el.getBoundingClientRect().top - wall.top) / wall.height;
    // Smaller type needs more contrast. Let the heading determine the
    // correction once the paragraph has grown well past 24 CSS pixels.
    const smallType =
      1 - soft((parseFloat(getComputedStyle(bio).fontSize) - 24) / 4);
    const next = Math.max(
      soft((0.14 - top(content)) / 0.07),
      smallType * soft((0.315 - top(bio)) / 0.02)
    );
    if (next === exposure) return;
    // Protect newly exposed lines immediately. Only ease the shade away.
    const current = Number(
      getComputedStyle(room).getPropertyValue('--exposure')
    );
    room.toggleAttribute('data-releasing-shade', next < current);
    exposure = next;
    room.style.setProperty('--exposure', String(exposure));
  });
  resize.observe(canvas);
  if (content) resize.observe(content);
  if (bio) resize.observe(bio);
  if (footer) resize.observe(footer);

  function transitionAt(sun: number, release = 0): LightTransition | undefined {
    // A switch from natural twilight may start very close to the ink
    // change. Taper back to the exact clock rendering at that endpoint.
    const distance = Math.abs(sun - 0.5);
    const range = Math.min(
      twilightRange,
      Math.abs(endpoint(sun < 0.5).sun - 0.5),
      release ? distance / release : twilightRange
    );
    if (distance >= range) return;
    area ??= readingArea(room, canvas, natural.sun);
    if (!area) return;
    const offset = area.overflowY * (0.5 - 0.35 * sun);
    return {
      text: area.patches.length
        ? { patches: area.patches, strength: area.strength, offset }
        : undefined,
      top: area.top + offset,
      right: area.right,
      fadeX: area.fadeX,
      fadeY: area.fadeY,
      lower: area.lower + offset,
      range,
    };
  }

  function paint(frame: Light, transition?: LightTransition) {
    light = frame;
    breeze.paint(frame, !reduced.matches, transition);
  }

  function syncClock(instant = false) {
    if (document.hidden) return;
    const previousMinute = minute;
    const followingClock = light === natural;
    minute =
      process.env.NODE_ENV === 'development' && fixedMinute !== null
        ? fixedMinute
        : singaporeMinute();
    natural = lightingAt(minute);
    const night = natural.sun < 0.5;
    const hadOverride = override !== null;
    override = activeLight(override, night, fixedMinute !== null);
    const target = override ? lightingAt(override.night ? 0 : 750) : natural;
    const dark = target.sun < 0.5;
    const changed = cat.getAttribute('aria-pressed') !== String(dark);
    cat.setAttribute('aria-pressed', String(dark));
    const handoff = hadOverride && !override && !changed;
    if (!changed && !instant && !handoff) {
      if (!animation && override === null) paint(target);
      return;
    }
    cancelAnimationFrame(animation);
    animation = 0;
    const interrupted = departing;
    departing = undefined;
    stillFade = undefined;
    clearTimeout(duskBlink);
    const end = Number(dark);
    if (
      instant ||
      reduced.matches ||
      (progress === end && !interrupted && !handoff)
    ) {
      progress = end;
      paint(target);
      return;
    }
    const start = performance.now();
    const from = light;
    // A tap during a clock change still has a full trip to day or night.
    const at = interrupted ? 1 - end : progress;
    area = undefined;
    const duration = 1600 * (handoff ? 1 : Math.abs(end - at));
    const crossing = from.sun < 0.5 !== dark;
    const clockChange = followingClock && !override && crossing;
    if (clockChange) {
      departing = { minute: previousMinute, sun: from.sun };
    }
    const direct = !crossing && (handoff || !!interrupted);
    // If a tap turns the light back before the ink changes, start with
    // the current wall correction and ease it out as the light moves away.
    const releaseStart =
      interrupted && direct && interrupted.sun !== 0.5
        ? Math.abs(from.sun - 0.5) / Math.abs(interrupted.sun - 0.5)
        : 1;
    const midpoint = clockChange ? 0.5 : 0.2;
    const neutral =
      clockChange || (interrupted && crossing) ? { ...from, sun: 0.5 } : null;
    let inkTime = 0;
    let blinkAt = 0;
    if (crossing) {
      inkTime = neutral
        ? midpoint
        : switchTime((0.5 - from.sun) / (target.sun - from.sun));
      // At twilight the ink can switch in the first or last frame. Give
      // enlarged text 200ms of a full tap to shed or regain its shade.
      blinkAt =
        !neutral && night && exposure > 0
          ? Math.max(0.125, Math.min(0.875, inkTime))
          : inkTime;
      duskBlink = window.setTimeout(
        motion.flash,
        Math.max(0, duration * blinkAt - 170)
      );
    }
    function tick(now: number) {
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      // Stretch just the short side of the switch. Keep elapsed progress
      // for a second tap so it can undo the shade over the same interval.
      let time = t;
      if (blinkAt !== inkTime) {
        time =
          t < blinkAt
            ? (t / blinkAt) * inkTime
            : inkTime + ((t - blinkAt) / (1 - blinkAt)) * (1 - inkTime);
      }
      const eased = neutral ? t : handoff ? soft(t) : switchBlend(time);
      progress = at + (end - at) * (blinkAt === inkTime ? eased : t);
      let frame: Light;
      if (!neutral) frame = blend(from, target, eased);
      else if (t < midpoint) frame = blend(from, neutral, t / midpoint);
      else frame = blend(neutral, target, (t - midpoint) / (1 - midpoint));
      stillFade = direct && t < 1 ? eased : undefined;
      const release = direct
        ? releaseStart + (1 - releaseStart) * soft(t / 0.21)
        : 0;
      paint(
        frame,
        t < 1 && release < 1 ? transitionAt(frame.sun, release) : undefined
      );
      if (t === 1) departing = undefined;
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
    resize.disconnect();
    breeze.stop();
    clearInterval(clock);
    clearTimeout(duskBlink);
    motion.stop();
    cancelAnimationFrame(animation);
  };
}
