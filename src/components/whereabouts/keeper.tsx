import { useLayoutEffect, useRef } from 'react';
import { CatHead, Paw } from '../home/cat';
import { createCatMotion } from '../home/cat-motion';
import homeStyles from '../home/home.module.css';
import type { DebugRef } from './atlas-debug';
import type { Place } from './places';
import type { useTravelStory } from './use-travel-story';
import styles from './whereabouts.module.css';

function Curl() {
  return (
    <svg viewBox="0 0 202 98" aria-hidden="true" fill="#0a090a">
      <path
        className={styles.tip}
        d="M54 65C16 65 -1 49 7 28C14 10 35 18 26 30"
        stroke="#0a090a"
        strokeWidth="8"
        fill="none"
        strokeLinecap="round"
      />
      <path
        className={styles.breathing}
        d="M22 64Q19 46 37 35C54 24 82 24 101 32Q124 41 151 47C168 49 176 56 176 69Q176 75 169 75H57Q27 75 22 64Z"
      />
      <path
        className={styles.furLine}
        d="M45 72C36 64 45 50 61 52Q77 53 80 70"
      />
      <g transform="translate(91 2) rotate(5 55 52)">
        <g className={styles.lift}>
          <CatHead
            prefix="keeper"
            extra={{ head: styles.head, pupil: styles.pupil, lid: styles.lid }}
          />
        </g>
      </g>
      {/* Centre the toes on the p and r of Singapore. */}
      <g transform="translate(110.5 20.4) scale(.8)">
        <Paw x={0} />
        <Paw x={58} />
      </g>
    </svg>
  );
}

interface Events {
  watch(): void;
  arrive(landed?: boolean): void;
  settled(): void;
}

