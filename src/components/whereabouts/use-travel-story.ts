import { useLayoutEffect, useRef, useState } from 'react';
import type { Journey } from './journeys';
import type { Place } from './places';

type Pace = 'idle' | 'slow' | 'fast';

// The map and journal share a scrollport. Only the band between the two
// sticky spacers is readable, including for focus, captions and selection.
export function journalBounds(list: HTMLElement) {
  const top =
    list.querySelector<HTMLElement>('[data-journal-top]')?.offsetHeight ?? 0;
  const bottom =
    list.querySelector<HTMLElement>('[data-journal-bottom]')?.offsetHeight ?? 0;
  return { top, bottom, height: list.clientHeight - top - bottom };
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
    let bounds = journalBounds(list);
    let live = home.id;
    let prev = list.scrollTop,
      time = 0,
      velocity = 0,
      lastFast = -1000,
      direction = 0,
      timer = 0;
    let guard: { index: number | null; origin: number } | null = null;
    const readAt = () => Math.min(bounds.height * 0.31, 114);
    const start = (i: number) => nodes[i].offsetTop - bounds.top;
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
      const box = list.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      return (
        rect.bottom > box.top + bounds.top &&
        rect.top < box.bottom - bounds.bottom
      );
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
      const low = target.bottom - box.bottom + bounds.bottom + below,
        high = target.top - box.top - bounds.top - above;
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
              n >= 0 && bottom - start(n) + above + below <= bounds.height;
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
      quiet();
      const group = groups[rowOf(id) - 1];
      if (group && choices.get(group.id) !== id) {
        choices.set(group.id, id);
        setRemembered(new Map(choices));
      }
      set(id);
      if (id === home.id && list.scrollTop !== 0) {
        // Stop the journal's native momentum before returning to the top.
        const overflow = list.style.overflow;
        list.style.overflow = 'hidden';
        position(0, 0);
        list.style.overflow = overflow;
      } else reveal(id);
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
      if (velocity > (bounds.height < 500 ? 0.78 : 1.04) || Math.abs(dy) > 65)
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
        if (Math.abs(delta) < Math.min(48, Math.max(24, bounds.height * 0.085)))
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
      const top = rect.top - box.top - bounds.top - above,
        bottom = rect.bottom - box.bottom + bounds.bottom + below;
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
    document.addEventListener(
      'keydown',
      (event) => {
        const target = event.target;
        if (
          event.defaultPrevented ||
          event.isComposing ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          (event.shiftKey && event.key !== ' ') ||
          !(target instanceof HTMLElement) ||
          target.isContentEditable ||
          target.matches('input, textarea, select')
        )
          return;

        // Before the first Tab, keys reach the body instead of the atlas.
        // Leave the initial focus and all unrelated controls alone.
        const atStart = target === document.body;
        if (!atStart && !root.contains(target)) return;
        if (
          (atStart || target === list) &&
          (event.key === 'PageDown' ||
            event.key === 'PageUp' ||
            event.key === ' ')
        ) {
          event.preventDefault();
          const { above, below } = clearances();
          const step = Math.max(1, bounds.height - above - below);
          const up = event.key === 'PageUp' || event.shiftKey;
          list.scrollBy(0, up ? -step : step);
          return;
        }
        const entry = target.closest<HTMLElement>('[data-entry]');
        const visible = entry && inView(target);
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
      bounds = journalBounds(list);
      const end = nodes[nodes.length - 1];
      list.style.setProperty(
        '--tail',
        `${Math.max(20, bounds.height - readAt() - end.offsetHeight * 0.46)}px`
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
    for (const spacer of list.querySelectorAll(
      '[data-journal-top], [data-journal-bottom]'
    ))
      observer.observe(spacer);
    for (const node of nodes) observer.observe(node);
    document.fonts.ready.then(() => {
      if (!signal.aborted) measure();
    });
    window.addEventListener('blur', () => preview(null), { signal });
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) {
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
