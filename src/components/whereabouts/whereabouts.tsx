'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { preload } from 'react-dom';
import { InitialLighting, useThemeColor } from '../home/initial-lighting';
import { carryLight } from '../home/light-preference';
import { attachAtlasLight } from './atlas-light';
import Journal from './journal';
import { buildJourneys } from './journeys';
import { currentLocation, formatMonth, getVisitState, visits } from './places';
import TravelMap from './travel-map';
import { useTravelStory } from './use-travel-story';
import styles from './whereabouts.module.css';

const groups = buildJourneys(visits);
const stateLabels = {
  current: 'Currently in',
  past: 'Was in',
  future: 'Heading to',
};

export default function Whereabouts({
  initialMonth,
  countryPaths,
}: {
  initialMonth: string;
  countryPaths: Record<string, string>;
}) {
  // Include the map hint in the initial HTML, before viewport measurement.
  preload('/world-map.svg', { as: 'image' });

  const atlas = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (atlas.current && canvas.current)
      return attachAtlasLight(atlas.current, canvas.current);
  }, []);
  useThemeColor(atlas);

  const [currentMonth, setCurrentMonth] = useState(initialMonth);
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
  const mapScrollRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const selectedVisit = visits.find((v) => v.id === selectedId);
  const selectedPlace = selectedVisit ?? currentLocation;
  const stateLabel = stateLabels[getVisitState(selectedVisit, currentMonth)];

  return (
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
        countryPaths={countryPaths}
        selected={selectedPlace}
        scrollRef={mapScrollRef}
        historyPanelRef={listRef}
        headerRef={headerRef}
        detailRef={detailRef}
      />
      <div ref={detailRef} data-map-boundary="" className={styles.boundary} />
      <header ref={headerRef} className={styles.header}>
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
        {interactive && selectedVisit && (
          <button
            className={styles.return}
            type="button"
            aria-label={`Back to ${currentLocation.city}`}
            onClick={() => {
              reader.select(currentLocation.id);
              listRef.current
                ?.querySelector<HTMLButtonElement>('button[data-stop]')
                ?.focus({ preventScroll: true });
            }}
          >
            {currentLocation.city}
          </button>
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
  );
}
