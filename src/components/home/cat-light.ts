import { type Light, soft } from './lighting';

export function createCatLight(cat: HTMLButtonElement) {
  const tint = cat.querySelector('feFlood');
  const stops = cat.querySelectorAll('stop');
  const irises = cat.querySelectorAll('circle');
  let last: Light | undefined;

  return (light: Light, shade?: number[]) => {
    const { sun, red, blue } = light;
    const amber = soft((red - blue) / 112) * sun;
    const moon = 1 - sun;
    if (last !== light) {
      last = light;
      const dilation = soft(moon);
      cat.style.setProperty(
        '--radius',
        `${2.35 + 2.48 * dilation + 0.29 * amber}px`
      );
      cat.style.setProperty('--aperture', String(0.68 + 0.32 * dilation));
      const color = [
        183 + 59 * sun + 13 * amber,
        213 + 21 * sun - 69 * amber,
        255 - 29 * sun - 139 * amber,
      ]
        .map(Math.round)
        .join(' ');
      tint?.setAttribute('flood-color', `rgb(${color})`);
      tint?.setAttribute(
        'flood-opacity',
        String(0.13 + 0.33 * amber + 0.18 * moon)
      );
      cat.style.setProperty(
        '--edge-tone',
        `rgb(${color} / ${0.12 + 0.06 * amber + 0.46 * moon})`
      );
      cat.style.setProperty(
        '--paw-shadow',
        `rgb(20 10 6 / ${0.25 + 0.1 * amber + 0.12 * moon})`
      );
    }

    // Keep the silhouette dark even where the leaves let the sun through.
    const cover = (i: number) => soft((shade?.[i] ?? 0) / (60 + moon * 42));
    const sky = [5 + 15 * amber, 6 + 5 * amber, 5 + 9 * moon];
    stops.forEach((stop, i) => {
      const f = 0.82 - cover(i) * 1.14;
      const rgb = [10, 9, 10].map((c, j) => Math.round(c + sky[j] * f));
      const color = `rgb(${rgb.join(' ')})`;
      if (stop.getAttribute('stop-color') !== color)
        stop.setAttribute('stop-color', color);
    });
    irises.forEach((iris, i) => {
      const v = cover(i ? 6 : 3);
      iris.setAttribute(
        'fill',
        `rgb(${255 - Math.round(v * 35)} ${194 - Math.round(v * 26)} 60)`
      );
    });
  };
}
