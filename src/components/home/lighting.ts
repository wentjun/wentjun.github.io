export const daylight = '#cedbd8';
export const nightfall = '#121e2e';

function stop(
  minute: number,
  sun: number,
  r: number,
  g: number,
  b: number,
  red: number,
  green: number,
  blue: number,
  slope: number,
  sill: number,
  stretch: number,
  drop: number,
  skew: number,
  blur: number,
  strength: number
) {
  return {
    minute,
    light: {
      sun,
      r,
      g,
      b,
      red,
      green,
      blue,
      slope,
      sill,
      stretch,
      drop,
      skew,
      blur,
      strength,
    },
  };
}

export type Light = ReturnType<typeof stop>['light'];

// The browser margins have no window or foliage. Tint the two wall bases
// with the same ambient shift and indirect light as the shaded projection.
const channels = [1, 3, 5].map((i) => ({
  day: parseInt(daylight.slice(i, i + 2), 16),
  night: parseInt(nightfall.slice(i, i + 2), 16),
}));
export const indirectLight = 0.19;

export function edgeColor({ sun, r, g, b, red, green, blue }: Light) {
  const ambient = [r, g, b];
  const incident = [red, green, blue];
  return (
    '#' +
    channels
      .map(({ day, night }, i) => {
        const value =
          night +
          (day - night) * sun +
          ambient[i] +
          indirectLight * incident[i];
        return Math.max(0, Math.min(255, Math.round(value)))
          .toString(16)
          .padStart(2, '0');
      })
      .join('')
  );
}

export function setEdgeColor(surface: HTMLElement, frame: Light) {
  const color = edgeColor(frame);
  if (surface.dataset.edgeColor !== color) surface.dataset.edgeColor = color;
}

// Local minute, daylight, ambient shift, incident light, window, foliage.
// The last stop repeats midnight so the projection wraps continuously.
// biome-ignore format: keep the lighting schedule readable by column.
const stops = [
  stop(   0, 0, 0, 0, 0, 0, 0, 0, 0.36, 0.74, 0, 0, 0, 0, 1),
  stop( 270, 0, -3, -3, -3, 0, 0, 0, 0.41, 0.67, 0.02, 0.02, -0.02, 0.4, 0.96),
  stop( 345, 0.06, -4, 0, 10, 9, 7, 12, 0.58, 0.58, 0.09, 0.08, -0.04, 1.7, 0.82),
  stop( 382, 0.23, -5, 1, 14, 38, 19, 15, 0.66, 0.56, 0.15, 0.18, -0.08, 3.3, 0.56),
  stop( 405, 0.51, 0, 0, 0, 55, 28, 13, 0.73, 0.55, 0.17, 0.26, -0.11, 3.5, 0.56),
  stop( 435, 0.79, -8, -4, -3, 70, 38, 8, 0.79, 0.52, 0.16, 0.28, -0.12, 2.2, 0.88),
  stop( 490, 0.93, -8, -8, -10, 51, 29, 4, 0.76, 0.53, 0.13, 0.22, -0.1, 1.1, 1.03),
  stop( 590, 1, -7, -3, -3, 24, 14, 3, 0.64, 0.59, 0.06, 0.11, -0.06, 0.5, 0.97),
  stop( 750, 1, 0, 0, 0, 0, 0, 0, 0.4, 0.69, 0, 0, 0, 0, 1),
  stop( 910, 1, -6, -9, -12, 22, 18, 5, 0.31, 0.7, 0.1, 0.05, 0.04, -0.5, 1.12),
  stop(1010, 0.97, -15, -18, -21, 57, 34, 2, 0.23, 0.67, 0.21, 0.13, 0.07, -0.4, 1.19),
  stop(1070, 0.93, -19, -22, -29, 87, 44, -3, 0.17, 0.62, 0.31, 0.21, 0.09, 0.1, 1.15),
  stop(1110, 0.86, -15, -23, -25, 111, 52, -10, 0.12, 0.55, 0.38, 0.28, 0.11, 0.9, 1.06),
  stop(1130, 0.74, -1, -15, -13, 99, 39, 3, 0.1, 0.47, 0.4, 0.32, 0.12, 2.1, 0.8),
  stop(1140, 0.54, 1, 0, 2, 71, 25, 12, 0.09, 0.42, 0.39, 0.3, 0.12, 3.2, 0.53),
  stop(1150, 0.25, -7, 2, 23, 38, 14, 16, 0.09, 0.38, 0.25, 0.19, 0.08, 3.6, 0.62),
  stop(1175, 0.09, -4, 0, 18, 8, 4, 11, 0.16, 0.4, 0.06, 0.05, 0.02, 1.4, 0.84),
  stop(1210, 0.02, 0, 1, 5, 0, 0, 0, 0.24, 0.49, 0, 0, 0, 0, 1),
  stop(1280, 0, 0, 0, 0, 0, 0, 0, 0.36, 0.74, 0, 0, 0, 0, 1),
  stop(1440, 0, 0, 0, 0, 0, 0, 0, 0.36, 0.74, 0, 0, 0, 0, 1),
];

