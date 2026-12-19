import { useLayoutEffect, useRef, useState } from 'react';
import type { Journey } from './journeys';
import type { Place } from './places';

type Pace = 'idle' | 'slow' | 'fast';
const reducedMotion = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches;

function forwardGestures(
  root: HTMLElement,
  list: HTMLElement,
  signal: AbortSignal
) {
  let coast = 0;
  const interrupt = () => cancelAnimationFrame(coast);
  const onMap = (event: Event) =>
    event.target instanceof Element &&
    event.target.closest('[data-travel-map]');
  root.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY))
        return;
      interrupt();
      if (!onMap(event)) return;
      event.preventDefault();
      list.scrollTop +=
        event.deltaY *
        (event.deltaMode === 1
          ? 18
          : event.deltaMode === 2
            ? list.clientHeight
            : 1);
    },
    { passive: false, signal }
  );
  root.addEventListener('pointerdown', interrupt, { capture: true, signal });
  root.addEventListener('keydown', interrupt, { signal });

  let tracking: {
    x: number;
    y: number;
    at: number;
    drag: boolean;
    speed: number;
  } | null = null;
  root.addEventListener(
    'touchstart',
    (event) => {
      interrupt();
      const touch = event.touches[0];
      tracking =
        onMap(event) && event.touches.length === 1
          ? {
              x: touch.clientX,
              y: touch.clientY,
              at: performance.now(),
              drag: false,
              speed: 0,
            }
          : null;
    },
    { passive: true, signal }
  );
  root.addEventListener(
    'touchmove',
    (event) => {
      if (!tracking || event.touches.length !== 1) {
        tracking = null;
        return;
      }
      const touch = event.touches[0],
        dy = tracking.y - touch.clientY,
        dx = tracking.x - touch.clientX;
      if (!tracking.drag) {
        if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 7) {
          tracking = null;
          return;
        }
        if (Math.abs(dy) < 6) return;
        tracking.drag = true;
      }
      if (event.cancelable) event.preventDefault();
      const now = performance.now();
      tracking.speed =
        0.36 * tracking.speed + (0.64 * dy) / Math.max(12, now - tracking.at);
      tracking.y = touch.clientY;
      tracking.at = now;
      list.scrollTop += dy;
    },
    { passive: false, signal }
  );
  root.addEventListener(
    'touchcancel',
    () => {
      tracking = null;
    },
    { signal }
  );
  root.addEventListener(
    'touchend',
    () => {
      if (!tracking) return;
      const { at, drag } = tracking;
      let speed = tracking.speed;
      tracking = null;
      if (reducedMotion() || !drag || performance.now() - at > 100) return;
      let last = performance.now();
      function glide(now: number) {
        if (reducedMotion()) return;
        const dt = Math.min(36, now - last);
        last = now;
        const y = list.scrollTop;
        list.scrollTop += speed * dt;
        speed *= Math.exp(-dt / 160);
        if (Math.abs(speed) > 0.055 && list.scrollTop !== y)
          coast = requestAnimationFrame(glide);
      }
      coast = requestAnimationFrame(glide);
    },
    { signal }
  );
  return interrupt;
}

