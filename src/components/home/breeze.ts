import type { Light } from './lighting';
import type { FrameRequest, FrameResult, LightTransition } from './projection';

// Keep at most one frame in flight. A slow device draws the latest pose
// instead of playing back missed frames or delaying a second cat tap.
export function createBreeze(
  canvas: HTMLCanvasElement,
  present: (light: Light, rendered: boolean, shade?: number[]) => void,
  onGust: () => boolean
) {
  const context = canvas.getContext('2d');
  let unavailable =
    !context ||
    typeof Worker === 'undefined' ||
    typeof OffscreenCanvas === 'undefined';
  let worker: Worker | undefined;
  let pixels: ImageData | undefined;
  let requested: Light;
  let transition: LightTransition | undefined;
  let sent: Light | undefined;
  let moving = false;
  let timer = 0;
  let hasFrame = false;
  let nextGust = 0;
  let pausedAt: number | undefined;
  let gust:
    | {
        start: number;
        power: number;
        phase: number;
        speed: number;
        respond: boolean;
      }
    | undefined;

  function pause() {
    // Keep the canvas and its ink together while the worker restarts.
    // Freeze both the current branch pose and any remaining quiet time.
    pausedAt ??= performance.now();
    clearTimeout(timer);
    worker?.terminate();
    worker = undefined;
    sent = undefined;
    pixels = undefined;
  }

  function stop() {
    pause();
    pausedAt = undefined;
    nextGust = 0;
    gust = undefined;
  }

  function fallback() {
    unavailable = true;
    stop();
    present(requested, false);
  }

  let opening = true;
  function schedule(delay: number) {
    nextGust = performance.now() + delay;
    timer = window.setTimeout(() => {
      nextGust = 0;
      const strength = opening
        ? 0.78 + Math.random() * 0.32
        : 0.48 + Math.random() * 0.65;
      gust = {
        start: performance.now(),
        respond: strength > 0.84 && Math.random() < 0.46,
        power: strength * (0.6 + 0.4 * requested.sun),
        phase: Math.random() * Math.PI * 2,
        speed:
          (opening ? 1 : 0.85 + Math.random() * 0.32) *
          (0.8 + 0.2 * requested.sun),
      };
      opening = false;
      draw();
    }, delay);
  }

  function resume() {
    if (!moving) {
      gust = undefined;
      nextGust = 0;
    } else if (pausedAt !== undefined && gust) {
      gust.start += performance.now() - pausedAt;
    } else if (pausedAt !== undefined && nextGust) {
      schedule(Math.max(0, nextGust - pausedAt));
    } else {
      opening = true;
      schedule(700 + Math.random() * 1800);
    }
    pausedAt = undefined;
  }

  let started = 0;
  function draw() {
    if (!pixels || !worker || document.hidden) return;
    started = performance.now();
    let time = gust ? ((started - gust.start) * gust.speed) / 1000 : 0;
    if (time >= 6.5) {
      time = 0;
      gust = undefined;
      schedule(
        requested.sun < 0.5
          ? 20000 + Math.random() * 20000
          : 10000 + Math.random() * 16000
      );
    }
    const light = requested === sent ? undefined : requested;
    sent = requested;
    const request: FrameRequest = {
      pixels,
      light,
      transition,
      time,
      power: gust?.power ?? 1,
      phase: gust?.phase ?? 0,
    };
    try {
      worker.postMessage(request, [pixels.data.buffer]);
      pixels = undefined;
    } catch {
      fallback();
    }
  }

  function start() {
    const active = new Worker(new URL('./breeze.worker.ts', import.meta.url));
    worker = active;
    active.onmessage = ({ data }: MessageEvent<FrameResult | null>) => {
      if (worker !== active) return;
      if (!data || !context) return fallback();
      pixels = data.pixels;
      if (!sent) {
        resume();
        draw();
        return;
      }
      context.putImageData(pixels, 0, 0);
      hasFrame = true;
      present(sent, true, data.shade);
      if (gust?.respond) {
        const time = ((started - gust.start) * gust.speed) / 1000;
        if (time > 2.18 && time < 3.35 && onGust()) gust.respond = false;
      }
      if (sent !== requested) draw();
      else if (gust)
        timer = window.setTimeout(
          draw,
          Math.max(0, 1000 / 30 - (performance.now() - started))
        );
    };
    active.onerror = active.onmessageerror = () => {
      if (worker === active) fallback();
    };
  }

  function paint(light: Light, animate: boolean, region?: LightTransition) {
    requested = light;
    transition = region;
    if (unavailable) return present(light, false);
    if (worker && moving !== animate) stop();
    moving = animate;
    if (!worker) {
      if (!hasFrame) present(light, false);
      try {
        start();
      } catch {
        fallback();
      }
    } else {
      if (!sent && !hasFrame) present(light, false);
      if (gust) clearTimeout(timer);
      draw();
    }
  }
  const api = {
    paint,
    pause,
    stop,
  };

  if (process.env.NODE_ENV === 'development') {
    return {
      ...api,
      debugBreeze: {
        play() {
          if (!moving || !worker || !sent || document.hidden) return;
          clearTimeout(timer);
          nextGust = 0;
          opening = false;
          gust = {
            start: performance.now(),
            power: 1.13,
            phase: 2,
            speed: 1,
            respond: true,
          };
          draw();
        },
        get active() {
          return !!gust;
        },
        get ready() {
          return !!worker && !!sent && moving && hasFrame;
        },
      },
    };
  }
  return api;
}
