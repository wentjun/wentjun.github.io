import { soft } from './lighting';

export type CatBody = {
  play: (action: 'flick' | 'hunt' | 'nap' | 'wake' | 'arrival') => void;
  stop: () => void;
  night: () => boolean;
};

type Gesture =
  | 'hunt'
  | 'ear'
  | 'tail'
  | 'shift'
  | 'notice'
  | 'pet'
  | 'quick'
  | 'slow'
  | 'switch'
  | 'rise';
type Timer =
  | 'curious'
  | 'end'
  | 'open'
  | 'blink'
  | 'sleep'
  | 'idle'
  | 'return'
  | 'relax'
  | 'follow'
  | 'linger'
  | 'attention'
  | 'lift';

function parts(cat: HTMLElement) {
  const head = cat.querySelector<SVGGElement>('[data-head]');
  const ears = cat.querySelectorAll<SVGPathElement>('[data-ear]');
  const tail = cat.querySelector<SVGPathElement>('[data-tail]');
  return { head, ears, tail };
}

export function createCatMotion(
  cat: HTMLElement,
  reduced: MediaQueryList,
  restGaze: () => void,
  body?: CatBody
) {
  const { head, ears, tail } = parts(cat);
  const original = tail?.getAttribute('d') ?? '';
  let current: Gesture | undefined;
  let frame = 0,
    right = false;
  let lastPet = -Infinity,
    restUntil = 0;
  let sleepAt = 0;
  const timers = new Map<Timer, number>();
  const awake = () => !cat.hasAttribute('data-asleep');
  const active = () => !document.hidden && !reduced.matches;
  const attr = (key: string, value: boolean) =>
    cat.toggleAttribute(`data-${key}`, value);

  function cancel(key: Timer) {
    clearTimeout(timers.get(key));
    timers.delete(key);
  }
  function after(key: Timer, delay: number, fn: () => void) {
    cancel(key);
    if (!active()) return;
    if (process.env.NODE_ENV === 'development' && key === 'sleep')
      sleepAt = performance.now() + delay;
    timers.set(
      key,
      window.setTimeout(() => {
        timers.delete(key);
        if (active()) fn();
      }, delay)
    );
  }

  // Only one gesture owns the head, eyes and tail at a time.
  function finish() {
    cancel('end');
    cancel('open');
    cancelAnimationFrame(frame);
    if (current === 'ear')
      for (const ear of ears) ear.style.removeProperty('rotate');
    if (current === 'tail') tail?.setAttribute('d', original);
    head?.style.removeProperty('translate');
    head?.style.removeProperty('rotate');
    for (const key of ['blink', 'slow', 'switch', 'opening', 'rising', 'pet'])
      attr(key, false);
    current = undefined;
  }
  function start(name: Gesture, length: number) {
    finish();
    current = name;
    after('end', length, finish);
  }
  function motion(
    duration: number,
    keys: [number, number][],
    draw: (at: (delay?: number) => number) => void
  ) {
    const t0 = performance.now();
    function tick(now: number) {
      const t = Math.min(1, (now - t0) / duration);
      draw((delay = 0) => {
        const u = Math.max(0, (t - delay) / (1 - delay));
        let i = 1;
        while (i < keys.length - 1 && keys[i][0] < u) i++;
        const [a, x] = keys[i - 1],
          [b, y] = keys[i];
        return x + (y - x) * soft((u - a) / (b - a));
      });
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  function openEyes(slow: boolean) {
    attr('opening', slow);
    attr('slow', false);
    attr('blink', false);
  }
  function closeEyes(hold: number, slow = false) {
    attr('slow', slow);
    attr('blink', true);
    after('open', hold, () => openEyes(slow));
  }
  function blink(name: 'slow' | 'quick' | 'switch') {
    start(name, name === 'switch' ? 480 : name === 'slow' ? 945 : 350);
    attr('switch', name === 'switch');
    closeEyes(
      name === 'switch' ? 210 : name === 'slow' ? 490 : 160,
      name === 'slow'
    );
  }
  function twitch() {
    if (ears.length !== 2) return;
    start('ear', 475);
    right = !right;
    const target = ears[right ? 1 : 0];
    const degree = (right ? 1 : -1) * (10 + Math.random() * 4);
    motion(
      460,
      [
        [0, 0],
        [0.22, 1],
        [0.58, 0.28],
        [0.69, 0.36],
        [1, 0],
      ],
      (at) => {
        target.style.rotate = `${degree * at()}deg`;
      }
    );
  }
  function flick() {
    if (body) {
      start('tail', 1480);
      body.play('flick');
      return;
    }
    start('tail', 1150);
    // Move the tip slightly later than the bend. Keep the root anchored.
    motion(
      1120,
      [
        [0, 0],
        [0.32, 1],
        [0.72, -0.17],
        [1, 0],
      ],
      (at) => {
        const bend = at(),
          tip = at(0.11);
        tail?.setAttribute(
          'd',
          `M100 90C132 90 174 83 174 54C174 ${24 - 4 * bend} ${125 - 5 * bend} ${23 - 7 * bend} ${132 - 10 * tip} ${52 - 12 * tip}`
        );
      }
    );
  }
  function shift() {
    if (!head) return;
    start('shift', 1950);
    motion(
      1920,
      [
        [0, 0],
        [0.35, 1],
        [0.54, 1],
        [1, 0],
      ],
      (at) => {
        const v = at();
        head.style.translate = `${-2.5 * v}px ${2.8 * v}px`;
        head.style.rotate = `${-3.7 * v}deg`;
      }
    );
  }
  let response = 'eyes';
  let tip: Animation | undefined;
  function pet(direction: number, touch = false) {
    if (!head) return;
    const now = performance.now();
    if (
      !active() ||
      !awake() ||
      current === 'rise' ||
      now - lastPet < 1420 ||
      now < restUntil
    )
      return;
    if (body) {
      body.stop();
      curious();
    }
    const repeat = now - lastPet <= 8500;
    if (repeat) restUntil = now + 11500;
    lastPet = now;
    cancel('follow');
    leave();
    const hold =
      touch && (process.env.NODE_ENV !== 'development' || response === 'eyes');
    start('pet', hold ? 1450 : 1350);
    attr('pet', true);
    closeEyes(hold ? 1000 : 660, true);
    const strength = repeat ? 0.66 : 1;
    motion(
      1310,
      [
        [0, 0],
        [0.3, 1],
        [0.48, 0.96],
        [0.72, 0.43],
        [1, 0],
      ],
      (at) => {
        const f = at() * strength;
        head.style.translate = `${direction * f * 2.8}px ${-0.65 * f}px`;
        head.style.rotate = `${direction * at(0.055) * 7.4 * strength}deg`;
      }
    );
    if (!touch) return;
    // Only the finger that started this pet can shorten its blink. A
    // cancelled touch still opens the eyes after the one-second cap.
    return () => {
      if (current !== 'pet' || !active() || lastPet !== now) return;
      if (hold && timers.has('open')) {
        const elapsed = performance.now() - now;
        const reopenAt = Math.min(1000, Math.max(660, elapsed + 300));
        after('open', reopenAt - elapsed, () => openEyes(true));
      }
      if (process.env.NODE_ENV === 'development') {
        if (response === 'tail' && tail) {
          const rest = `path("${original}")`;
          tip = tail.animate(
            [
              { d: rest },
              {
                d: 'path("M100 90C132 90 174 83 174 54C174 22 122 19 125 44")',
                offset: 0.36,
              },
              { d: rest },
            ],
            { duration: 590, easing: 'ease-in-out' }
          );
        }
      }
    };
  }
  function leave() {
    cancel('attention');
    cancel('linger');
  }
  function approach() {
    if (!head) return;
    after('attention', 85, () => {
      if (current || !awake() || performance.now() < restUntil) return;
      start('notice', 980);
      motion(
        950,
        [
          [0, 0],
          [0.29, 1],
          [0.57, 1],
          [1, 0],
        ],
        (at) => {
          head.style.translate = `0px ${-2.8 * at()}px`;
        }
      );
    });
  }
  function linger() {
    after('linger', 1900 + Math.random() * 650, () => {
      const now = performance.now();
      if (!current && awake() && now >= restUntil && now - lastPet >= 3500)
        blink('slow');
    });
  }
  function nextBlink(delay = 4160 + Math.random() * 5500) {
    after('blink', delay, () => {
      if (!current) blink(Math.random() < 0.24 ? 'slow' : 'quick');
      nextBlink();
    });
  }
  const gestures = [twitch, flick, shift, () => blink('slow')];
  let previous: (typeof gestures)[number] | undefined;
  function idle(first = false) {
    after(
      'idle',
      first ? 5500 + Math.random() * 3500 : 9400 + Math.random() * 9500,
      () => {
        if (!current && !cat.matches(':hover,:focus-visible')) {
          const choices = gestures.filter((fn) => fn !== previous);
          previous = choices[Math.floor(Math.random() * choices.length)];
          previous();
        }
        idle();
      }
    );
  }
  // The atlas cat can investigate its pin without delaying its nap.
  function curious(delay = 9000 + Math.random() * 4000) {
    if (!body || !awake()) return;
    after('curious', delay, () => {
      if (current || performance.now() < restUntil) {
        curious(800);
        return;
      }
      start('hunt', 2010);
      body.play('hunt');
      curious(18000 + Math.random() * 6000);
    });
  }
  function nap() {
    if (current) {
      after('sleep', 2100, nap);
      return;
    }
    cancel('curious');
    cancel('blink');
    cancel('idle');
    leave();
    restGaze();
    attr('asleep', true);
    body?.play('nap');
  }
  function wake() {
    if (!active()) return;
    cancel('return');
    if (!awake()) {
      attr('asleep', false);
      start('rise', 900);
      body?.play('wake');
      curious();
      attr('rising', true);
      nextBlink(5000);
      idle(true);
    }
    after(
      'sleep',
      (body?.night() ?? cat.getAttribute('aria-pressed') === 'true')
        ? 18000
        : 45000,
      nap
    );
  }
  function stop() {
    for (const id of timers.values()) clearTimeout(id);
    timers.clear();
    body?.stop();
    finish();
    restGaze();
  }
  function reset() {
    stop();
    if (reduced.matches) attr('asleep', false);
    if (!active()) return;
    if (!awake()) {
      if (Math.random() < 0.55)
        after('return', 540, () => {
          wake();
          cat.style.setProperty('--look-y', '-1.9px');
          after('relax', 1150, restGaze);
        });
      return;
    }
    nextBlink(3600);
    idle(true);
    wake();
    curious();
  }
  function flash() {
    if (!active() || !awake() || (current && current !== 'notice')) return;
    blink('switch');
    nextBlink();
  }
  function focus() {
    if (!active() || current || !awake()) return;
    twitch();
    after('follow', 575, () => {
      if (!current && awake() && cat.matches(':focus-visible')) flick();
    });
  }
  function breeze() {
    if (
      !active() ||
      current ||
      !awake() ||
      cat.matches(':hover,:focus-visible')
    )
      return false;
    twitch();
    return true;
  }
  const api = {
    pet,
    approach,
    linger,
    leave,
    wake,
    reset,
    stop,
    flash,
    focus,
    breeze,
    track: () => {
      cancel('relax');
      if (body) curious();
    },
  };

  if (process.env.NODE_ENV === 'development') {
    return {
      ...api,
      debugMotion: {
        setResponse(value: string) {
          response = value;
          cancel('lift');
          tip?.cancel();
          lastPet = -Infinity;
          restUntil = 0;
          if (current === 'pet') finish();
        },
        read() {
          const now = performance.now();
          return {
            action: !awake() ? 'asleep' : (current ?? 'idle'),
            sleepIn:
              active() && timers.has('sleep')
                ? Math.max(0, sleepAt - now)
                : null,
            interest:
              now < restUntil
                ? 'resting'
                : now - lastPet <= 8500
                  ? 'gentle'
                  : 'ready',
            restIn: Math.max(0, restUntil - now),
            canPet: now >= restUntil && now - lastPet >= 1420,
          };
        },
        reset() {
          restUntil = 0;
          lastPet = -Infinity;
          previous = undefined;
          attr('asleep', false);
          reset();
        },
        play(
          action:
            | 'Nap'
            | 'Wake'
            | 'Blink'
            | 'Slow blink'
            | 'Ear'
            | 'Tail'
            | 'Shift'
            | 'Pet'
        ) {
          if (!active()) return;
          if (action === 'Wake') {
            wake();
            return;
          }
          leave();
          cancel('follow');
          cancel('return');
          finish();
          if (action === 'Nap') {
            nap();
            return;
          }
          if (!awake()) {
            attr('asleep', false);
            idle(true);
          }
          wake();
          nextBlink();
          switch (action) {
            case 'Blink':
              blink('quick');
              break;
            case 'Slow blink':
              blink('slow');
              break;
            case 'Ear':
              twitch();
              break;
            case 'Tail':
              flick();
              break;
            case 'Shift':
              shift();
              break;
            case 'Pet': {
              const lift = pet(1, true);
              if (lift) after('lift', 600, lift);
              break;
            }
          }
        },
      },
    };
  }
  return api;
}
