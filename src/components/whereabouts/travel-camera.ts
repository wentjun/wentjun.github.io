import type { Journey } from './journeys';
import { currentLocation as home, type Place, visits } from './places';

export const placeKey = (v: Place) => `${v.city}|${v.country}`;
const unique = (items: Place[]) =>
  Array.from(new Map(items.map((v) => [placeKey(v), v])).values());
const world = unique([home, ...visits]);
export const clamp = (x: number, a: number, b: number) =>
  Math.min(b, Math.max(a, x));
const wrap = (u: number, centre: number) =>
  u + 360 * Math.round((centre - u) / 360);

interface Pin {
  site: Place;
  x: number;
  y: number;
  active?: boolean;
  member?: boolean;
  fade: number;
  opacity: number;
}
export interface View {
  w: number;
  h: number;
  goal: { x: number; y: number; dir: number; local: boolean };
  cam: { x: number; y: number; z: number; zy: number };
  scene: string;
  selected: Place;
  pins: Pin[];
  repeat: boolean;
}

// Cut through the largest gap between stops so trips crossing the
// antimeridian fit the same way as those crossing Greenwich.
function longitudeBounds(area: Place[]) {
  const sorted = area.map((v) => v.longitude).sort((a, b) => a - b);
  let start = sorted[0],
    end = sorted[sorted.length - 1];
  let gap = start + 360 - end;
  for (let i = 1; i < sorted.length; i++) {
    const next = sorted[i] - sorted[i - 1];
    if (next > gap) {
      gap = next;
      start = sorted[i];
      end = sorted[i - 1] + 360;
    }
  }
  return [start, end];
}

export function layoutJourney(
  w: number,
  h: number,
  compact: boolean,
  selected: Place,
  journey: Journey | undefined,
  paired: Journey | undefined,
  previous?: View
): View {
  const id = journey?.id ?? home.id;
  const scene = paired ? [id, paired.id].sort().join('/') : id;
  const city = placeKey(selected);
  const repeat =
    !!previous &&
    placeKey(previous.selected) === city &&
    previous.selected.id !== selected.id;
  const local =
    scene === previous?.scene && w === previous.w && h === previous.h;
  const items = journey?.items ?? [selected];
  let cam = local ? previous.cam : undefined;
  if (!cam) {
    const area = unique([...items, ...(paired?.items ?? [])]);
    const [x0, x1] = longitudeBounds(area);
    const ys = area.map((v) => -v.latitude);
    const y0 = Math.min(...ys),
      y1 = Math.max(...ys);
    const midLat = (y0 + y1) / 2;
    // Standard parallel through the trip midpoint, bounded at the poles.
    const aspect = Math.max(0.01, Math.cos((midLat * Math.PI) / 180));
    const short = Math.min(w, h);
    // On short phones leave a full ring below the wordmark's 44px
    // hit area. Keep the same bounds for every stop in a paired trip.
    const clearance = Math.min(67, h * 0.5);
    const zy =
      selected.id === home.id
        ? Math.min(w / 3.15, h / 2.42, 300)
        : area.length === 1
          ? clamp(short / 7.5, 19, 115)
          : Math.min(
              (w * 0.65) / Math.max(0.01, (x1 - x0) * aspect),
              (h * (compact ? 0.54 : 0.58)) / Math.max(0.01, y1 - y0),
              compact
                ? Math.max(1, h - clearance - 14) / Math.max(0.01, y1 - y0)
                : Infinity,
              short / 1.75
            );
    const z = zy * aspect;
    const cx = w * (compact ? 0.5 : 0.54),
      cy = compact
        ? Math.max(h * 0.55, clearance + ((y1 - y0) * zy) / 2)
        : h * 0.49;
    cam = { x: (x0 + x1) / 2 - cx / z, y: midLat - cy / zy, z, zy };
  }
  const { x, y, z, zy } = cam;
  const project = (v: Place) => ({
    x: (wrap(v.longitude, x + w / (2 * z)) - x) * z,
    y: (-v.latitude - y) * zy,
  });
  const here = project(selected);
  const dir = previous
    ? Math.sign(longitudeDelta(previous.selected, selected)) ||
      Math.sign(previous.selected.latitude - selected.latitude) ||
      1
    : 1;
  const members = new Set(items.map(placeKey));
  const pins: Pin[] = world
    .filter((site) => placeKey(site) !== city)
    .map((site) => {
      const { x, y } = project(site);
      const edge = Math.min(
        compact ? x : x - 36,
        w - x,
        y - (compact ? 53 : 8),
        h - y
      );
      const member = members.has(placeKey(site));
      const clearance = clamp(
        (Math.hypot(x - here.x, y - here.y) - 10) / 10,
        0.35,
        1
      );
      const fade = clamp((edge - 5) / Math.min(60, h * 0.16), 0, 1);
      return {
        site,
        x,
        y,
        member,
        fade,
        opacity: fade * clearance * (member ? 1 : 0.39),
      };
    });
  pins.push({ ...here, site: selected, active: true, opacity: 1, fade: 1 });
  return {
    w,
    h,
    goal: { ...here, dir, local },
    cam,
    scene,
    selected,
    pins,
    repeat,
  };
}

function longitudeDelta(from: Place, to: Place) {
  return wrap(to.longitude, from.longitude) - from.longitude;
}

export function animateJourney(
  view: View,
  past: View,
  express: boolean,
  front: HTMLElement,
  back: HTMLElement,
  pin: HTMLElement
) {
  const { w, cam, goal } = view;
  const distance = Math.hypot(
    longitudeDelta(past.selected, view.selected),
    view.selected.latitude - past.selected.latitude
  );
  const far = distance * Math.min(cam.z, past.cam.z) > w * 0.95;
  const cross =
    !goal.local &&
    (far || cam.z / past.cam.z > 1.7 || cam.z / past.cam.z < 0.61);
  const quick = express && !goal.local;
  const duration = quick
    ? 215
    : cross
      ? 720
      : !goal.local
        ? 420
        : view.repeat
          ? 260
          : 215;
  const options = {
    duration,
    easing: quick
      ? 'cubic-bezier(.16,.78,.24,1)'
      : 'cubic-bezier(.24,.06,.16,1)',
  };
  if (goal.local)
    return [
      pin.animate(
        [{ opacity: view.repeat ? 0.76 : 0.45 }, { opacity: 1 }],
        options
      ),
    ];

  const transform = (x: number, y: number, z: number, sy = z) =>
    `translate3d(${x}px,${y}px,0) scale(${z},${sy})`;
  const rest = { opacity: 1, transform: 'none' };
  let enter: string, leave: string;
  if (quick || cross) {
    const shift =
      goal.dir * (quick ? Math.min(w * 0.024, 13) : clamp(w * 0.052, 15, 68));
    leave = transform(-shift, 0, quick ? 1 : 0.987);
    enter = transform(shift, 0, quick ? 1 : 1.014);
  } else {
    const dx = wrap(cam.x, past.cam.x) - past.cam.x,
      dy = cam.y - past.cam.y;
    leave = transform(
      -dx * cam.z,
      -dy * cam.zy,
      cam.z / past.cam.z,
      cam.zy / past.cam.zy
    );
    enter = transform(
      dx * past.cam.z,
      dy * past.cam.zy,
      past.cam.z / cam.z,
      past.cam.zy / cam.zy
    );
  }
  return [
    front.animate([{ opacity: 0, transform: enter }, rest], options),
    back.animate([rest, { opacity: 0, transform: leave }], {
      ...options,
      duration: quick ? 185 : cross ? duration * 0.82 : duration,
    }),
  ];
}
