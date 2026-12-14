import type { CatBody } from '../home/cat-motion';
import { soft } from '../home/lighting';

// SVG coordinates relative to the pin. Only the upper leg bends with the hips;
// the hind paws and the paw supporting the chest stay on the ground.
export function silhouette(x = 0, y = 0, bend = 0, tip = 0) {
  return {
    back: `M106 -39 C126 ${-45 + y * 0.45} ${131 + x} ${-53 + y} ${145 + x} ${-65 + y}
   C${163 + x} ${-80 + y} ${190 + x} ${-73 + y} ${199 + x} ${-54 + y}
   C${208 + x} ${-38 + y * 0.92} ${206 + x * 0.65} ${-25 + y * 0.64} 206 -11
   Q206 1 216 11 Q233 13 230 26 Q229 33 220 33 L206 33 Q197 33 191 25 L173 2 Q150 9 132 11 Q117 15 105 12 L86 -3 L88 -32Z`,
    thigh: `M${181 + x} ${-55 + y} C${200 + x} ${-43 + y} ${190 + x * 0.5} ${-19 + y * 0.5} 178 -6
   Q167 5 176 16 C185 23 182 32 173 33 L148 33 C138 33 135 24 144 19 L153 14
   C144 -3 ${140 + x * 0.6} ${-9 + y * 0.5} ${142 + x * 0.7} ${-24 + y * 0.55}
   C${145 + x} ${-43 + y} ${163 + x} ${-62 + y} ${181 + x} ${-55 + y}Z`,
    seam: `M109 21Q133 15 140 -5M153 14Q${136 + x * 0.55} ${-18 + y * 0.6} ${151 + x} ${-43 + y}
   M150 32Q150 27 153 25M158 32Q158 28 161 26M212 32Q212 28 215 26`,
    tail: `M${193 + x} ${-41 + y} C${227 + x + 12 * bend} ${-82 + y + 8 * bend} ${190 + x + 23 * bend} ${-99 + y + 3 * bend} ${214 + x + 22 * bend} ${-109 + y + 4 * bend}
   C${235 + x + 20 * bend + 3 * tip} ${-118 + y + 10 * tip} ${248 + x + 6 * bend + 12 * tip} ${-94 + y + 18 * tip} ${233 + x + 2 * bend + 9 * tip} ${-81 + y + 16 * tip}`,
  };
}

type Keys = [number, number][];
// Time in ms, displacement. The tail tip trails the bend by 110ms.
const hips: Keys = [
  [0, 0],
  [280, 0.5],
  [480, -0.62],
  [655, 0.68],
  [805, -0.39],
  [985, 0.14],
  [1200, 0],
];
const swish: Keys = [
  [0, 0],
  [310, 0.93],
  [620, -0.56],
  [890, 0.17],
  [1330, 0],
];
const paw: Keys = [
  [0, 0],
  [260, -0.085],
  [418, 0.242],
  [520, 0.21],
  [675, 0.045],
  [840, 0.11],
  [1220, 0],
];
const nod: Keys = [
  [0, 0],
  [245, 2],
  [440, 7],
  [695, 4],
  [1200, 0],
];
function sample(keys: Keys, time: number) {
  let i = 1;
  while (i < keys.length - 1 && time > keys[i][0]) i++;
  const [a, v] = keys[i - 1],
    [b, w] = keys[i];
  return v + (w - v) * soft((time - a) / (b - a));
}

export function createPlayBody(cat: HTMLElement): CatBody {
  const tail = cat.querySelector<SVGPathElement>('[data-map-tail]');
  const back = cat.querySelector<SVGPathElement>('[data-back]');
  const thigh = cat.querySelector<SVGPathElement>('[data-thigh]');
  const seam = cat.querySelector<SVGPathElement>('[data-seam]');
  const reach = cat.querySelector<SVGGElement>('[data-reach]');
  const head = cat.querySelector<SVGGElement>('[data-nod]');
  let frame = 0;
  function draw(paths: ReturnType<typeof silhouette>, extend = 0, lean = 0) {
    back?.setAttribute('d', paths.back);
    thigh?.setAttribute('d', paths.thigh);
    seam?.setAttribute('d', paths.seam);
    tail?.setAttribute('d', paths.tail);
    const lift = extend < 0 ? -extend * 115 : -extend * 19;
    if (reach)
      reach.style.transform = `rotate(${lift}deg) scaleX(${1 + extend})`;
    if (head)
      head.style.transform = `translate(${-lean * 0.48}px,${lean}px) rotate(${-lean * 0.7}deg)`;
  }
  function stop() {
    cancelAnimationFrame(frame);
    delete cat.dataset.play;
    draw(silhouette());
  }
  function play(action: Parameters<CatBody['play']>[0]) {
    cancelAnimationFrame(frame);
    cat.dataset.play = action;
    const start = performance.now();
    let last = -100;
    function tick(now: number) {
      const t = now - start;
      if (t - last >= (action === 'nap' ? 54 : 22)) {
        last = t;
        if (action === 'nap' || action === 'wake') {
          const depth = action === 'nap' ? soft(t / 1500) : 1 - soft(t / 730);
          const breath =
            action === 'nap'
              ? Math.sin(((t - 1500) * Math.PI) / 1890) * soft((t - 1400) / 680)
              : 0;
          draw(
            silhouette(
              depth,
              depth * 24 - 3.1 * breath,
              0.48 * depth + 0.035 * breath,
              0.6 * depth + 0.07 * breath
            ),
            0,
            depth * 10 - 1.5 * breath
          );
          if (action === 'wake' && t >= 730) return stop();
        } else {
          const beat = action === 'hunt' ? sample(hips, t) : 0;
          const phase = action === 'hunt' ? t - 530 : t;
          const flick = action === 'flick';
          const bend = sample(swish, phase),
            tip = sample(swish, phase - 110);
          draw(
            silhouette(
              beat * 10,
              -beat * 4,
              flick ? bend : bend * 0.64 + beat * 0.48,
              flick ? tip : tip * 0.69 + beat * 0.33
            ),
            flick ? 0 : sample(paw, phase),
            flick ? 0 : sample(nod, phase)
          );
          if (phase >= 1450) return stop();
        }
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  return { play, stop, night: () => !!cat.closest('[data-dark]') };
}
