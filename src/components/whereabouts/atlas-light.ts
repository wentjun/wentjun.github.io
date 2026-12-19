import { createBreeze } from '../home/breeze';
import { activeLight, savedLight } from '../home/light-preference';
import {
  contrast,
  type Light,
  lightingAt,
  setEdgeColor,
  singaporeMinute,
  stillAt,
} from '../home/lighting';
import type { DebugRef } from './atlas-debug';

export function attachAtlasLight(
  atlas: HTMLElement,
  canvas: HTMLCanvasElement,
  debug?: DebugRef
) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let override = savedLight();
  let minute = singaporeMinute();
  let fixed: number | null = null;
  let displayed: Light | undefined;
  const breeze = createBreeze(canvas, present, () => false);

  function present(frame: Light, rendered: boolean) {
    // A gust only changes pixels. Keep the map and list out of those updates.
    if (displayed === frame && rendered) return;
    displayed = rendered ? frame : undefined;
    const dark = frame.sun < 0.5;
    setEdgeColor(atlas, frame);
    atlas.toggleAttribute('data-dark', dark);
    atlas.toggleAttribute('data-rendered', rendered);
    atlas.style.setProperty('--crop-y', `${50 - 35 * frame.sun}%`);
    atlas.style.setProperty('--dusk', `${contrast(frame) * 100}%`);
    if (!rendered) atlas.style.setProperty('--still', stillAt(minute, dark));
  }

  function sync() {
    if (document.hidden) {
      breeze.pause();
      return;
    }
    if (process.env.NODE_ENV === 'development' && fixed !== null) {
      minute = fixed;
      breeze.paint(lightingAt(minute), !reduced.matches);
      return;
    }
    minute = singaporeMinute();
    const natural = lightingAt(minute);
    override = activeLight(override, natural.sun < 0.5);
    if (override) minute = override.night ? 0 : 750;
    breeze.paint(override ? lightingAt(minute) : natural, !reduced.matches);
  }

  if (
    process.env.NODE_ENV === 'development' &&
    debug &&
    'debugBreeze' in breeze
  ) {
    debug.current.light = {
      breeze: breeze.debugBreeze,
      read: () => ({
        minute: Math.floor(minute),
        live: fixed === null && !override,
      }),
      setTime(value) {
        fixed = value;
        // Don't write simulated lighting into the visitor's history entry.
        if (value === null) override = null;
        sync();
      },
    };
  }
  sync();
  const clock = window.setInterval(sync, 15000);
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  return () => {
    if (debug) delete debug.current.light;
    clearInterval(clock);
    reduced.removeEventListener('change', sync);
    document.removeEventListener('visibilitychange', sync);
    breeze.stop();
  };
}
