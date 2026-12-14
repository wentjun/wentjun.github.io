import { type RefObject, useLayoutEffect, useSyncExternalStore } from 'react';
import { daylight, initialLighting, nightfall } from './lighting';

export function useThemeColor(surface: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const element = surface.current;
    if (!element) return;
    document.getElementById('initial-night-theme')?.remove();
    // Next can stream a replacement viewport tag after the route has mounted.
    // Match it to the displayed frame, including on a workerless first paint.
    const syncTheme = () => {
      const theme = document.querySelector<HTMLMetaElement>(
        'meta[name="theme-color"]'
      );
      if (theme)
        theme.content = element.hasAttribute('data-dark')
          ? nightfall
          : daylight;
    };
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.head, { childList: true });
    observer.observe(element, { attributeFilter: ['data-dark'] });
    syncTheme();
    return () => observer.disconnect();
  }, [surface]);
}

// Only the HTML parser runs the pre-paint script. Client navigations use
// a layout effect instead of creating an inert script element.
const subscribe = () => () => {};

export function InitialLighting() {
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
