import { type RefObject, useLayoutEffect, useRef, useState } from 'react';
import type { Journey } from './journeys';
import { formatMonth } from './places';
import { clamp, type View } from './travel-camera';
import styles from './whereabouts.module.css';

// The journal is the source of truth. Only repeat information lost to a fade
// or hidden by a date range. Changes here never reframe the map.
export default function MapCaption({
  view,
  compact,
  listRef,
  journey,
}: {
  view: View;
  compact: boolean;
  listRef: RefObject<HTMLElement | null>;
  journey?: Journey;
}) {
  const { id, city } = view.selected;
  const visit = journey?.items.find((item) => item.id === id);
  const [caption, setCaption] = useState<'city' | 'date' | null>(null);
  useLayoutEffect(() => {
    const list = listRef.current;
    const stop = list?.querySelector(`[data-stop="${CSS.escape(id)}"]`);
    if (!stop || !list) return;
    const date = stop.closest('[data-entry]')?.querySelector('time');
    const range = journey?.firstMonth !== journey?.lastMonth;
    let observer: IntersectionObserver;
    const measure = () => {
      observer?.disconnect();
      const css = getComputedStyle(list);
      const top = parseFloat(css.getPropertyValue('--fade-top'));
      const bottom = parseFloat(css.getPropertyValue('--fade-bottom'));
      const update = () => {
        const box = list.getBoundingClientRect();
        const outside = (el: Element) => {
          const rect = el.getBoundingClientRect();
          return rect.top < box.top + top || rect.bottom > box.bottom - bottom;
        };
        setCaption(
          outside(stop)
            ? 'city'
            : range || (date && outside(date))
              ? 'date'
              : null
        );
      };
      update();
      observer = new IntersectionObserver(update, {
        root: list,
        rootMargin: `-${top}px 0px -${bottom}px 0px`,
        threshold: 1,
      });
      observer.observe(stop);
      if (date) observer.observe(date);
    };
    const resize = new ResizeObserver(measure);
    resize.observe(list, { box: 'border-box' });
    measure();
    return () => {
      resize.disconnect();
      observer.disconnect();
    };
  }, [journey, listRef, id]);

  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const label = ref.current;
    const wrapper = label?.closest('[data-travel-map]');
    const brand = label?.closest('[data-atlas]')?.querySelector('header a');
    const entry = listRef.current?.querySelector('[data-entry]');
    if (!label || !wrapper || !brand || !entry) return;
    const {
      w,
      h,
      goal: { x, y },
      pins,
    } = view;
    const place = () => {
      // The map extends beneath the journal's padding in landscape. Keep
      // text clear of the actual reading column, even at large font sizes.
      const map = wrapper.getBoundingClientRect();
      const inset = compact
        ? 0
        : Math.max(0, entry.getBoundingClientRect().right - map.left);
      label.style.setProperty('--reading-inset', `${inset}px`);
      const width = label.offsetWidth,
        height = label.offsetHeight;
      const link = brand.getBoundingClientRect();
      // Prefer the space directly below the ring, then try the other sides.
      const possible = [
        [x - width / 2, y + 21],
        [x - width / 2, y - height - 21],
        [x + 22, y - height / 2],
        [x - width - 22, y - height / 2],
        [x - width + 10, y + 21],
        [x - 10, y + 21],
        [x - width + 10, y - height - 21],
        [x - 10, y - height - 21],
      ];
      // On the smallest phones, the home link can just graze a side label.
      // Try shifting its baseline slightly before detaching it from the ring.
      const clearTop = link.bottom + 4 - map.top;
      if (caption === 'city' && Math.abs(clearTop - y) < height)
        possible.push([x - width - 22, clearTop], [x + 22, clearTop]);
      const nearby = possible.length;
      // On wide text settings, the only clear spot may be a little
      // farther from the ring than the eight neighbouring positions.
      for (const gap of [42, 64, 86]) {
        for (const left of [x - width / 2, x - width, x])
          possible.push([left, y + gap], [left, y - height - gap]);
      }
      let best = Infinity;
      for (const [index, [u, v]] of possible.entries()) {
        const left = clamp(u, inset + 6, w - width - 6),
          top = clamp(v, 5, h - height - 5);
        let score = Math.abs(u - left) + Math.abs(v - top);
        if (top + map.top < link.bottom) score += 100;
        if (index >= nearby) score += 24 + index;
        if (left + map.left < link.right + 6 && top + map.top < link.bottom + 4)
          score += 20000;
        for (const pin of pins) {
          if (pin.opacity === 0) continue;
          const gap = Math.hypot(
            pin.x - clamp(pin.x, left, left + width),
            pin.y - clamp(pin.y, top, top + height)
          );
          if (pin.active && gap < 18) score += 10000;
          // Keep the city close to its own ring. A narrow gap to another
          // dot is preferable to a caption beside a different coastline.
          else if (!pin.active && gap < 9)
            score += caption === 'city' && gap >= 5 ? 8 : 200;
        }
        if (score < best) {
          best = score;
          label.style.left = `${left}px`;
          label.style.top = `${top}px`;
        }
        if (!best) break;
      }
    };
    place();
    const resize = new ResizeObserver(place);
    resize.observe(label);

    resize.observe(brand);
    return () => resize.disconnect();
  }, [view, caption, listRef, compact]);
  if (!caption) return null;
  return (
    <div className={styles.visitDate} data-map-caption="" ref={ref}>
      {caption === 'city' && <strong>{city}</strong>}
      {visit && (
        <>
          {caption === 'city' && ' · '}
          <time dateTime={visit.month}>{formatMonth(visit.month)}</time>
        </>
      )}
    </div>
  );
}