export function singaporeMinute(now = Date.now()) {
  return (now / 60000 + 480) % 1440;
}

export function soft(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export function blend(from: Light, to: Light, t: number): Light {
  if (t <= 0) return from;
  if (t >= 1) return to;
  const result = { ...from };
  for (const key of Object.keys(from) as (keyof Light)[]) {
    result[key] = from[key] + (to[key] - from[key]) * t;
  }
  return result;
}

export function lightingAt(minute: number) {
  let i = 1;
  while (i < stops.length - 1 && stops[i].minute < minute) i++;
  const a = stops[i - 1],
    b = stops[i];
  return blend(
    a.light,
    b.light,
    soft((minute - a.minute) / (b.minute - a.minute))
  );
}

export function contrast({ sun, red }: Light) {
  return sun >= 0.5
    ? 1 - soft((sun - 0.74) / 0.26) * (1 - 0.17 * Math.min(1, red / 48))
    : 1 - soft((0.35 - sun) / 0.27);
}

// Sample the same projection as the worker, more densely at twilight.
// Keep the two sets separate so the fallback always suits the text colour.
export const stillMinutes = [
  0, 270, 345, 365, 382, 394, 402, 405, 420, 435, 490, 590, 750, 910, 1010,
  1070, 1110, 1130, 1140, 1142, 1143, 1146, 1150, 1175, 1210,
];
const dayStills = stillMinutes.filter((m) => lightingAt(m).sun >= 0.5);
const nightStills = [
  ...stillMinutes.filter((m) => lightingAt(m).sun < 0.5),
  1440,
];

export function stillAt(minute: number, dark: boolean) {
  const times = dark ? nightStills : dayStills;
  const nearest = times.reduce((a, b) =>
    Math.abs(minute - a) <= Math.abs(minute - b) ? a : b
  );
  return `url("/room/stills/${nearest % 1440}.webp")`;
}

// Static export has no request-time clock. Seed the CSS fallback before
// the wall is parsed, from the same stops as the hydrated renderer.
const curve = stops.map(({ minute, light }) => [minute, light.sun]);
const stillColors = Object.fromEntries(
  stillMinutes.map((minute) => [minute, edgeColor(lightingAt(minute))])
);
export const initialLighting = `(() => {
  const local = Date.now()/60000 + 480;
  let minute = local % 1440;
  const stops = ${JSON.stringify(curve)};
  const i = stops.findIndex(([time]) => time > minute);
  const a = stops[i-1], b = stops[i];
  const t = (minute-a[0])/(b[0]-a[0]);
  const f = t*t*(3-2*t);
  let sun = a[1]+(b[1]-a[1])*f;
  const view = document.defaultView;
  if (view?.location.pathname === '/') {
    try {
      const value = view.sessionStorage.getItem('returnLight');
      if (value) {
        view.sessionStorage.removeItem('returnLight');
        const { night, period, expires } = JSON.parse(value);
        if (expires > Date.now() && typeof night === 'boolean' &&
            typeof period === 'number' && !view.history.state?.roomLight) {
          view.history.replaceState({ ...view.history.state, roomLight: { night, period } }, '');
        }
      }
    } catch {}
  }
  const saved = view?.history.state?.roomLight;
  if (typeof saved?.night === 'boolean' && saved.night !== (sun < .5)
      && saved.period === Math.floor((local + (saved.night ? 0 : 720))/1440)) {
    minute = saved.night ? 0 : 750;
    sun = saved.night ? 0 : 1;
  }
  const room = document.currentScript.parentElement;
  room.toggleAttribute('data-dark',sun<.5);
  const times = sun<.5 ? ${JSON.stringify(nightStills)} : ${JSON.stringify(dayStills)};
  const nearest = times.reduce((a,b)=>Math.abs(minute-a)<=Math.abs(minute-b)?a:b);
  room.style.setProperty('--still','url("/room/stills/'+nearest%1440+'.webp")');
  room.style.setProperty('--sun',String(sun));
  room.style.setProperty('--crop-y',(50-35*sun)+'%');
  room.style.setProperty('--dusk',Math.abs(sun-.5)<.32?'100%':'0%');
  // Keep the exported root and meta attributes intact for hydration.
  const theme = document.querySelector('meta[name="theme-color"]');
  const color = ${JSON.stringify(stillColors)}[nearest%1440];
  if (theme && color !== theme.content) {
    const tint = theme.cloneNode();
    tint.id = 'initial-theme';
    tint.content = color;
    const style = document.createElement('style');
    style.id = 'initial-page-color';
    style.textContent = ':root{--color-page:'+color+'}';
    theme.before(tint,style);
  }
})();`;
