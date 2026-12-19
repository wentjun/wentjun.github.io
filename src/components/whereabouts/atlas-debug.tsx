import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { createBreeze } from '../home/breeze';
import DebugTime from '../home/debug-time';
import ui from '../home/room-debug.module.css';
import styles from './atlas-debug.module.css';
import type { Journey } from './journeys';
import { formatMonth, currentLocation as home, visits } from './places';
import type { View } from './travel-camera';
import type { useTravelStory } from './use-travel-story';

export interface AtlasTools {
  light?: {
    breeze: Extract<
      ReturnType<typeof createBreeze>,
      { debugBreeze: unknown }
    >['debugBreeze'];
    read(): { minute: number; live: boolean };
    setTime(value: number | null): void;
  };
  curl?: { sleep(): void; wake(): void; blink(): void; reset(): void };
  view?: View;
}
export type DebugRef = RefObject<AtlasTools>;
type Reader = ReturnType<typeof useTravelStory>;
interface Props {
  tools: DebugRef;
  groups: Journey[];
  journey?: Journey;
  reader: Reader;
  previewMonth: string;
  currentMonth: string;
  setPreviewMonth: (value: string) => void;
}
const tabs = ['Trips', 'Map', 'Light', 'Curl'] as const;
function range({ firstMonth, lastMonth }: Journey) {
  return firstMonth === lastMonth
    ? formatMonth(firstMonth)
    : `${formatMonth(firstMonth)} – ${formatMonth(lastMonth)}`;
}
function Trips({
  groups,
  journey,
  reader,
  previewMonth,
  currentMonth,
  setPreviewMonth,
}: Props) {
  const choice = useRef<HTMLSelectElement>(null);
  function choose(id: string) {
    if (id) reader.selectJourney(id);
    else reader.select(home.id);
    choice.current?.closest('section')?.scrollTo(0, 0);
  }
  const tagged = groups.filter((g) => g.items[0].tripId);
  return (
    <>
      <label className={styles.choice}>
        Journey
        <select
          ref={choice}
          value={journey?.id ?? ''}
          onChange={(e) => choose(e.currentTarget.value)}
        >
          <option value="">Home · {home.city}</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.items[0].tripId ?? g.countries.join(', ')} · {range(g)}
            </option>
          ))}
        </select>
      </label>
      <div className={styles.month}>
        <label>
          Preview month
          <input
            type="month"
            placeholder="YYYY-MM"
            min="1000-01"
            max="9999-12"
            value={previewMonth}
            onChange={(e) => setPreviewMonth(e.currentTarget.value)}
          />
        </label>
        <button
          type="button"
          onClick={() => setPreviewMonth('')}
          disabled={!previewMonth}
        >
          Today
        </button>
      </div>
      <p className={styles.hint}>
        {previewMonth && previewMonth !== currentMonth
          ? 'Enter YYYY-MM'
          : `${previewMonth ? 'Previewing' : 'Live'} · ${formatMonth(currentMonth)}`}
      </p>
      {journey ? (
        <>
          <div className={ui.row}>
            <h2>{journey.items[0].tripId ?? 'Automatic group'}</h2>
            <button type="button" onClick={() => choose('')}>
              All trips
            </button>
          </div>
          <p className={styles.hint}>
            {journey.countries.join(', ')}
            <br />
            {range(journey)}
          </p>
          <ol className={styles.list}>
            {journey.items.map((v) => (
              <li key={v.id}>
                <button
                  type="button"
                  aria-pressed={reader.selectedId === v.id}
                  onClick={() => reader.select(v.id)}
                >
                  <strong>{v.city}</strong>
                  <span>
                    {formatMonth(v.month)} · {v.country}
                  </span>
                  <span>
                    {v.id}
                    {v.isResidence ? ' · Residence' : ''}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <>
          <h2>Trip IDs · {tagged.length}</h2>
          <p className={styles.hint}>
            {visits.length} visits across {groups.length} journeys. Untagged
            visits group by country and month.
          </p>
          <ul className={styles.list}>
            {tagged.map((g) => (
              <li key={g.id}>
                <button type="button" onClick={() => choose(g.id)}>
                  <strong>{g.items[0].tripId}</strong>
                  <span>
                    {range(g)} · {g.items.length}{' '}
                    {g.items.length === 1 ? 'stop' : 'stops'}
                  </span>
                  <span>{g.items.map((v) => v.city).join(', ')}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function MapDetails({
  view,
  caption,
  moving,
  detailed,
}: {
  view: View;
  caption: string;
  moving: boolean;
  detailed: boolean;
}) {
  const { cam, w, h, goal, pins, selected } = view;
  const visible = pins.filter((pin) => pin.opacity > 0);
  const degrees = (n: number) => `${n.toFixed(3)}°`;
  return (
    <>
      <h2>{selected.city}</h2>
      <p className={styles.hint}>{selected.id}</p>
      <dl className={styles.details}>
        <dt>Camera bounds</dt>
        <dd>
          {w} × {h} px · {moving ? 'Moving' : 'Still'}
        </dd>
        <dt>West / east</dt>
        <dd>
          {degrees(cam.x)} / {degrees(cam.x + w / cam.z)}
        </dd>
        <dt>South / north</dt>
        <dd>
          {degrees(-cam.y - h / cam.zy)} / {degrees(-cam.y)}
        </dd>
        <dt>Geography</dt>
        <dd>{detailed ? 'Detailed' : 'SVG fallback'}</dd>
        <dt>Selected pin</dt>
        <dd>
          {Math.round(goal.x)}, {Math.round(goal.y)} px
        </dd>
        <dt>Visible pins</dt>
        <dd>
          {visible.length} of {pins.length}
        </dd>
        <dt>Caption</dt>
        <dd>{caption || 'Hidden'}</dd>
      </dl>
      <h2>In frame</h2>
      <p className={styles.hint}>
        {visible.map((p) => p.site.city).join(', ')}
      </p>
    </>
  );
}

export default function AtlasDebug(props: Props) {
  const { tools, reader, journey, setPreviewMonth } = props;
  const [tab, setTab] = useState<(typeof tabs)[number]>('Trips');
  const [collapsed, setCollapsed] = useState(false);

  const { listRef } = reader;
  useLayoutEffect(() => {
    const root = listRef.current?.closest('[data-atlas]');
    if (!root || collapsed) return;
    root.classList.add(styles.docked);
    return () => root.classList.remove(styles.docked);
  }, [listRef, collapsed]);

  const read = useCallback(() => {
    const { light, view } = tools.current;
    const atlas = listRef.current?.closest('[data-atlas]');
    const cat = atlas?.querySelector('[data-keeper]');
    const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
    return {
      quiet,
      view,
      time: light?.read(),
      ready: light?.breeze.ready,
      windy: light?.breeze.active,
      cat: cat?.hasAttribute('data-asleep')
        ? 'Asleep'
        : cat?.hasAttribute('data-slow')
          ? 'Slow blink'
          : 'Awake',
      caption: atlas?.querySelector('[data-map-caption]')?.textContent ?? '',
      moving: !!atlas?.querySelector('[data-moving=true]'),
      detailed: !!atlas?.querySelector('canvas[data-country]'),
    };
  }, [tools, listRef]);
  const [state, setState] = useState<ReturnType<typeof read>>();
  useEffect(() => {
    if (collapsed || tab === 'Trips') return;
    const refresh = () => {
      if (!document.hidden) setState(read());
    };
    refresh();
    const timer = window.setInterval(refresh, 150);
    return () => clearInterval(timer);
  }, [collapsed, tab, read]);

  function time(value: number | null) {
    tools.current.light?.setTime(value);
    setState(read());
  }
  function reset() {
    time(null);
    setPreviewMonth('');
    reader.select(home.id);
    tools.current.curl?.reset();
    setTab('Trips');
  }
  return (
    <aside
      aria-label="Whereabouts controls"
      className={collapsed ? ui.compact : `${ui.panel} ${styles.panel}`}
      data-tab={tab}
    >
      {collapsed ? (
        <button type="button" onClick={() => setCollapsed(false)}>
          Whereabouts controls
        </button>
      ) : (
        <>
          <div className={ui.top}>
            <strong>Whereabouts</strong>
            <button type="button" onClick={reset}>
              Reset
            </button>
            <button
              type="button"
              aria-label="Collapse controls"
              onClick={() => setCollapsed(true)}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 18 18"
                aria-hidden="true"
              >
                <path d="M2 9h14" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            </button>
          </div>
          <div className={styles.tabs}>
            {tabs.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tab === t}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </div>
          <section key={tab}>
            {tab === 'Trips' && <Trips {...props} />}
            {tab === 'Map' && state?.view && (
              <MapDetails {...state} view={state.view} />
            )}
            {tab === 'Light' && state?.time && (
              <>
                <DebugTime {...state.time} onChange={time} />
                <div className={styles.actions}>
                  <button type="button" onClick={() => time(1143)}>
                    Dusk · 19:03
                  </button>
                  <button
                    type="button"
                    disabled={state.quiet || !state.ready}
                    onClick={() => tools.current.light?.breeze.play()}
                  >
                    {state.windy ? 'Replay breeze' : 'Breeze'}
                  </button>
                </div>
              </>
            )}
            {tab === 'Curl' && state && (
              <>
                <h2>
                  {state.cat} · {journey ? 'Travelling' : home.city}
                </h2>
                <div className={styles.actions}>
                  <button
                    type="button"
                    disabled={state.quiet}
                    onClick={() => tools.current.curl?.sleep()}
                  >
                    Sleep
                  </button>
                  <button
                    type="button"
                    disabled={state.quiet}
                    onClick={() => tools.current.curl?.wake()}
                  >
                    Wake
                  </button>
                  <button
                    type="button"
                    disabled={state.quiet}
                    onClick={() => tools.current.curl?.blink()}
                  >
                    Slow blink
                  </button>
                </div>
              </>
            )}
            {state?.quiet && (tab === 'Light' || tab === 'Curl') && (
              <p className={styles.hint}>
                Reduced motion is on. Curl and breezes are paused.
              </p>
            )}
          </section>
        </>
      )}
    </aside>
  );
}
