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

function VisitLabel({ visit }: { visit: (typeof history)[number] }) {
  return (
    <>
      <span className={styles.visitPlace}>
        <span>{visit.city}</span> <span>{visit.country}</span>
      </span>{' '}
      <time dateTime={visit.month}>{visit.shortMonth}</time>
    </>
  );
}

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
    const refreshMonth = () =>
      setCurrentMonth(new Date().toISOString().slice(0, 7));
    refreshMonth();
    window.addEventListener('focus', refreshMonth);
    return () => window.removeEventListener('focus', refreshMonth);
  }, []);
  const { selectedId, selectPlace, historyRef, mapScrollRef, hasMoreBelow } =
    useTravelStory();
  const historyPanelRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const selectedVisit = history.find((visit) => visit.id === selectedId);
  const pinnedYear = selectedVisit?.month.slice(0, 4);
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
          aria-label="Wen Tjun, back to home"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M13 8H3m4-4L3 8l4 4" />
          </svg>
          Wen Tjun
        </Link>
      </header>
      <main
        id="main"
        tabIndex={-1}
        className={styles.main}
        onKeyDown={(event) => {
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          // Tab moves focus independently of the visit selected by scrolling.
          const focusedId = (event.target as HTMLElement).closest<HTMLElement>(
            '[data-visit]'
          )?.dataset.visit;
          const i = history.findIndex(
            (visit) => visit.id === (focusedId ?? selectedId)
          );
          let next: number;
          switch (event.key) {
            case 'Home':
              next = -1;
              break;
            case 'End':
              next = history.length - 1;
              break;
            case 'ArrowDown':
              next = Math.min(history.length - 1, i + 1);
              break;
            case 'ArrowUp':
              next = Math.max(-1, i - 1);
              break;
            default:
              return;
          }
          event.preventDefault();
          selectPlace(history[next]?.id ?? currentLocation.id);
          const list = historyRef.current;
          const row = list?.querySelectorAll('button')[next];
          (row ?? list)?.focus({ preventScroll: true });
        }}
      >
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
                <h1
                  data-long={selectedPlace.city.length > 12 || undefined}
                  key={selectedId}
                  className={styles.placeTitle}
                >
                  {selectedPlace.city}{' '}
                  <span className={styles.country}>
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
            {pinnedYear && (
              <div className={styles.floatingYear} aria-hidden="true">
                {pinnedYear}
              </div>
            )}
            <section
              tabIndex={interactive ? -1 : 0}
              ref={historyRef}
              className={styles.historyScroll}
              aria-label="Scrollable travel history"
              onFocus={({ target }) => {
                // Firefox can leave a tabbed row partially inside the fade.
                if (target.matches('button:focus-visible'))
                  target.scrollIntoView({
                    block: 'nearest',
                    behavior: 'instant',
                  });
              }}
              data-before={Boolean(pinnedYear)}
              data-after={interactive && hasMoreBelow}
            >
              {years.map((year) => (
                <section key={year} className={styles.year} aria-label={year}>
                  <h2 style={{ opacity: pinnedYear === year ? 0 : undefined }}>
                    {year}
                  </h2>
                  <ol aria-label={`Visits in ${year}`}>
                    {history
                      .filter((visit) => visit.month.startsWith(year))
                      .map((visit) => (
                        <li key={visit.id} data-visit={visit.id}>
                          {interactive ? (
                            <button
                              className={styles.visit}
                              type="button"
                              aria-label={`${visit.city}, ${visit.country}, ${visit.shortMonth} ${year}`}
                              aria-pressed={selectedId === visit.id}
                              onClick={() => selectPlace(visit.id)}
                            >
                              <VisitLabel visit={visit} />
                            </button>
                          ) : (
                            <div className={styles.visit}>
                              <VisitLabel visit={visit} />
                            </div>
                          )}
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
        {selectedVisit && (
          <button
            type="button"
            className={styles.return}
            aria-label={`Back to ${currentLocation.city}`}
            onClick={() => {
              selectPlace(currentLocation.id);
              historyRef.current?.focus({ preventScroll: true });
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M8 13V3M4 7l4-4 4 4" />
            </svg>
            {currentLocation.city}
          </button>
        )}
        <a href="https://www.naturalearthdata.com/about/terms-of-use/">
          Map data: Natural Earth
        </a>
      </footer>
    </div>
  );
}
