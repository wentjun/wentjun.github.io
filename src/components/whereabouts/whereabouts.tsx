'use client';

import Link from 'next/link';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { preload } from 'react-dom';
import { InitialLighting, useThemeColor } from '../home/initial-lighting';
import { carryLight } from '../home/light-preference';
import type { AtlasTools } from './atlas-debug';
import { attachAtlasLight } from './atlas-light';
import Journal from './journal';
import { buildJourneys, journeyMemory } from './journeys';
import Keeper from './keeper';
import { currentLocation, formatMonth, getVisitState, visits } from './places';
import TravelMap from './travel-map';
import { useTravelStory } from './use-travel-story';
import styles from './whereabouts.module.css';

const DebugPanel =
  process.env.NODE_ENV === 'development'
    ? lazy(() => import('./atlas-debug'))
    : null;

const groups = buildJourneys(visits);
const stateLabels = {
  current: 'Currently in',
  past: 'Was in',
  future: 'Heading to',
};

export default function Whereabouts({
  initialMonth,
  countryNames,
  countryPaths,
}: {
  initialMonth: string;
  countryNames: Record<string, string>;
  countryPaths: Record<string, string>;
}) {
  // Include the map hint in the initial HTML, before viewport measurement.
  preload('/world-map.svg', { as: 'image' });

  const tools = useRef<AtlasTools>({});
  const debug = process.env.NODE_ENV === 'development' ? tools : undefined;
  const atlas = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (atlas.current && canvas.current)
      return attachAtlasLight(atlas.current, canvas.current, debug);
  }, [debug]);
  useThemeColor(atlas);

  // Safari can report a small viewport taller than the visible page when
  // opened from the camera. Leave pinch zoom entirely to the browser.
  useLayoutEffect(() => {
    const page = atlas.current;
    const viewport = window.visualViewport;
    if (!page || !viewport) return;
    const fit = () => {
      if (Math.abs(viewport.scale - 1) > 0.02) return;
      const height = Math.min(
        viewport.height,
        window.innerHeight,
        document.documentElement.clientHeight
      );
      if (height > 0) page.style.setProperty('--visible-height', `${height}px`);
    };
    fit();
    viewport.addEventListener('resize', fit);
    window.addEventListener('resize', fit);
    window.addEventListener('pageshow', fit);
    return () => {
      viewport.removeEventListener('resize', fit);
      window.removeEventListener('resize', fit);
      window.removeEventListener('pageshow', fit);
    };
  }, []);

  const [liveMonth, setCurrentMonth] = useState(initialMonth);
  const [previewMonth, setPreviewMonth] = useState('');
  const currentMonth =
    debug && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(previewMonth)
      ? previewMonth
      : liveMonth;
  const [interactive, setInteractive] = useState(false);
  useEffect(() => {
    setInteractive(true);
    let timer: number;
    const refreshMonth = () => {
      const now = new Date();
      setCurrentMonth(now.toISOString().slice(0, 7));
      // Schedule only to the next UTC midnight. A whole month can exceed
      // the browser's maximum timeout, and sleeping tabs may resume late.
      const midnight = new Date(now);
      midnight.setUTCHours(24, 0, 0, 0);
      clearTimeout(timer);
      timer = window.setTimeout(
        refreshMonth,
        midnight.getTime() - now.getTime()
      );
    };
    refreshMonth();
    window.addEventListener('focus', refreshMonth);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refreshMonth);
    };
  }, []);
  const reader = useTravelStory(groups, currentLocation);
  const { selectedId, listRef, pace } = reader;
  const [homeArrival, setHomeArrival] = useState(0);
  const onSettled = useCallback((id: string) => {
    if (id === currentLocation.id) setHomeArrival((count) => count + 1);
  }, []);
  const selectedVisit = visits.find((v) => v.id === selectedId);
  const journey =
    selectedVisit && groups.find((g) => g.items.includes(selectedVisit));
  const other =
    journey &&
    journeyMemory(
      groups,
      journey.id,
      currentMonth,
      selectedId,
      reader.remembered.get(journey.id)
    )?.destination;
  const paired = other && groups.find((g) => g.items.includes(other));
  const selectedPlace = selectedVisit ?? currentLocation;
  const stateLabel = stateLabels[getVisitState(selectedVisit, currentMonth)];

  return (
    <>
      <div
        className={styles.page}
        data-atlas=""
        data-pace={pace}
        ref={atlas}
        suppressHydrationWarning
      >
        <InitialLighting />
        <canvas
          ref={canvas}
          className={styles.light}
          width={768}
          height={512}
          inert
        />
        <a className={styles.skip} href="#main">
          Skip to content
        </a>
        <TravelMap
          debug={debug}
          interactive={interactive}
          countryPaths={countryPaths}
          selected={selectedPlace}
          reader={reader}
          countryNames={countryNames}
          journey={journey}
          paired={paired}
          onSettled={onSettled}
        />
        <header className={styles.header}>
          <h1 className={styles.sr}>Whereabouts</h1>
          <Link
            className={styles.brand}
            href="/"
            prefetch={false}
            onNavigate={carryLight}
            aria-label="Wen Tjun, back to home"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M2 12h19m-7-7 7 7-7 7" />
            </svg>
            Wen Tjun
          </Link>
        </header>
        <Journal
          groups={groups}
          reader={reader}
          currentMonth={currentMonth}
          interactive={interactive}
        />
        <footer className={styles.edge}>
          {interactive && (
            <Keeper
              debug={debug}
              current={currentLocation}
              selectedId={selectedId}
              pace={pace}
              homeArrival={homeArrival}
              onReturn={() => {
                reader.select(currentLocation.id);
                listRef.current
                  ?.querySelector<HTMLButtonElement>('button[data-stop]')
                  ?.focus({ preventScroll: true });
              }}
            />
          )}
        </footer>
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className={styles.sr}
        >
          {stateLabel} {selectedPlace.city}
          {selectedPlace.city !== selectedPlace.country &&
            `, ${selectedPlace.country}`}
          {selectedVisit && ` · ${formatMonth(selectedVisit.month)}`}
          {selectedVisit?.isResidence && ' · Lived here'}
          {selectedVisit?.note && ` · ${selectedVisit.note}`}
        </div>
      </div>
      {DebugPanel &&
        debug &&
        interactive &&
        ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) &&
        new URLSearchParams(location.search).get('debug') === 'true' && (
          <Suspense fallback={null}>
            <DebugPanel
              tools={debug}
              groups={groups}
              journey={journey}
              reader={reader}
              previewMonth={previewMonth}
              setPreviewMonth={setPreviewMonth}
              currentMonth={currentMonth}
            />
          </Suspense>
        )}
    </>
  );
}
