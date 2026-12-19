import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { type Chunk, decodeRings } from './geography';
import { currentLocation as home } from './places';
import type { View } from './travel-camera';
import styles from './whereabouts.module.css';

export function useGeography(countryNames: Record<string, string>) {
  const [chunks, setChunks] = useState<Chunk[]>();
  useEffect(() => {
    const controller = new AbortController();
    fetch('/whereabouts/geometry.json', { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (controller.signal.aborted || !Array.isArray(data)) return;
        // A partial export can still parse. Check coverage once, without
        // decoding polygons that are outside the visible map.
        const available = new Set<string>();
        for (const chunk of data) {
          if (!Array.isArray(chunk) || chunk.length !== 6) return;
          available.add(chunk[0]);
        }
        if (Object.values(countryNames).every((name) => available.has(name)))
          setChunks(data);
      })
      .catch(() => {
        /* Keep the Natural Earth 50m map on network or parse errors. */
      });
    return () => controller.abort();
  }, [countryNames]);
  return chunks;
}

// Natural Earth 1:10m, https://www.naturalearthdata.com/. Only decode
// polygons which intersect the viewport at a visible scale.
const outlines = new WeakMap<Chunk, Path2D>();
function shape(chunk: Chunk) {
  const cached = outlines.get(chunk);
  if (cached) return cached;
  const path = new Path2D();
  for (const ring of decodeRings(chunk)) {
    path.moveTo(ring[0][0], -ring[0][1]);
    for (let i = 1; i < ring.length; i++) path.lineTo(ring[i][0], -ring[i][1]);
    path.closePath();
  }
  outlines.set(chunk, path);
  return path;
}

// At the dateline a single viewport can contain both ends of the source map.
function copies(west: number, east: number) {
  const start = Math.floor((west + 180) / 360);
  const end = Math.floor((east + 180) / 360);
  return Array.from({ length: end - start + 1 }, (_, i) => (start + i) * 360);
}

export function Fallback({ view, path }: { view?: View; path: string }) {
  const { country } = view?.selected ?? home;
  const { x, y, z, zy } = view?.cam ?? {
    x: home.longitude - 3.15 / 2,
    y: -home.latitude - 2.42 / 2,
    z: 1 / 3.15,
    zy: 1 / 2.42,
  };
  const width = (view?.w ?? 1) / z,
    height = (view?.h ?? 1) / zy;
  return (
    <div className={styles.chart}>
      <svg
        data-fallback=""
        aria-hidden="true"
        className={view ? styles.frame : styles.initial}
        viewBox={`${(x + 180) * 2.5} ${(y + 90) * 2.5} ${width * 2.5} ${height * 2.5}`}
        preserveAspectRatio="none"
        focusable="false"
      >
        {copies(x, x + width).map((shift) => (
          <g key={shift} transform={`translate(${shift * 2.5})`}>
            <image href="/world-map.svg" width="900" height="450" />
            <path
              d={path}
              data-country={country}
              fill="currentColor"
              fillOpacity=".28"
              stroke="currentColor"
              strokeOpacity=".5"
              fillRule="evenodd"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

// A single translucent ink leaves the live window and foliage visible
// through the land. Unpainted water is the wall itself.
const inks = {
  day: { color: '#254a45', land: 0.19, focus: 0.13, border: 0.26, coast: 0.38 },
  night: {
    color: '#b4cfcc',
    land: 0.175,
    focus: 0.095,
    border: 0.29,
    coast: 0.34,
  },
};

function draw(
  canvas: HTMLCanvasElement,
  cam: View['cam'],
  w: number,
  h: number,
  country: string,
  chunks: Chunk[]
) {
  const atlas = canvas.closest('[data-atlas]');
  if (!atlas) throw new Error('Missing atlas');
  const scale = Math.min(
    2,
    Math.max(1, window.devicePixelRatio),
    Math.sqrt(4200000 / (w * h))
  );
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const { x, y, z, zy } = cam;
  const west = x,
    east = x + w / z,
    north = -y,
    south = -y - h / zy;

  const land = new Path2D(),
    active = new Path2D(),
    lakes = new Path2D();
  for (const shift of copies(west, east)) {
    const transform = new DOMMatrix([z, 0, 0, zy, (shift - x) * z, -y * zy]);
    for (const chunk of chunks) {
      const [name, left, bottom, right, top] = chunk;
      if (
        right + shift < west ||
        left + shift > east ||
        bottom > north ||
        top < south
      )
        continue;
      if ((right - left) * z < 0.5 && (top - bottom) * zy < 0.5) continue;
      const path = shape(chunk);
      if (name === 'water') lakes.addPath(path, transform);
      else {
        land.addPath(path, transform);
        if (name === country) active.addPath(path, transform);
      }
    }
  }
  const paint = () => {
    const ink = atlas.hasAttribute('data-dark') ? inks.night : inks.day;
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = ctx.strokeStyle = ink.color;
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.globalAlpha = ink.land;
    ctx.fill(land);
    ctx.globalAlpha = ink.focus;
    ctx.fill(active);
    ctx.lineWidth = 0.75;
    ctx.globalAlpha = ink.border;
    ctx.stroke(land);
    ctx.globalAlpha = ink.coast;
    ctx.stroke(active);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 1;
    ctx.fill(lakes);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = ink.border;
    ctx.stroke(lakes);
  };
  paint();
  const observer = new MutationObserver(paint);
  observer.observe(atlas, {
    attributes: true,
    attributeFilter: ['data-dark'],
  });
  return () => observer.disconnect();
}

export const Geography = memo(function Geography({
  view,
  chunks,
  name,
  path,
  live,
}: {
  view: View;
  chunks: Chunk[] | undefined;
  name: string;
  path: string;
  live: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const { cam, w, h } = view;
  useLayoutEffect(() => {
    if (!ref.current || !chunks) return;
    try {
      return draw(ref.current, cam, w, h, name, chunks);
    } catch {
      setFailed(true);
    }
  }, [cam, w, h, name, chunks]);
  if (!chunks || failed) return <Fallback view={view} path={path} />;
  return (
    <canvas
      className={styles.chart}
      data-country={live ? view.selected.country : undefined}
      ref={ref}
    />
  );
});
