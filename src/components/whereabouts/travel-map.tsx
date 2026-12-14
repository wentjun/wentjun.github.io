import { type RefObject, useEffect, useState } from 'react';
import { currentLocation, type Place, visits } from './places';
import { useTravelCamera } from './travel-camera';
import { TravellingCat } from './travelling-cat';
import styles from './whereabouts.module.css';

const key = (place: Place) => `${place.city}/${place.country}`;
// Dates belong to the list. Repeated visits share one stable point.
const pins = new Map<string, { id: string; x: number; y: number }>();
for (const place of [currentLocation, ...visits]) {
  if (!pins.has(key(place)))
    pins.set(key(place), {
      id: place.id,
      x: (place.longitude + 180) * 2.5,
      y: (90 - place.latitude) * 2.5,
    });
}
const points = Array.from(pins.values());

type Panel = RefObject<HTMLElement | null>;
export default function TravelMap({
  selected,
  scrollRef,
  historyPanelRef,
  headerRef,
  detailRef,
  countryPaths,
}: {
  selected: Place;
  scrollRef: Panel;
  historyPanelRef: Panel;
  headerRef: Panel;
  detailRef: Panel;
  countryPaths: Record<string, string>;
}) {
  const [bounds, setBounds] = useState({
    width: 0,
    height: 0,
    left: 0,
    top: 0,
    bottom: 0,
  });
  const center = pins.get(key(selected)) ?? points[0];
  const [hasTravelled, setHasTravelled] = useState(false);
  useEffect(() => {
    if (selected.id !== currentLocation.id) setHasTravelled(true);
  }, [selected.id]);
  useEffect(() => {
    const map = scrollRef.current,
      header = headerRef.current,
      history = historyPanelRef.current,
      detail = detailRef.current;
    if (!map || !header || !history || !detail) return;
    const measure = () => {
      const rect = map.getBoundingClientRect(),
        column = history.getBoundingClientRect(),
        title = detail.getBoundingClientRect();
      const left =
        column.right <= title.left ? column.right - rect.left + 18 : 0;
      const top = header.getBoundingClientRect().bottom - rect.top;
      const bottom = title.top - rect.top;
      const { width, height } = rect;
      map.style.setProperty('--lower', `${Math.max(0, height - bottom - 6)}px`);
      setBounds({ width, height, left, top, bottom });
    };
    const observer = new ResizeObserver(measure);
    for (const panel of [map, history, detail, header]) observer.observe(panel);
    measure();
    return () => observer.disconnect();
  }, [scrollRef, historyPanelRef, headerRef, detailRef]);
  const { width, height, left, top, bottom } = bounds;
  const scale = (Math.max(width, height * 2) * 5.5) / 900;
  const camera = useTravelCamera({ ...center, scale }, width, height);
  const x = (width + left) / 2,
    y = top + (bottom - top) * 0.53;
  const dx = x - camera.x * camera.scale,
    dy = y - camera.y * camera.scale;
  const settled = camera.x === center.x && camera.y === center.y;
  const frame = {
    width: 900 * camera.scale,
    height: 450 * camera.scale,
    transform: `translate3d(${dx}px,${dy}px,0)`,
  };
  const catScale = Math.min(
    left ? 0.385 : 0.34,
    (y - top - 5) / 126,
    (bottom - y - 4) / 60
  );
  // Choose the side with fewer neighbouring marks. Never move the pin.
  function crowded(side: number) {
    return points.filter((p) => {
      const u = (p.x - center.x) * scale * side,
        v = (p.y - center.y) * scale;
      return (
        u >= 0 &&
        u < 245 * catScale + 6 &&
        v > -118 * catScale - 5 &&
        v < 40 * catScale + 5 &&
        Math.hypot(u, v) >= 20
      );
    }).length;
  }
  return (
    <section
      ref={scrollRef}
      aria-label="Travel map"
      className={styles.mapSection}
      data-travel-map=""
    >
      <figure aria-label="Map of places" className={styles.map}>
        {width > 0 && camera.scale > 0 && (
          <>
            <div className={styles.geography}>
              <div className={styles.mapCamera} style={frame}>
                <svg viewBox="0 0 900 450" aria-hidden="true" focusable="false">
                  <image href="/world-map.svg" width="900" height="450" />
                  {Object.entries(countryPaths).map(([country, path]) => (
                    <path
                      key={country}
                      d={path}
                      className={styles.countryHighlight}
                      data-country={country}
                      data-active={country === selected.country}
                      fillRule="evenodd"
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                </svg>
              </div>
            </div>
            <div className={styles.mapCamera} style={frame} aria-hidden="true">
              {points.map((pin) => {
                const active = pin === center;
                const px = pin.x * camera.scale,
                  py = pin.y * camera.scale;
                const covered =
                  px + dx < left + 6 ||
                  px + dx > width - 6 ||
                  py + dy < top + 5 ||
                  py + dy > bottom - 6;
                const overlap =
                  !active &&
                  Math.hypot(pin.x - center.x, pin.y - center.y) *
                    camera.scale <
                    20;
                return (
                  <span
                    key={pin.id}
                    data-place-id={pin.id}
                    data-current={pin.id === currentLocation.id}
                    data-selected-pin={active || undefined}
                    className={styles.pin}
                    style={{
                      left: px,
                      top: py,
                      visibility: covered || overlap ? 'hidden' : 'visible',
                    }}
                  />
                );
              })}
            </div>
            {settled && catScale >= 0.16 && (
              <TravellingCat
                key={center.id}
                x={x}
                y={y}
                scale={catScale}
                flipped={crowded(-1) < crowded(1)}
                homecoming={hasTravelled && selected.id === currentLocation.id}
              />
            )}
          </>
        )}
        <noscript>
          <svg
            viewBox="0 0 900 450"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
            focusable="false"
          >
            <image href="/world-map.svg" width="900" height="450" />
          </svg>
        </noscript>
      </figure>
    </section>
  );
}
