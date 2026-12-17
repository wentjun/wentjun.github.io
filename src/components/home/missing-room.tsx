'use client';

import Link from 'next/link';
import { useLayoutEffect, useRef } from 'react';
import { Cat } from './cat';
import home from './home.module.css';
import { InitialLighting, useThemeColor } from './initial-lighting';
import { carryLightHome } from './light-preference';
import styles from './missing-room.module.css';
import { attachRoom } from './room';

const greeting = 'You found me.';

export default function MissingRoom() {
  const room = useRef<HTMLElement>(null);
  const cat = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    if (room.current && cat.current && canvas.current)
      return attachRoom(room.current, cat.current, canvas.current);
  }, []);
  useThemeColor(room);

  return (
    <main ref={room} className={home.room} suppressHydrationWarning>
      <InitialLighting />
      <canvas
        ref={canvas}
        className={home.light}
        width={768}
        height={512}
        inert
      />
      <div className={home.content}>
        <div className={`${home.signature} ${styles.greeting}`}>
          <div className={styles.title}>
            <h1>{greeting}</h1>
          </div>
          <div className={home.intro}>
            <p>I couldn’t find that page, though.</p>
          </div>
          <footer className={`${home.links} ${styles.returnHome}`}>
            <Link href="/" prefetch={false} onNavigate={carryLightHome}>
              <svg
                width="1.1em"
                height="1.1em"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M13 8H3m4-4L3 8l4 4" />
              </svg>
              Back home
            </Link>
          </footer>
          <div className={styles.perch}>
            <span
              aria-hidden="true"
              className={home.measure}
              data-greeting={greeting}
            />
            <button
              ref={cat}
              type="button"
              className={home.cat}
              aria-label="Night lighting"
              aria-pressed="false"
              disabled
            >
              <Cat />
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