export function useTravelStory(groups: readonly Journey[], home: Place) {
  const [selectedId, setSelectedId] = useState(home.id);
  const [previewId, preview] = useState<string | null>(null);
  const [pace, setPace] = useState<Pace>('idle');
  const [remembered, setRemembered] = useState<ReadonlyMap<string, string>>(
    new Map()
  );
  const listRef = useRef<HTMLElement>(null);
  const api = useRef<{
    select: (id: string) => void;
    selectJourney: (id: string) => void;
  }>(null);

  useLayoutEffect(() => {
    const panel = listRef.current;
    const root = panel?.closest<HTMLElement>('[data-atlas]');
    if (!panel || !root) return;
    const list = panel;
    const nodes = Array.from(
      list.querySelectorAll<HTMLElement>('[data-entry]')
    );
    const ids = [
      home.id,
      ...groups.flatMap((group) => group.items.map((v) => v.id)),
    ];
    const rowOf = (id: string) =>
      groups.findIndex((group) => group.items.some((v) => v.id === id)) + 1;
    const choices = new Map<string, string>();
    const recall = (i: number) =>
      i === 0
        ? home.id
        : (choices.get(groups[i - 1].id) ?? groups[i - 1].defaultId);
    const controller = new AbortController();
    const { signal } = controller;
    const interrupt = forwardGestures(root, list, signal);
    let live = home.id;
    let prev = list.scrollTop,
      time = 0,
      velocity = 0,
      lastFast = -1000,
      direction = 0,
      timer = 0;
    let guard: { index: number | null; origin: number } | null = null;
    const readAt = () => Math.min(list.clientHeight * 0.31, 114);
    const start = (i: number) => nodes[i].offsetTop;
    const clearances = () => {
      const style = getComputedStyle(list);
      return {
        above: parseFloat(style.getPropertyValue('--fade-top')) + 5,
        below: parseFloat(style.getPropertyValue('--fade-bottom')) + 5,
      };
    };
    function set(id: string) {
      preview(null);
      live = id;
      setSelectedId(id);
    }
    function quiet() {
      clearTimeout(timer);
      setPace('idle');
      velocity = direction = 0;
      lastFast = -1000;
    }
    // ResizeObserver sees the new layout. Remember which keyboard target
    // was on screen before reflow, including during independent Tab moves.
    let visibleFocus: HTMLElement | null = null;
    function inView(target: HTMLElement) {
      const bounds = list.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      return rect.bottom > bounds.top && rect.top < bounds.bottom;
    }
    function trackFocus() {
      const focused = document.activeElement;
      visibleFocus =
        focused instanceof HTMLElement &&
        list.contains(focused) &&
        focused.matches('button:focus-visible') &&
        inView(focused)
          ? focused
          : null;
    }
    function position(y: number, index: number) {
      list.scrollTop = y;
      prev = list.scrollTop;
      guard = { index, origin: prev };
      trackFocus();
    }
    function button(id: string) {
      return list.querySelector<HTMLButtonElement>(
        `[data-stop="${CSS.escape(id)}"]`
      );
    }
    function reveal(id: string) {
      const i = rowOf(id),
        node = nodes[i];
      const box = list.getBoundingClientRect(),
        target = (button(id) ?? node).getBoundingClientRect();
      const { above, below } = clearances();
      const low = target.bottom - box.bottom + below,
        high = target.top - box.top - above;
      let y = list.scrollTop;
      if (i === 0) y = 0;
      else if (high < 0 || low > 0) {
        // Include the heading when arriving in a new journey. Within a
        // long one, move only as far as needed to uncover this line.
        const rowTop = start(i) - above;
        if (rowTop < y && start(i) + node.offsetHeight > y)
          y += high < 0 ? high : low;
        else {
          y = Math.max(rowTop, y + low);
          if (i === nodes.length - 1) {
            const bottom = start(i) + node.offsetHeight;
            for (
              let n = i - 1;
              n >= 0 && bottom - start(n) + above + below <= list.clientHeight;
              n--
            )
              y = start(n) - above;
          }
        }
      }
      position(y, i);
    }
    function select(id: string) {
      if (!ids.includes(id)) return;
      interrupt();
      quiet();
      const group = groups[rowOf(id) - 1];
      if (group && choices.get(group.id) !== id) {
        choices.set(group.id, id);
        setRemembered(new Map(choices));
      }
      set(id);
      reveal(id);
    }
    function readingIndex(y: number) {
      if (nodes.length === 1 || y <= Math.min(20, nodes[0].offsetHeight * 0.28))
        return 0;
      const focus = y + readAt();
      let index = 1;
      while (index < nodes.length - 1 && start(index + 1) <= focus) index++;
      return index;
    }
    // Read the static journal before controls replace the inline dates.
    // The scrollable tail for reaching the last journey isn't in place yet.
    if (prev > 0) set(recall(readingIndex(prev)));
    function read() {
      const y = list.scrollTop,
        dy = y - prev;
      if (Math.abs(dy) < 0.2) return;
      trackFocus();
      preview(null);
      const now = performance.now(),
        dt = Math.min(75, Math.max(10, now - time));
      velocity =
        now - time > 105
          ? Math.abs(dy) / dt
          : 0.52 * velocity + (0.48 * Math.abs(dy)) / dt;
      prev = y;
      time = now;
      if (
        velocity > (list.clientHeight < 500 ? 0.78 : 1.04) ||
        Math.abs(dy) > 65
      )
        lastFast = now;
      if (direction && direction !== Math.sign(dy) && now - lastFast < 220)
        lastFast = now;
      direction = Math.sign(dy);
      setPace(now - lastFast < 155 ? 'fast' : 'slow');
      clearTimeout(timer);
      timer = window.setTimeout(quiet, 155);
      const index =
        y + list.clientHeight >= list.scrollHeight - 2
          ? nodes.length - 1
          : readingIndex(y);
      if (guard) {
        const delta = y - guard.origin;
        // Ignore trackpad residue following an explicit choice. A deliberate
        // scroll must cross into a journey in the direction of travel.
        if (
          Math.abs(delta) <
          Math.min(48, Math.max(24, list.clientHeight * 0.085))
        )
          return;
        if (
          guard.index !== null &&
          ((delta > 0 && index < guard.index) ||
            (delta < 0 && index > guard.index))
        )
          return;
        guard = null;
      }
      if (index !== rowOf(live)) set(recall(index));
    }
    list.addEventListener('scroll', read, { passive: true, signal });
    function uncover(target: HTMLElement) {
      const box = list.getBoundingClientRect(),
        rect = target.getBoundingClientRect();
      const { above, below } = clearances();
      const top = rect.top - box.top - above,
        bottom = rect.bottom - box.bottom + below;
      position(
        list.scrollTop + (top < 0 ? top : Math.max(0, Math.min(top, bottom))),
        rowOf(live)
      );
      // After Tab leaves the selected city behind, allow either direction.
      // Keep the distance threshold for WebKit's small post-focus scroll.
      const selected = button(live);
      if (guard && selected && !inView(selected)) guard.index = null;
    }
    list.addEventListener(
      'focusin',
      (event) => {
        // Native Tab may scroll before focusin or stop inside the fade.
        if (
          event.target instanceof HTMLElement &&
          event.target.matches('button:focus-visible')
        )
          uncover(event.target);
      },
      { signal }
    );
    root.addEventListener(
      'keydown',
      (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const target =
          event.target instanceof HTMLElement ? event.target : null;
        const entry = target?.closest<HTMLElement>('[data-entry]');
        const visible = entry && target && inView(target);
        let next: string | undefined;
        switch (event.key) {
          case 'Home':
            next = home.id;
            break;
          case 'End':
            next = ids.at(-1);
            break;
          case 'ArrowUp':
          case 'ArrowDown': {
            const i =
              (visible ? nodes.indexOf(entry) : rowOf(live)) +
              (event.key === 'ArrowUp' ? -1 : 1);
            if (nodes[i]) next = recall(i);
            break;
          }
          case 'ArrowLeft':
          case 'ArrowRight': {
            const right = event.key === 'ArrowRight';
            if (visible && target.matches('[data-trip] h2 button')) {
              // A journey heading sits just before its first stop in reading order.
              const first = groups[nodes.indexOf(entry) - 1].items[0].id;
              next = right ? first : ids[ids.indexOf(first) - 1];
            } else {
              const origin = (visible && target.dataset.stop) || live;
              next = ids[ids.indexOf(origin) + (right ? 1 : -1)];
            }
            break;
          }
          default:
            return;
        }
        event.preventDefault();
        if (next) {
          select(next);
          button(next)?.focus({ preventScroll: true });
        }
      },
      { signal }
    );

    function measure() {
      const end = nodes[nodes.length - 1];
      list.style.setProperty(
        '--tail',
        Math.max(20, list.clientHeight - readAt() - end.offsetHeight * 0.46) +
          'px'
      );
      if (
        visibleFocus &&
        visibleFocus === document.activeElement &&
        visibleFocus.matches(':focus-visible') &&
        visibleFocus.dataset.stop !== live
      )
        uncover(visibleFocus);
      else reveal(live);
    }
    const observer = new ResizeObserver(measure);
    // The tail changes padding during reflow. Observe the viewport so
    // resizing that padding does not feed back into the same observer.
    observer.observe(list, { box: 'border-box' });
    for (const node of nodes) observer.observe(node);
    document.fonts.ready.then(() => {
      if (!signal.aborted) measure();
    });
    window.addEventListener('blur', () => preview(null), { signal });
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) {
          interrupt();
          quiet();
        }
      },
      { signal }
    );
    api.current = {
      select,
      selectJourney(id) {
        const i = groups.findIndex((group) => group.id === id);
        if (i !== -1) select(recall(i + 1));
      },
    };
    return () => {
      controller.abort();
      observer.disconnect();
      interrupt();
      clearTimeout(timer);
      api.current = null;
    };
  }, [groups, home]);

  return {
    selectedId,
    previewId: previewId === selectedId ? null : previewId,
    pace,
    listRef,
    preview,
    remembered,
    select: (id: string) => api.current?.select(id),
    selectJourney: (id: string) => api.current?.selectJourney(id),
  };
}
