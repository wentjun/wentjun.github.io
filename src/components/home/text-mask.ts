import { soft } from './lighting';

type Patch = {
  left: number;
  right: number;
  top: number;
  bottom: number;
  feather: number;
  large: boolean;
};

export type TextFade = {
  patches: Patch[];
  strength: number;
  offset: number;
};

// A range on a text node gives the individual lines, excluding link padding
// and the block box of the span inside the first paragraph. The larger name
// gets separate bounds for each letter so shadows can reach the cat's ears.
export function measureTextPatches(
  room: HTMLElement,
  scale: number,
  xOrigin: number,
  yOrigin: number
) {
  const patches: Patch[] = [];
  const range = document.createRange();
  for (const element of room.querySelectorAll('h1, p, footer a')) {
    const large = element.tagName === 'H1';
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.nodeValue ?? '';
      if (!text.trim()) continue;
      const runs = text.matchAll(large ? /\S/gu : /\S(?:[\s\S]*\S)?/g);
      for (const run of runs) {
        range.setStart(node, run.index);
        range.setEnd(node, run.index + run[0].length);
        for (const rect of range.getClientRects()) {
          if (!rect.width || !rect.height) continue;
          // Insets follow the cap height, x-height and descender of the
          // signature. Keep a little extra room around the smaller text.
          const h = rect.height / scale;
          const pad = large ? 1.5 : 2;
          const top = (rect.top - yOrigin) / scale;
          const cap = /[A-Zj]/.test(run[0]);
          patches.push({
            large,
            left: (rect.left - xOrigin) / scale - pad,
            right: (rect.right - xOrigin) / scale + pad,
            top: top + h * (large ? (cap ? 0.175 : 0.3) : 0.09) - pad,
            bottom: top + h * (large && run[0] !== 'j' ? 0.8 : 0.975) + pad,
            feather: large
              ? Math.min(42, Math.max(16, h * 0.34))
              : Math.min(116, Math.max(78, h * 6.2)),
          });
        }
      }
    }
  }
  return patches;
}

function samePatch(a: Patch, b: Patch) {
  return (
    a.large === b.large &&
    a.feather === b.feather &&
    a.left === b.left &&
    a.right === b.right &&
    a.top === b.top &&
    a.bottom === b.bottom
  );
}

// Worker messages clone the rectangles. Compare their geometry so even a
// second tap can reuse the masks. The vertical crop moves independently.
export function createTextMasks(width: number, height: number) {
  let previous: Patch[] = [];
  let masks: { heading: Float32Array; body: Float32Array } | undefined;
  return (patches: Patch[]) => {
    if (
      masks &&
      patches.length === previous.length &&
      patches.every((patch, i) => samePatch(patch, previous[i]))
    )
      return masks;

    previous = patches;
    masks ??= {
      heading: new Float32Array(width * height),
      body: new Float32Array(width * height),
    };
    masks.heading.fill(0);
    masks.body.fill(0);
    for (const { large, top, bottom, left, right, feather } of patches) {
      const mask = large ? masks.heading : masks.body;
      const x0 = Math.max(0, Math.floor(left - feather));
      const x1 = Math.min(width, right + feather);
      const y0 = Math.max(0, Math.floor(top - feather));
      const y1 = Math.min(height, bottom + feather);
      for (let y = y0; y < y1; y++) {
        const dy = Math.max(top - y, y - bottom, 0);
        const middle = 1 - soft(dy / feather);
        for (let x = x0, i = y * width + x; x < x1; x++, i++) {
          // Overlapping lines take the stronger weight, never a sum.
          if (mask[i] >= middle) continue;
          const dx = Math.max(left - x, x - right, 0);
          const value = dx
            ? 1 - soft(Math.sqrt(dx * dx + dy * dy) / feather)
            : middle;
          if (value > mask[i]) mask[i] = value;
        }
      }
    }
    return masks;
  };
}
