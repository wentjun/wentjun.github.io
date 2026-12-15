import { createCanopy } from './canopy';
import { indirectLight, type Light, soft } from './lighting';
import { createTextMasks, type TextFade } from './text-mask';

export const width = 768;
export const height = 512;

// Wall coordinates for the broad twilight fade and optional text masks.
export type LightTransition = {
  text?: TextFade;
  top: number;
  right: number;
  fadeX: number;
  fadeY: number;
  lower: number;
  range: number;
};

type Frame = {
  light: Light;
  transition?: LightTransition;
  time: number;
  power: number;
  phase: number;
};

export type FrameRequest = Omit<Frame, 'light'> & {
  light?: Light;
  pixels: ImageData;
};

export type FrameResult = {
  pixels: ImageData;
  shade?: number[];
};

export function createProjection(
  day: Uint8ClampedArray,
  night: Uint8ClampedArray
) {
  const tree = createCanopy();
  const textMasks = createTextMasks(width, height);
  const wall = new Float32Array(width * height * 4);
  let previous: Light | undefined;

  // Cache the stationary light field across a gust. The fourth channel
  // holds the amount of direct light that the leaves can intercept.
  function illuminate(light: Light) {
    const { sun, r, g, b, red, green, blue, slope, sill, blur, strength } =
      light;
    const moon = 1 - sun;
    const edge = 0.032 + 0.013 * blur;
    for (let y = 0, i = 0; y < height; y++) {
      const v = y / height;
      for (let x = 0; x < width; x++, i += 4) {
        const u = x / width;
        const q = sill + slope * (1 - u) - v;
        const aperture = soft(0.5 + q / edge) * soft((0.91 - q) / 0.28);
        const pool =
          (indirectLight + (1 - indirectLight) * aperture) *
          soft((u - 0.15 + 0.32 * v) / 0.58) *
          (1 - 0.58 * v);
        const glow = moon * (0.58 + 0.3 * u + 0.065 * (1 - v));
        wall[i] = day[i] * sun + night[i] * glow + moon * 3 + r + pool * red;
        wall[i + 1] =
          day[i + 1] * sun + night[i + 1] * glow + moon * 5 + g + pool * green;
        wall[i + 2] =
          day[i + 2] * sun + night[i + 2] * glow + moon * 9 + b + pool * blue;
        wall[i + 3] =
          (strength * (1 - Math.min(1, red / 100) * 0.58 * (1 - aperture))) /
          255;
      }
    }
  }

  return (
    { light, time, power, phase, transition }: Frame,
    data: Uint8ClampedArray
  ) => {
    if (previous !== light) {
      illuminate(light);
      previous = light;
    }
    const { sun } = light;
    const mask = tree.render(light, time, power, phase);
    const distance = Math.abs(sun - 0.5);
    const dusk = soft((0.36 - distance) / 0.25);
    const text = transition?.text;
    const masks = text && textMasks(text.patches);
    const strength = text?.strength ?? 0;
    const broad = strength < 1;
    const local = transition ? 1 - soft(distance / transition.range) : 0;
    const midpoint = transition
      ? 1 - soft(distance / Math.min(0.18, transition.range))
      : 0;
    const tintR = 3 + 28 * sun,
      tintG = 11 + 52 * sun,
      tintB = 21 + 40 * sun;
    for (let y = 0, i = 0; y < height; y++) {
      let pos = (y - tree.y) * tree.width;
      // Interpolate the cached rows as the wide-screen crop moves.
      const row = Math.max(0, y - (text?.offset ?? 0));
      const first = Math.floor(row) * width;
      const second = Math.min(first + width, (height - 1) * width);
      const fraction = row - Math.floor(row);
      const heading =
        broad && transition ? soft((y - transition.top) / transition.fadeY) : 0;
      const body =
        broad && transition ? soft((y - transition.lower + 58) / 52) : 0;
      for (let x = 0; x < width; x++, i += 4, pos++) {
        const shade = mask[pos] * wall[i + 3];
        let red = wall[i] + (tintR - wall[i]) * shade;
        let green = wall[i + 1] + (tintG - wall[i + 1]) * shade;
        let blue = wall[i + 2] + (tintB - wall[i + 2]) * shade;
        if (dusk > 0) {
          // Keep the lettering legible on both sides of the ink switch.
          const luma = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
          const delta =
            sun >= 0.5 ? Math.max(0, 129 - luma) : Math.min(0, 106 - luma);
          const reading = delta + midpoint * (117 - luma - delta);
          let correction = 0;
          if (broad) {
            let weight = soft(
              (y / height - 0.09) / 0.21 + (1 - x / width) * 0.4
            );
            if (transition && local > 0) {
              const name =
                heading * soft((transition.right - x) / transition.fadeX);
              weight += local * (Math.max(body, name) - weight);
            }
            correction = dusk * weight * reading;
          }
          if (masks) {
            const small =
              masks.body[first + x] +
              fraction * (masks.body[second + x] - masks.body[first + x]);
            const large =
              masks.heading[first + x] +
              fraction * (masks.heading[second + x] - masks.heading[first + x]);
            let change = small * reading;
            // The signature can keep some shadow at the ink switch. Ease
            // extremes toward the midtone, giving smaller text priority.
            if (large > small) {
              const difference = luma - 117;
              const common =
                difference / (1 + Math.abs(difference) / 32) - difference;
              const limit =
                sun >= 0.5 ? Math.max(0, 101 - luma) : Math.min(0, 134 - luma);
              change += (large - small) * (limit + midpoint * (common - limit));
            }
            correction += strength * (dusk * change - correction);
          }
          red += correction;
          green += correction;
          blue += correction;
        }
        data[i] = red;
        data[i + 1] = green;
        data[i + 2] = blue;
        data[i + 3] = 255;
      }
    }

    // Sample the same moving canopy along the foreground perch, higher
    // than the projection on the wall. Only nine values leave the worker.
    return Array.from({ length: 9 }, (_, k) => {
      const i = (192 + 3 * k - tree.y) * tree.width + 467 + 11 * k;
      const step = 3 * tree.width;
      return (mask[i - step] + mask[i] + mask[i + step]) / 3;
    });
  };
}
