'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { preload } from 'react-dom';
import { InitialLighting, useThemeColor } from '../home/initial-lighting';
import { carryLight } from '../home/light-preference';
import { attachAtlasLight } from './atlas-light';
import { currentLocation, formatMonth, getVisitState, visits } from './places';
import TravelMap from './travel-map';
import useTravelStory from './use-travel-story';
import styles from './whereabouts.module.css';

const history = visits
  .map((visit) => ({
    ...visit,
    shortMonth: formatMonth(visit.month).slice(0, 3),
  }))
  .sort((a, b) => b.month.localeCompare(a.month));
const years = [...new Set(history.map((visit) => visit.month.slice(0, 4)))];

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
  useEffect(() => {
    const refreshMonth = () =>
      setCurrentMonth(new Date().toISOString().slice(0, 7));
    refreshMonth();
    window.addEventListener('focus', refreshMonth);
    return () => window.removeEventListener('focus', refreshMonth);
  }, []);
  const { selectedId, selectPlace, historyRef, mapScrollRef, scrollEdges } =
    useTravelStory();
  const historyPanelRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const selectedVisit = history.find((visit) => visit.id === selectedId);
  const selectedPlace = selectedVisit ?? currentLocation;
  const stateLabel = stateLabels[getVisitState(selectedVisit, currentMonth)];

  return (
    <div
      className={styles.page}
      data-atlas=""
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
        onSelect={selectPlace}
        scrollRef={mapScrollRef}
        historyPanelRef={historyPanelRef}
        headerRef={headerRef}
        detailRef={detailRef}
      />
      <header ref={headerRef} className={styles.header}>
        <Link
          className={styles.brand}
          href="/"
          prefetch={false}
          onNavigate={carryLight}
        >
          Wen Tjun<span>.</span>
        </Link>
        <Link
          className={styles.back}
          href="/"
          prefetch={false}
          onNavigate={carryLight}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M13 8H3m4-4L3 8l4 4" />
          </svg>
          Back to home
        </Link>
      </header>
      <main id="main" tabIndex={-1} className={styles.main}>
        <div className={styles.explorer}>
          <div className={styles.mapColumn}>
            <div
              ref={detailRef}
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className={styles.detail}
            >
              <div>
                <p className={styles.status}>
                  {stateLabel}
                  {selectedVisit && ` · ${formatMonth(selectedVisit.month)}`}
                </p>
                <h1 key={selectedId} className={styles.placeTitle}>
                  {selectedPlace.city}{' '}
                  <span>
                    {selectedPlace.city !== selectedPlace.country
                      ? selectedPlace.country
                      : ''}
                  </span>
                </h1>
                {selectedVisit?.note && (
                  <p className={styles.note}>{selectedVisit.note}</p>
                )}
              </div>
            </div>
          </div>
          <section
            ref={historyPanelRef}
            className={styles.history}
            aria-label="Travel history"
          >
            <section
              ref={historyRef}
              className={styles.historyScroll}
              aria-label="Scrollable travel history"
              data-before={scrollEdges.before}
              data-after={scrollEdges.after}
            >
              {years.map((year) => (
                <section key={year} className={styles.year} aria-label={year}>
                  <h2>{year}</h2>
                  <ol aria-label={`Visits in ${year}`}>
                    {history
                      .filter((visit) => visit.month.startsWith(year))
                      .map((visit) => (
                        <li key={visit.id} data-visit={visit.id}>
                          <button
                            type="button"
                            aria-label={`${visit.city}, ${visit.country}, ${visit.shortMonth} ${year}`}
                            aria-pressed={selectedId === visit.id}
                            onClick={() => selectPlace(visit.id)}
                          >
                            <span className={styles.visitPlace}>
                              <span>{visit.city}</span>{' '}
                              <span>{visit.country}</span>
                            </span>{' '}
                            <time dateTime={visit.month}>
                              {visit.shortMonth}
                            </time>
                          </button>
                        </li>
                      ))}
                  </ol>
                </section>
              ))}
            </section>
          </section>
        </div>
      </main>
      <footer className={styles.footer}>
        <a href="https://www.naturalearthdata.com/about/terms-of-use/">
          Map data: Natural Earth
        </a>
      </footer>
    </div>
  );
}
