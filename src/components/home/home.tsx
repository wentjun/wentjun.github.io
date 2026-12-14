'use client';

import Link from 'next/link';
import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { Cat } from './cat';
import { Contact } from './contact';
import styles from './home.module.css';
import { approach, experience, introduction } from './identity';
import { initialLighting } from './lighting';
import { attachRoom } from './room';

const profiles = [
  ['Writing', 'https://www.freecodecamp.org/news/author/wentjun/'],
  ['GitHub', 'https://github.com/wentjun'],
  ['LinkedIn', 'https://www.linkedin.com/in/wentjun/'],
] as const;

// Only the HTML parser runs the pre-paint script. Client navigations use
// attachRoom's layout effect instead of creating an inert script element.
const subscribe = () => () => {};

function InitialLighting() {
  const initial = useSyncExternalStore(
    subscribe,
    () => false,
    () => true
  );
  return initial ? (
    <script
      // biome-ignore lint/security/noDangerouslySetInnerHtml: fixed local clock script with no user input.
      dangerouslySetInnerHTML={{ __html: initialLighting }}
    />
  ) : null;
}

export default function Home() {
  const room = useRef<HTMLElement>(null);
  const cat = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const links = useRef<HTMLElement>(null);
  const whereabouts = useRef<HTMLAnchorElement>(null);
  const keyboardActivation = useRef(false);

  useLayoutEffect(() => {
    document.getElementById('initial-night-theme')?.remove();
    if (room.current && cat.current && canvas.current)
      return attachRoom(room.current, cat.current, canvas.current);
  }, []);

  useLayoutEffect(() => {
    if (history.state?.whereaboutsFocusOrigin !== performance.timeOrigin)
      return;
    const restore = () => {
      if (
        document.activeElement === document.body ||
        document.activeElement === links.current
      ) {
        whereabouts.current?.focus({ preventScroll: true });
      }
    };
    // Native fragment focus can run after React's effects during Back.
    if (location.hash === '#links') {
      const frame = requestAnimationFrame(restore);
      return () => cancelAnimationFrame(frame);
    }
    restore();
  }, []);

  return (
    <main
      ref={room}
      className={styles.room}
      id="main"
      tabIndex={-1}
      suppressHydrationWarning
    >
      <InitialLighting />
      {/* Skip in place so a hash navigation cannot reset the light or reclaim focus on Back. */}
      <Link
        className={styles.skip}
        href="#links"
        prefetch={false}
        onNavigate={(event) => {
          event.preventDefault();
          links.current?.focus();
        }}
      >
        Skip to links
      </Link>
      <canvas
        ref={canvas}
        className={styles.light}
        width={768}
        height={512}
        inert
      />
      <div className={styles.content}>
        <div className={styles.signature}>
          <h1>Wen Tjun</h1>
          <button
            ref={cat}
            type="button"
            className={styles.cat}
            aria-label="Night lighting"
            aria-pressed="false"
            disabled
          >
            <Cat />
          </button>
        </div>
        <div className={styles.intro}>
          <p>
            {introduction}{' '}
            <span className={styles.experience}>
              {experience.apps} <span>{experience.pixels}</span> {experience.ai}
            </span>
          </p>
          <p>{approach}</p>
        </div>
      </div>
      <footer className={styles.footer}>
        <nav
          ref={links}
          className={styles.links}
          id="links"
          tabIndex={-1}
          aria-label="Links and contact"
        >
          <div className={styles.profiles}>
            {profiles.map(([name, url]) => (
              <a
                key={name}
                href={url}
                data-umami-event="profile_click"
                data-umami-event-destination={name.toLowerCase()}
              >
                {name}
              </a>
            ))}
          </div>
          <Link
            ref={whereabouts}
            href="/whereabouts"
            prefetch={false}
            onKeyDown={(event) => {
              // Firefox reports a click count of one even for Enter on a link.
              if (event.key === 'Enter') keyboardActivation.current = true;
            }}
            onPointerDown={() => {
              keyboardActivation.current = false;
            }}
            onBlur={() => {
              keyboardActivation.current = false;
            }}
            onClick={(event) => {
              if (event.detail === 0) keyboardActivation.current = true;
            }}
            onNavigate={() => {
              const whereaboutsFocusOrigin = keyboardActivation.current
                ? performance.timeOrigin
                : null;
              history.replaceState(
                { ...history.state, whereaboutsFocusOrigin },
                ''
              );
            }}
          >
            Whereabouts
          </Link>
          <Contact />
        </nav>
      </footer>
    </main>
  );
}
