import { useEffect, useRef, useState } from 'react';
import { currentLocation } from './places';

function readableTop(list: HTMLElement) {
  return parseFloat(getComputedStyle(list).scrollPaddingTop);
}

export default function useTravelStory() {
  const [selectedId, setSelectedId] = useState(currentLocation.id);
  const [hasMoreBelow, setHasMoreBelow] = useState(true);
  const selectedRef = useRef(currentLocation.id);
  const lastScroll = useRef(0);
  const historyRef = useRef<HTMLElement>(null);
  const mapScrollRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const map = mapScrollRef.current;
    const list = historyRef.current;
    if (!map || !list) return;

    const onWheel = (event: WheelEvent) => {
      // Preserve browser pinch-to-zoom and horizontal gestures.
      if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY))
        return;
      event.preventDefault();
      const unit =
        event.deltaMode === 1
          ? 20
          : event.deltaMode === 2
            ? list.clientHeight
            : 1;
      list.scrollBy({ top: event.deltaY * unit, behavior: 'instant' });
    };
    let touch: { x: number; y: number; scrolling: boolean } | null = null;
    const onTouchStart = (event: TouchEvent) => {
      touch =
        event.touches.length === 1
          ? {
              x: event.touches[0].clientX,
              y: event.touches[0].clientY,
              scrolling: false,
            }
          : null;
    };
    const onTouchMove = (event: TouchEvent) => {
      if (!touch || event.touches.length !== 1) {
        touch = null;
        return;
      }
      const next = event.touches[0];
      const delta = touch.y - next.clientY;
      if (!touch.scrolling) {
        // Decide once from the start point. A wobble during a horizontal
        // stroke must not turn petting the cat into a change of destination.
        const dx = Math.abs(touch.x - next.clientX);
        if (Math.max(dx, Math.abs(delta)) <= 7) return;
        if (dx >= Math.abs(delta)) {
          touch = null;
          return;
        }
        touch.scrolling = true;
      }
      event.preventDefault();
      list.scrollBy({ top: delta, behavior: 'instant' });
      touch.y = next.clientY;
    };
    const onTouchEnd = () => {
      touch = null;
    };
    map.addEventListener('wheel', onWheel, { passive: false });
    map.addEventListener('touchstart', onTouchStart, { passive: true });
    map.addEventListener('touchmove', onTouchMove, { passive: false });
    map.addEventListener('touchend', onTouchEnd);
    map.addEventListener('touchcancel', onTouchEnd);
    return () => {
      map.removeEventListener('wheel', onWheel);
      map.removeEventListener('touchstart', onTouchStart);
      map.removeEventListener('touchmove', onTouchMove);
      map.removeEventListener('touchend', onTouchEnd);
      map.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  useEffect(() => {
    const list = historyRef.current;
    if (!list) return;
    let frame = 0;
    const rows = Array.from(list.querySelectorAll<HTMLElement>('[data-visit]'));
    let positions: { id: string; top: number; height: number }[] = [];
    let readableStart = 0;
    let layoutChanged = false;
    let width = list.clientWidth;
    let height = list.clientHeight;
    const updateBottomFade = () => {
      setHasMoreBelow(
        list.scrollTop + list.clientHeight < list.scrollHeight - 2
      );
    };
    const updateLayout = () => {
      const previousPositions = positions;
      const previousStart = readableStart;
      const listTop = list.getBoundingClientRect().top;
      const scrollTop = list.scrollTop;
      // Content-relative positions stay constant during scrolling.
      positions = rows.map((row) => {
        const bounds = row.getBoundingClientRect();
        return {
          id: row.dataset.visit ?? currentLocation.id,
          top: bounds.top - listTop + scrollTop,
          height: bounds.height,
        };
      });
      readableStart = readableTop(list);
      const lastRow = positions.at(-1);
      // Leave enough space to align the entire last row below the top fade.
      const tail = lastRow
        ? Math.max(0, list.clientHeight - readableStart - lastRow.height)
        : 0;
      // A larger pinned year changes the readable viewport even when the
      // history column itself has the same width and height.
      const resized =
        width !== list.clientWidth ||
        height !== list.clientHeight ||
        previousStart !== readableStart;
      width = list.clientWidth;
      height = list.clientHeight;
      // The browser can clamp scrollTop when the compact rows get shorter.
      const anchored =
        scrollTop === lastScroll.current ||
        (scrollTop < lastScroll.current &&
          scrollTop + height >= list.scrollHeight - 1);
      list.style.setProperty('--story-tail', `${tail}px`);
      // A height breakpoint or a wrapped bold label can move a row. Preserve
      // the visit on resize and keep explicitly aligned rows below the fade.
      // Don't snap a free scroll when the user stops between rows.
      const index = positions.findIndex(
        (row) => row.id === selectedRef.current
      );
      const previous = previousPositions[index];
      const chosen = positions[index];
      const aligned =
        previous && Math.abs(previous.top - scrollTop - previousStart) < 1;
      const moved =
        previous?.top !== chosen?.top ||
        previousStart !== readableStart ||
        scrollTop !== lastScroll.current;
      if (anchored && chosen && moved && (resized || aligned)) {
        list.scrollTop = Math.max(2, chosen.top - readableStart);
        lastScroll.current = list.scrollTop;
        layoutChanged = false;
        updateBottomFade();
        return;
      }
      updateBottomFade();
      // A scroll may have used the old cache before ResizeObserver ran.
      if (
        previousPositions.length > 0 &&
        (previousStart !== readableStart ||
          positions.some(
            (row, index) =>
              row.top !== previousPositions[index].top ||
              row.height !== previousPositions[index].height
          ))
      ) {
        layoutChanged = true;
        schedule();
      }
    };
    const followScroll = () => {
      frame = 0;
      if (width !== list.clientWidth || height !== list.clientHeight)
        updateLayout();
      updateBottomFade();
      if (list.scrollTop === lastScroll.current && !layoutChanged) return;
      layoutChanged = false;
      lastScroll.current = list.scrollTop;
      // Follow the first dot below the fade, even across a year break.
      const line = list.scrollTop + readableStart;
      const next =
        list.scrollTop <= 1
          ? currentLocation.id
          : (positions.find((row) => row.top + row.height / 2 >= line)?.id ??
            positions.at(-1)?.id ??
            currentLocation.id);
      if (next !== selectedRef.current) {
        selectedRef.current = next;
        setSelectedId(next);
      }
    };
    function schedule() {
      if (!frame) frame = requestAnimationFrame(followScroll);
    }
    list.addEventListener('scroll', schedule, { passive: true });
    const observer = new ResizeObserver(updateLayout);
    observer.observe(list);
    observer.observe(list.parentElement ?? list);
    for (const row of rows) observer.observe(row);
    for (const heading of list.querySelectorAll('h2'))
      observer.observe(heading);
    updateLayout();
    return () => {
      list.removeEventListener('scroll', schedule);
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  function selectPlace(id: string) {
    const list = historyRef.current;
    if (id === currentLocation.id) {
      list?.scrollTo({ top: 0, behavior: 'instant' });
    } else {
      const row = Array.from(
        list?.querySelectorAll<HTMLElement>('[data-visit]') ?? []
      ).find((entry) => entry.dataset.visit === id);
      if (row && list) {
        const bounds = row.getBoundingClientRect();
        list.scrollTo({
          top: Math.max(
            2,
            list.scrollTop +
              bounds.top -
              list.getBoundingClientRect().top -
              readableTop(list)
          ),
          behavior: 'instant',
        });
      }
    }
    // A click wins over any scroll event queued while its control came into view.
    lastScroll.current = historyRef.current?.scrollTop ?? 0;
    selectedRef.current = id;
    setSelectedId(id);
  }

  return {
    selectedId,
    selectPlace,
    historyRef,
    mapScrollRef,
    hasMoreBelow,
  };
}
