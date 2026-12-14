import { useEffect, useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { createBreeze } from './breeze';
import type { createCatMotion } from './cat-motion';
import home from './home.module.css';
import styles from './room-debug.module.css';

type Controls = {
  room: HTMLElement;
  cat: HTMLButtonElement;
  signal: AbortSignal;
  reduced: MediaQueryList;
  motion: Extract<
    ReturnType<typeof createCatMotion>,
    { debugMotion: unknown }
  >['debugMotion'];
  breeze: Extract<
    ReturnType<typeof createBreeze>,
    { debugBreeze: unknown }
  >['debugBreeze'];
  getTime: () => { minute: number; override: boolean | null; fixed: boolean };
  setTime: (minute: number | null) => void;
  reset: () => void;
};

const actions = [
  'Blink',
  'Slow blink',
  'Ear',
  'Tail',
  'Shift',
  'Pet',
  'Nap',
  'Wake',
] as const;
const effects = {
  ears: 'Breeze response',
  eyes: 'Pupils',
  rim: 'Edge light',
  paws: 'Paw shadows',
  leaves: 'Leaf shadows',
};
const times = { Dawn: 405, Noon: 750, Golden: 1110, Night: 0 };
const sections = ['Time', 'Cat', 'Effects'] as const;

function clock(value: number) {
  return [Math.floor(value / 60), Math.floor(value % 60)]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

function read({ motion, breeze, reduced, getTime }: Controls) {
  const { minute, override, fixed } = getTime();
  return {
    ...motion.read(),
    minute: Math.floor(override === null ? minute : override ? 0 : 750),
    mode: override !== null ? 'Cat override' : fixed ? 'Manual' : 'Live',
    windy: breeze.active,
    ready: breeze.ready,
    quiet: reduced.matches,
  };
}

// Magnify the actual signature so hit testing and strokes use its new bounds.
function frameRoom(
  { room, cat }: Controls,
  zoom: boolean,
  collapsed: boolean,
  off: string[]
) {
  const content = room.querySelector<HTMLElement>(`.${home.content}`);
  room.classList.add(styles.inspect);
  room.classList.toggle(styles.docked, !collapsed);
  room.classList.toggle(styles.zoom, zoom);
  for (const key of off) room.setAttribute(`data-skip-${key}`, '');
  const fit = () => {
    if (!zoom || !content) return;
    content.style.removeProperty('transform');
    const bounds = room.getBoundingClientRect(),
      block = content.getBoundingClientRect(),
      box = cat.getBoundingClientRect();
    const scale = Math.min(
      4.5,
      (bounds.width * 0.78) / box.width,
      (bounds.height * 0.54) / box.height
    );
    const x =
      bounds.left +
      bounds.width * 0.5 -
      block.left -
      (box.left - block.left + box.width * 0.5) * scale;
    const y =
      bounds.top +
      bounds.height * 0.45 -
      block.top -
      (box.top - block.top + box.height * 0.5) * scale;
    content.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
  };
  const observer = new ResizeObserver(fit);
  if (zoom) {
    observer.observe(room);
    observer.observe(cat);
    fit();
  }
  return () => {
    observer.disconnect();
    content?.style.removeProperty('transform');
    room.classList.remove(styles.inspect, styles.docked, styles.zoom);
    for (const key of off) room.removeAttribute(`data-skip-${key}`);
  };
}

function RoomPanel({ controls }: { controls: Controls }) {
  const [state, setState] = useState(() => read(controls));
  const [response, setResponse] = useState('eyes');
  const [zoom, setZoom] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [tab, setTab] = useState<(typeof sections)[number]>('Time');
  const [off, setOff] = useState<string[]>([]);
  const { motion, breeze } = controls;
  const refresh = () => setState(read(controls));
  useLayoutEffect(
    () => frameRoom(controls, zoom, collapsed, off),
    [controls, zoom, collapsed, off]
  );
  useEffect(() => {
    if (collapsed) return;
    const id = window.setInterval(() => {
      if (!document.hidden) setState(read(controls));
    }, 100);
    return () => clearInterval(id);
  }, [controls, collapsed]);
  function time(minute: number | null) {
    controls.setTime(minute);
    refresh();
  }
  function reset() {
    setResponse('eyes');
    motion.setResponse('eyes');
    setZoom(false);
    setOff([]);
    setTab('Time');
    controls.reset();
    refresh();
  }
  const remaining =
    state.sleepIn === null ? '—' : `${Math.ceil(state.sleepIn / 1000)}s`;
  const interest =
    state.restIn > 0
      ? `Rest ${Math.ceil(state.restIn / 1000)}s`
      : state.interest;
  return (
    <aside
      aria-label="Room controls"
      className={collapsed ? styles.compact : styles.panel}
    >
      {collapsed ? (
        <button type="button" onClick={() => setCollapsed(false)}>
          Room controls
        </button>
      ) : (
        <>
          <div className={styles.top}>
            <strong>Singapore Light</strong>
            <button type="button" onClick={reset}>
              Reset
            </button>
            <button
              type="button"
              aria-label="Collapse controls"
              onClick={() => setCollapsed(true)}
            >
              <svg
                viewBox="0 0 20 20"
                width="18"
                height="18"
                aria-hidden="true"
              >
                <path
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  d="M3 10h14"
                />
              </svg>
            </button>
          </div>
          <div className={styles.monitor}>
            <div>
              Gesture<b>{state.quiet ? 'Reduced' : state.action}</b>
            </div>
            <div>
              Nap in<b>{remaining}</b>
            </div>
            <div>
              Interest<b>{state.quiet ? '—' : interest}</b>
            </div>
          </div>
          <div className={styles.tabs}>
            {sections.map((section) => (
              <button
                type="button"
                aria-pressed={tab === section}
                key={section}
                onClick={() => setTab(section)}
              >
                {section}
              </button>
            ))}
          </div>
          <section data-open={tab === 'Time'}>
            <div className={styles.row}>
              <label htmlFor="sg-minute">
                <span>{clock(state.minute)}</span> SGT
              </label>
              <button
                type="button"
                onClick={() => time(null)}
                title="Follow Singapore time"
                aria-pressed={state.mode === 'Live'}
              >
                {state.mode === 'Live' ? 'Live' : 'Go live'}
              </button>
            </div>
            <input
              id="sg-minute"
              aria-label="Singapore time"
              aria-valuetext={`${clock(state.minute)} SGT`}
              type="range"
              min="0"
              max="1439"
              value={state.minute}
              onChange={(e) => time(e.currentTarget.valueAsNumber)}
            />
            <div className={styles.grid}>
              {Object.entries(times).map(([name, value]) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={state.minute === value && state.mode !== 'Live'}
                  onClick={() => time(value)}
                >
                  {name}
                </button>
              ))}
            </div>
          </section>
          <section data-open={tab === 'Cat'}>
            <div className={styles.row}>
              <h2>Cat</h2>
              <button
                type="button"
                aria-pressed={zoom}
                onClick={() => setZoom(!zoom)}
              >
                Close-up
              </button>
            </div>
            <label className={styles.response}>
              Touch response
              <select
                value={response}
                onChange={(e) => {
                  setResponse(e.target.value);
                  motion.setResponse(e.target.value);
                  refresh();
                }}
              >
                <option value="current">Original</option>
                <option value="eyes">Hold blink</option>
                <option value="tail">Tail tip</option>
              </select>
            </label>
            <div className={styles.grid}>
              {actions.map((name) => (
                <button
                  type="button"
                  key={name}
                  disabled={
                    state.quiet ||
                    (name === 'Pet' && !state.canPet) ||
                    (name === 'Nap' && state.action === 'asleep') ||
                    (name === 'Wake' && state.action !== 'asleep')
                  }
                  onClick={() => {
                    motion.play(name);
                    refresh();
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          </section>
          <section data-open={tab === 'Effects'}>
            <div className={styles.row}>
              <h2>Environment</h2>
              <button
                type="button"
                disabled={!state.ready || state.quiet}
                onClick={() => {
                  breeze.play();
                  refresh();
                }}
              >
                {state.windy ? 'Replay breeze' : 'Breeze'}
              </button>
            </div>
            <div className={styles.effects}>
              {Object.entries(effects).map(([key, name]) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={!off.includes(key)}
                    onChange={(e) =>
                      setOff(
                        e.currentTarget.checked
                          ? off.filter((id) => id !== key)
                          : [...off, key]
                      )
                    }
                  />
                  {name}
                </label>
              ))}
            </div>
          </section>
          {state.quiet && (
            <small>
              Reduced motion is on. Gestures and breezes are paused.
            </small>
          )}
        </>
      )}
    </aside>
  );
}

export function mountRoomDebug(controls: Controls) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  root.render(<RoomPanel controls={controls} />);
  controls.signal.addEventListener(
    'abort',
    () => {
      host.remove();
      queueMicrotask(() => root.unmount());
    },
    { once: true }
  );
}