export default function Keeper({
  debug,
  current,
  selectedId,
  pace,
  homeArrival,
  onReturn,
}: {
  debug?: DebugRef;
  current: Place;
  selectedId: string;
  pace: ReturnType<typeof useTravelStory>['pace'];
  homeArrival: number;
  onReturn: () => void;
}) {
  const atHome = selectedId === current.id;
  const ref = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const scrollTap = useRef<number | null>(null);
  const events = useRef<Events | null>(null);
  const prior = useRef(selectedId);
  const lastArrival = useRef(homeArrival);
  useLayoutEffect(() => {
    if (!ref.current || !button.current) return;
    const el = ref.current,
      target = button.current;
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    let pending = false;
    const cleanup = new AbortController(),
      signal = cleanup.signal;
    const home = () => target.dataset.home === 'true';
    const allowed = () => !document.hidden && !mq.matches;
    let nap: number | undefined,
      lookTimer: number | undefined,
      returning = false;
    // Let the eyes lead the head. Reversing direction preserves the current
    // velocity instead of restarting a CSS transition on every pointer event.
    const gaze = [
      { property: '--look-x', value: 0, goal: 0, velocity: 0, rate: 36 },
      { property: '--look-y', value: 1, goal: 1, velocity: 0, rate: 36 },
      { property: '--tilt', value: 0, goal: 0, velocity: 0, rate: 17 },
    ];
    let frame = 0,
      last = 0,
      tracking = false;
    function update(now: number) {
      frame = 0;
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
      last = now;
      let moving = false;
      for (const axis of gaze) {
        const { property, value, goal, rate, velocity } = axis;
        const offset = value - goal,
          c = velocity + rate * offset;
        const decay = Math.exp(-rate * dt);
        axis.value = goal + (offset + c * dt) * decay;
        axis.velocity = (velocity - rate * c * dt) * decay;
        if (
          Math.abs(axis.value - goal) < 0.003 &&
          Math.abs(axis.velocity) < 0.08
        ) {
          axis.value = goal;
          axis.velocity = 0;
        } else moving = true;
        if (axis.value !== value)
          el.style.setProperty(
            property,
            axis.value.toFixed(4) + (property === '--tilt' ? 'deg' : 'px')
          );
      }
      if (moving) frame = requestAnimationFrame(update);
    }
    function stopGaze(asleep = false) {
      cancelAnimationFrame(frame);
      frame = 0;
      tracking = false;
      for (const axis of gaze) {
        axis.value = axis.goal = axis.property === '--look-y' ? 1 : 0;
        axis.velocity = 0;
        el.style.removeProperty(axis.property);
        if (asleep && axis.property === '--tilt') {
          axis.value = axis.goal = -4;
          el.style.setProperty('--tilt', '-4deg');
        }
      }
    }
    function aim(dx = 0, dy = 1, tilt = 0) {
      if (!allowed()) return;
      gaze[0].goal = dx;
      gaze[1].goal = dy;
      gaze[2].goal = tilt;
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(update);
      }
    }
    const motion = createCatMotion(el, mq, () => aim());
    function clear() {
      clearTimeout(nap);
      clearTimeout(lookTimer);
      pending = false;
      returning = false;
      tracking = false;
      el.removeAttribute('data-curious');
    }
    function sleep() {
      clear();
      motion.stop();
      el.setAttribute('data-asleep', '');
      aim(0, 1, -4);
    }
    function schedule(delay = home() ? 2800 : 16000) {
      clearTimeout(nap);
      nap = window.setTimeout(sleep, delay);
    }
    function awake() {
      if (el.hasAttribute('data-asleep')) {
        el.removeAttribute('data-asleep');
        motion.reset();
      }
      motion.wake();
      schedule();
    }
    function watch() {
      if (returning) {
        clear();
        motion.reset();
      }
      if (!allowed()) {
        el.removeAttribute('data-asleep');
        return;
      }
      awake();
      tracking = false;
      aim(2.65, -2.9, -5);
      el.setAttribute('data-curious', '');
      clearTimeout(lookTimer);
      lookTimer = window.setTimeout(() => {
        el.removeAttribute('data-curious');
        if (!tracking) aim(1.7, -1.65, -2);
      }, 1080);
    }
    function arrive(landed = false) {
      if (returning) return;
      clear();
      if (!allowed()) {
        sleep();
        return;
      }
      returning = true;
      el.removeAttribute('data-asleep');
      motion.stop();
      aim(1, -1);
      // Ignore hover and repeated taps until the return gesture has finished.

      pending = true;
      if (landed) settled();
    }
    function settled() {
      if (!pending || !home() || !allowed()) return;
      pending = false;
      aim();
      motion.slowBlink();
      schedule(1410);
    }
    function reset() {
      clear();
      motion.stop();
      stopGaze(home());
      el.toggleAttribute('data-paused', document.hidden);
      el.toggleAttribute('data-asleep', home());
      if (allowed() && !home()) {
        motion.reset();
        watch();
      }
    }
    function follow(e: PointerEvent) {
      if (returning || !allowed() || e.pointerType === 'touch' || !e.isPrimary)
        return;
      // Use the fixed eye line in Curl's viewBox. Measuring the animated head
      // would feed its tilt and lift back into the next pointer sample.
      const box = el.getBoundingClientRect();
      const x = e.clientX - box.left - (box.width * 146) / 202;
      const y = e.clientY - box.top - (box.height * 50) / 98;
      const d = Math.hypot(x, y);
      if (home() && d >= 55 && el.hasAttribute('data-asleep')) return;
      if (!home() || d < 55) awake();
      tracking = true;
      const z = Math.hypot(x, y, 26);
      aim((3.3 * x) / z, (2.6 * y) / z, (4 * x) / z);
    }
    function notice(e: PointerEvent | FocusEvent) {
      if (
        returning ||
        !allowed() ||
        ('pointerType' in e && e.pointerType === 'touch')
      )
        return;
      awake();
      motion.approach();
      if (e.type === 'focus' && target.matches(':focus-visible')) {
        tracking = false;
        aim(0, -1, 2);
      }
    }
    function leave() {
      tracking = false;
      motion.leave();
      if (!returning && allowed() && !el.hasAttribute('data-asleep')) aim();
    }
    target.addEventListener('pointerenter', notice, { signal });
    target.addEventListener('focus', notice, { signal });
    target.addEventListener('pointerleave', motion.leave, { signal });
    document.documentElement.addEventListener('pointerleave', leave, {
      signal,
    });
    window.addEventListener('blur', leave, { signal });
    window.addEventListener('pointermove', follow, { signal, passive: true });
    document.addEventListener('visibilitychange', reset, { signal });
    mq.addEventListener('change', reset, { signal });
    if (process.env.NODE_ENV === 'development' && debug) {
      debug.current.curl = {
        sleep,
        wake() {
          clear();
          awake();
          aim();
        },
        blink() {
          clear();
          motion.stop();
          awake();
          motion.slowBlink();
        },
        reset,
      };
    }
    events.current = { watch, arrive, settled };
    reset();
    return () => {
      if (debug) delete debug.current.curl;
      events.current = null;
      cleanup.abort();
      clear();
      motion.stop();
      stopGaze();
    };
  }, [debug]);
  useLayoutEffect(() => {
    if (prior.current !== selectedId) {
      prior.current = selectedId;
      if (atHome) events.current?.arrive();
      else events.current?.watch();
    } else if (pace !== 'idle' && !atHome) events.current?.watch();
  }, [selectedId, atHome, pace]);
  useLayoutEffect(() => {
    if (lastArrival.current === homeArrival) return;
    lastArrival.current = homeArrival;
    if (atHome) events.current?.settled();
  }, [homeArrival, atHome]);
  return (
    <button
      ref={button}
      className={styles.keeper}
      type="button"
      data-home={atHome}
      aria-label={
        atHome ? `Home in ${current.city}` : `Back to ${current.city}`
      }
      onTouchStart={(event) => {
        scrollTap.current =
          pace !== 'idle' && event.touches.length === 1
            ? event.timeStamp
            : null;
      }}
      onTouchMove={() => {
        scrollTap.current = null;
      }}
      onTouchCancel={() => {
        scrollTap.current = null;
      }}
      onTouchEnd={(event) => {
        // A tap that stops native scrolling may finish without a click.
        // Handle just that tap on release and suppress a duplicate click.
        const start = scrollTap.current;
        scrollTap.current = null;
        if (
          start === null ||
          event.timeStamp - start > 500 ||
          event.touches.length ||
          !event.cancelable
        )
          return;
        const { clientX, clientY } = event.changedTouches[0];
        const target = event.currentTarget;
        if (!target.contains(document.elementFromPoint(clientX, clientY)))
          return;
        event.preventDefault();
        target.click();
      }}
      onClick={() => {
        if (atHome) events.current?.arrive(true);
        onReturn();
      }}
    >
      <span className={styles.perch}>
        <span
          ref={ref}
          data-keeper=""
          className={`${styles.faceSpot} ${homeStyles.companion}`}
          aria-hidden="true"
        >
          <Curl />
        </span>
        {current.city}
      </span>
    </button>
  );
}
