import { createCanopy } from './canopy';
import { indirectLight, type Light, soft } from './lighting';

export const width = 768;
export const height = 512;

type Frame = {
  light: Light;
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

  return ({ light, time, power, phase }: Frame, data: Uint8ClampedArray) => {
    if (previous !== light) {
      illuminate(light);
      previous = light;
    }
    const { sun } = light;
    const mask = tree.render(light, time, power, phase);
    const dusk = soft((0.36 - Math.abs(sun - 0.5)) / 0.25);
    const tintR = 3 + 28 * sun,
      tintG = 11 + 52 * sun,
      tintB = 21 + 40 * sun;
    for (let y = 0, i = 0; y < height; y++) {
      let pos = (y - tree.y) * tree.width;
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
          const correction =
            dusk *
            delta *
            soft((y / height - 0.09) / 0.21 + (1 - x / width) * 0.4);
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
