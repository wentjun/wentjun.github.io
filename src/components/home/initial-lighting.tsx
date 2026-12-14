import { type RefObject, useLayoutEffect, useSyncExternalStore } from 'react';
import { daylight, initialLighting } from './lighting';

export function useThemeColor(surface: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const element = surface.current;
    if (!element) return;
    document.getElementById('initial-theme')?.remove();
    document.getElementById('initial-page-color')?.remove();
    // Next can stream a replacement viewport tag after the route has mounted.
    // Match it to the displayed frame, including on a workerless first paint.
    const syncTheme = () => {
      const color = element.dataset.edgeColor ?? daylight;
      document.documentElement.style.setProperty('--color-page', color);
      const theme = document.querySelector<HTMLMetaElement>(
        'meta[name="theme-color"]'
      );
      if (theme && theme.content !== color) theme.content = color;
    };
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.head, { childList: true });
    observer.observe(element, { attributeFilter: ['data-edge-color'] });
    syncTheme();
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--color-page');
    };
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
