import { useLayoutEffect, useRef, useState } from 'react';
import type { DebugRef } from './atlas-debug';
import { Fallback, Geography, useGeography } from './geography-layer';
import type { Journey } from './journeys';
import MapCaption from './map-caption';
import { currentLocation as home, type Place, visits } from './places';
import {
  animateJourney,
  layoutJourney,
  placeKey,
  type View,
} from './travel-camera';
import type { useTravelStory } from './use-travel-story';
import styles from './whereabouts.module.css';

interface MapProps {
  debug?: DebugRef;
  interactive: boolean;
  reader: ReturnType<typeof useTravelStory>;
  selected: Place;
  journey?: Journey;
  paired?: Journey;
  countryNames: Record<string, string>;
  countryPaths: Record<string, string>;
  onSettled: (id: string) => void;
}
interface Size {
  w: number;
  h: number;
  compact: boolean;
}
interface Frame {
  view: View;
  past?: View;
  express: boolean;
}

function Layers({
  debug,
  interactive,
  reader,
  selected,
  journey,
  paired,
  countryNames,
  countryPaths,
  onSettled,
  size,
  chunks,
}: MapProps & {
  size: Size;
  chunks: ReturnType<typeof useGeography>;
}) {
  const { w, h, compact } = size;
  const { pace, previewId, listRef } = reader;
  const [frame, setFrame] = useState<Frame>(() => ({
    view: layoutJourney(w, h, compact, selected, journey, paired),
    express: false,
  }));
  const { view, past, express } = frame;
  const lane = useRef<HTMLDivElement>(null),
    front = useRef<HTMLDivElement>(null),
    back = useRef<HTMLDivElement>(null);
  const running = useRef<Animation[]>([]);
  const latest = useRef(selected);
  const fast = pace === 'fast';
  useLayoutEffect(() => {
    if (debug) debug.current.view = view;
    const changed = latest.current !== selected;
    latest.current = selected;
    // A swipe can reverse before the hold expires. If the requested
    // frame is already at rest, there won't be a finish event.
    if (changed && view.selected === selected && !running.current.length)
      onSettled(selected.id);
    if (!fast) return;
    for (const fx of running.current) {
      if (fx.playState !== 'running') continue;
      const remaining =
        Number(fx.effect?.getTiming().duration) - Number(fx.currentTime);
      if (remaining > 125) fx.updatePlaybackRate(Math.min(6, remaining / 115));
    }
  }, [selected, view, onSettled, fast, debug]);

  // Let a fast swipe skip transient journeys. Explicit activations, resizing,
  // hiding the tab and enabling reduced motion all flush the hold.
  useLayoutEffect(() => {
    if (view.selected === selected) return;
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const commit = () =>
      setFrame({
        view: layoutJourney(w, h, compact, selected, journey, paired, view),
        past: view,
        express: fast,
      });
    if (!fast || mq.matches || document.hidden) {
      commit();
      return;
    }
    const timer = window.setTimeout(commit, 86);
    const flush = () => {
      if (document.hidden || mq.matches) commit();
    };
    mq.addEventListener('change', flush);
    document.addEventListener('visibilitychange', flush);
    return () => {
      clearTimeout(timer);
      mq.removeEventListener('change', flush);
      document.removeEventListener('visibilitychange', flush);
    };
  }, [selected, journey, paired, fast, view, w, h, compact]);

  useLayoutEffect(() => {
    const el = lane.current,
      a = front.current,
      b = back.current;
    const pin = a?.querySelector<HTMLElement>('[data-selected-pin]');
    if (!el || !a || !b || !pin) return;
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const complete = () => {
      if (latest.current === view.selected) onSettled(view.selected.id);
    };
    el.dataset.moving = 'false';
    if (!past || document.hidden || mq.matches) {
      complete();
      return;
    }
    const jobs = animateJourney(view, past, express, a, b, pin);
    running.current = jobs;
    el.dataset.moving = 'true';
    const cancel = () => {
      for (const fx of jobs) {
        fx.onfinish = null;
        fx.cancel();
      }
      running.current = [];
      el.dataset.moving = 'false';
    };
    const settle = () => {
      if (running.current !== jobs) return;
      cancel();
      complete();
    };
    jobs[0].onfinish = settle;
    const flush = () => {
      if (mq.matches || document.hidden) settle();
    };
    mq.addEventListener('change', flush);
    document.addEventListener('visibilitychange', flush);
    return () => {
      cancel();
      mq.removeEventListener('change', flush);
      document.removeEventListener('visibilitychange', flush);
    };
  }, [view, past, express, onSettled]);

  const preview =
    previewId === home.id ? home : visits.find((v) => v.id === previewId);
  const previewKey = preview && placeKey(preview);
  function paper(scene: View, live: boolean) {
    const country = scene.selected.country;
    return (
      <>
        <Geography
          view={scene}
          name={countryNames[country]}
          path={countryPaths[country]}
          chunks={chunks}
          live={live}
        />
        {scene.pins.map(({ site, x, y, active, member, fade, opacity }) => {
          const key = placeKey(site);
          const hot = live && !active && fade > 0 && key === previewKey;
          return (
            <span
              key={key}
              className={
                active ? `${styles.pin} ${styles.selectedPin}` : styles.pin
              }
              data-place={live ? site.id : undefined}
              data-selected-pin={(live && active) || undefined}
              data-trip-stop={member || undefined}
              data-preview={hot || undefined}
              style={{ left: x, top: y, opacity: hot ? fade : opacity }}
            />
          );
        })}
      </>
    );
  }
  return (
    <div className={styles.lane} ref={lane}>
      <div className={`${styles.paper} ${styles.retired}`} ref={back}>
        {past && view.cam !== past.cam && paper(past, false)}
      </div>
      <div className={styles.paper} ref={front}>
        {paper(view, true)}
        {interactive && !fast && view.selected === selected && (
          <MapCaption
            compact={compact}
            view={view}
            listRef={listRef}
            journey={journey}
          />
        )}
      </div>
    </div>
  );
}

export default function TravelMap(props: MapProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, measure] = useState<Size>();
  const chunks = useGeography(props.countryNames);
  useLayoutEffect(() => {
    const map = ref.current;
    if (!map) return;
    const mq = matchMedia(
      '(max-width:760px) and (orientation:portrait),(max-width:560px) and (min-height:490px)'
    );
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = map;
      const compact = mq.matches;
      if (w && h)
        measure((s) =>
          s?.w === w && s.h === h && s.compact === compact
            ? s
            : { w, h, compact }
        );
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(map);
    mq.addEventListener('change', resize);
    return () => {
      observer.disconnect();
      mq.removeEventListener('change', resize);
    };
  }, []);
  return (
    <div className={styles.map} ref={ref} data-travel-map="" aria-hidden="true">
      {size ? (
        <Layers
          key={`${size.w}x${size.h}/${size.compact}`}
          {...props}
          size={size}
          chunks={chunks}
        />
      ) : (
        <div className={styles.lane}>
          <Fallback path={props.countryPaths[home.country]} />
          <span
            className={`${styles.pin} ${styles.selectedPin} ${styles.origin}`}
            data-selected-pin=""
            data-place={home.id}
          />
        </div>
      )}
    </div>
  );
}
