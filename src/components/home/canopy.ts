import type { Light } from './lighting';

// The wall is 1536 × 1024. Only its upper foliage needs a shadow pass.
// Render at half resolution, with overscan for the soft edges at the top/right.
const W = 794,
  H = 568,
  top = -80;
const { sin, cos, abs, min, max, PI } = Math;

type Leaf = {
  position: number;
  angle: number;
  length: number;
  width: number;
  tilt: number;
  roll: number;
  phase: number;
  bend: number;
};

type Sprig = {
  position: number;
  lean: number;
  count: number;
  phase: number;
  step: number;
  droop: number;
  leaves: Leaf[];
};

type Branch = {
  x: number;
  y: number;
  angle: number;
  curve: number;
  length: number;
  phase: number;
  nodes: Sprig[];
  reach: number;
};

function canopy() {
  // Keep the same tree on every visit. Only the breeze is random.
  let state = 81247;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  const range = (a: number, b: number) => a + (b - a) * random();
  // Distance to the casting branch controls the size of the penumbra.
  const layers = [
    {
      radius: 7,
      night: 0.38,
      day: 0.19,
      delay: 0.45,
      branches: [] as Branch[],
    },
    {
      radius: 4,
      night: 0.48,
      day: 0.22,
      delay: 0.22,
      branches: [] as Branch[],
    },
    {
      radius: 2,
      night: 0.56,
      day: 0.265,
      delay: 0,
      branches: [] as Branch[],
    },
  ];
  // Nodes form a bending cantilever. Child stems inherit the local angle and motion.
  function branch(
    level: number,
    x: number,
    y: number,
    tx: number,
    ty: number,
    curve: number,
    n: number,
    size: number,
    reach: number
  ) {
    const length = Math.hypot(tx - x, ty - y),
      theta = Math.atan2(ty - y, tx - x);
    const tree: Branch = {
      x,
      y,
      angle: theta - curve / 2,
      curve,
      length: length * (1 + (curve * curve) / 24),
      phase: range(0, 6),
      nodes: [],
      reach,
    };
    for (let j = 0; j < n; j++) {
      const f = (j + range(0.15, 0.9)) / n;
      const side = j % 2 === 1 ? 1 : -1;
      const count = Math.floor(range(4, 9)),
        lean = side * range(0.26, 1.03);
      const unit = size * range(0.68, 1.2) * (1 - 0.2 * f);
      const sprig: Sprig = {
        position: f,
        lean,
        count,
        phase: range(0, 6),
        step: unit * range(0.32, 0.5),
        droop: range(-0.54, 0.51),
        leaves: [],
      };
      for (let l = 0; l < count; l++) {
        for (const s of [-1, 1]) {
          if (random() < 0.16) continue;
          const len = unit * range(0.82, 1.44) * (1 - (0.19 * l) / count);
          sprig.leaves.push({
            position: l,
            angle: s * range(0.38, 0.88),
            length: len,
            width: len * range(0.44, 0.71),
            tilt: range(-0.8, 0.83),
            roll: range(-0.93, 1.08),
            phase: range(0, 6),
            bend: range(-0.14, 0.17),
          });
        }
      }
      tree.nodes.push(sprig);
    }
    layers[level].branches.push(tree);
  }
  // Beyond the windowsill: a soft canopy, two side sprays, one fine twig.
  branch(0, 1090, -180, 565, 14, 0.16, 12, 54, 0.52);
  branch(0, 1220, -155, 815, 214, -0.38, 12, 64, 0.68);
  branch(0, 1200, -130, 1040, 98, -0.26, 6, 46, 0.6);
  branch(0, 1640, 70, 1270, 432, -0.2, 9, 66, 0.7);
  branch(0, 1730, 260, 1430, 504, 0.28, 7, 54, 0.8);
  branch(1, 1340, -125, 874, 135, 0.27, 9, 41, 0.95);
  branch(1, 1260, -68, 1022, 238, -0.42, 5, 38, 1.03);
  branch(1, 1490, -90, 1274, 47, -0.28, 6, 36, 0.62);
  branch(1, 1620, 32, 1432, 201, 0.17, 5, 39, 0.92);
  branch(1, 1660, 194, 1250, 451, 0.15, 7, 41, 0.92);
  branch(1, 1610, 314, 1485, 448, 0.2, 3, 35, 0.85);
  branch(2, 1600, -88, 1404, 80, -0.25, 6, 29, 1.08);
  branch(2, 1525, 5, 1123, 312, -0.29, 5, 30, 1.37);
  branch(2, 1612, 128, 1435, 248, 0.12, 4, 32, 1.27);
  branch(1, 1600, 253, 1430, 437, 0.27, 6, 42, 1.15);
  branch(1, 1080, -86, 789, 65, 0.38, 7, 49, 0.88);
  branch(1, 1545, 65, 1430, 169, 0.22, 3, 26, 0.9);
  branch(0, 1465, 225, 1260, 519, 0.13, 6, 42, 0.94);
  branch(1, 1618, 127, 1360, 348, 0.21, 4, 48, 0.82);
  branch(1, 1266, -42, 960, 289, -0.14, 7, 38, 0.72);
  return layers;
}

// Smooth, travelling gust and smaller counter-sway. Zero velocity at rest.
function pulse(t: number, c: number, w: number) {
  const s = (t - c) / w;
  return abs(s) < 1 ? (1 - s * s) ** 3 : 0;
}
function gust(t: number, phase: number) {
  return (
    pulse(t, 1.32, 1.32) -
    0.32 * pulse(t, 2.37, 0.84) +
    0.46 * pulse(t, 3.05 + 0.17 * sin(phase), 0.97) -
    0.115 * pulse(t, 3.84, 0.76) +
    0.043 * pulse(t, 4.33, 0.78)
  );
}

export function createCanopy() {
  const layers = canopy();
  const coverage = new Float32Array(W * H),
    work = new Float32Array(W * H);
  const density = new Float32Array(W * H),
    pixels = new Uint8ClampedArray(W * H);
  const X = new Float64Array(20),
    Y = new Float64Array(20),
    cuts = new Float64Array(20);
  // Each layer enters from the top right. Track its other two edges
  // while projecting the vertices, including wind and parallax.
  let minX = W,
    maxY = 0;
  let sx = 1,
    sy = 1,
    shear = 0;
  // Rasterise occlusion, counting overlapping silhouettes within a layer only once.
  function polygon(n: number) {
    let lo = H,
      hi = 0;
    for (let i = 0; i < n; i++) {
      X[i] = (1536 + (X[i] - 1536) * sx + shear * Y[i]) * 0.5;
      Y[i] = (Y[i] * sy - top) * 0.5;
      minX = min(minX, X[i]);
      lo = min(lo, Y[i]);
      hi = max(hi, Y[i]);
    }
    maxY = max(maxY, hi);
    for (let r = max(0, Math.ceil(lo - 0.5)); r < min(hi - 0.5, H); r++) {
      const v = r + 0.5;
      let c = 0;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        if (Y[i] > v === Y[j] > v) continue;
        const q = X[i] + ((v - Y[i]) * (X[j] - X[i])) / (Y[j] - Y[i]);
        let h = c;
        while (h && cuts[h - 1] > q) {
          cuts[h] = cuts[h - 1];
          h--;
        }
        cuts[h] = q;
        c++;
      }
      for (let h = 0; h + 1 < c; h += 2) {
        const a = max(0, cuts[h]),
          b = min(W, cuts[h + 1]);
        for (let k = Math.floor(a); k < b; k++) {
          const i = r * W + k;
          coverage[i] = max(coverage[i], min(k + 1, b) - max(k, a));
        }
      }
    }
  }
  function stem(x: number, y: number, u: number, v: number, w: number) {
    const scale = (w * 0.5) / (Math.hypot(v - y, u - x) || 1),
      dx = (v - y) * scale,
      dy = (x - u) * scale;
    X[0] = x + dx;
    Y[0] = y + dy;
    X[1] = u + dx;
    Y[1] = v + dy;
    X[2] = u - dx;
    Y[2] = v - dy;
    X[3] = x - dx;
    Y[3] = y - dy;
    polygon(4);
  }
  function blade(
    leaf: Leaf,
    x: number,
    y: number,
    theta: number,
    wind: number,
    flutter: number
  ) {
    // Orthographic projection of a curved leaf. Petiole bends and blade roll
    // change the silhouette and the amount of incident light passing it.
    const phi = theta + leaf.angle + 0.13 * wind + 0.09 * flutter;
    const pitch = leaf.tilt + 0.21 * wind + 0.1 * flutter;
    const roll = leaf.roll + 0.41 * wind + 0.39 * flutter;
    const u = cos(phi) - 0.38 * sin(phi),
      v = sin(phi) - 0.19 * cos(phi),
      length = leaf.length * cos(pitch);
    const dx = length * u,
      dy = length * v;
    const across = leaf.width * 0.5 * cos(roll),
      along = -leaf.width * 0.5 * sin(roll) * sin(pitch);
    const wx = -v * across + u * along,
      wy = u * across + v * along;
    for (let i = 0; i <= 7; i++) {
      const f = i / 7,
        p = sin(PI * f),
        w = p * (1.18 - 0.37 * f);
      const curl = leaf.bend * leaf.length * p;
      const bx = x + dx * f - v * curl,
        by = y + dy * f + u * curl;
      X[i] = bx + wx * w;
      Y[i] = by + wy * w;
      if (i > 0 && i < 7) {
        X[14 - i] = bx - wx * w;
        Y[14 - i] = by - wy * w;
      }
    }
    polygon(14);
  }
  function soften(radius: number) {
    // Each pass spreads the shadow by up to a rounded-up radius. Keep
    // one more clear pixel for the sliding sum at the edge of the blur.
    const passes = 3;
    const padding = passes * Math.ceil(radius) + 1;
    const left = max(0, Math.floor(minX) - padding);
    const bottom = min(H, Math.ceil(maxY) + padding);
    const d = 1 / (2 * radius + 1);
    // Fractional edge samples avoid stepping as the penumbra widens.
    const extra = radius % 1;
    radius = Math.floor(radius);
    // Three box convolutions approximate an extended light source.
    for (let pass = 0; pass < passes; pass++) {
      for (let y = 0; y < bottom; y++) {
        const row = y * W;
        let p = 0;
        for (let x = left; x < left + radius; x++) p += coverage[row + x];
        for (let x = left; x < W; x++) {
          if (x + radius < W) p += coverage[row + x + radius];
          if (x > radius) p -= coverage[row + x - radius - 1];
          work[row + x] =
            (p +
              extra *
                ((x > radius ? coverage[row + x - radius - 1] : 0) +
                  (x + radius + 1 < W ? coverage[row + x + radius + 1] : 0))) *
            d;
        }
      }
      // The work buffer is reused. Rows below this layer may still
      // contain the previous layer's horizontal blur.
      for (let x = left; x < W; x++) {
        let p = 0;
        for (let y = 0; y < radius; y++) p += work[x + W * y];
        for (let y = 0; y < bottom; y++) {
          if (y + radius < bottom) p += work[x + W * (y + radius)];
          if (y > radius) p -= work[x + W * (y - radius - 1)];
          coverage[x + W * y] =
            (p +
              extra *
                ((y > radius ? work[x + W * (y - radius - 1)] : 0) +
                  (y + radius + 1 < bottom
                    ? work[x + W * (y + radius + 1)]
                    : 0))) *
            d;
        }
      }
    }
  }
  function render(light: Light, time: number, strength = 1, variation = 0) {
    density.fill(0);
    for (let k = 0; k < layers.length; k++) {
      const plane = layers[k];
      // Project around the top right, with separate parallax per depth.
      const parallax = 1.14 - k * 0.14;
      sx = 1 + light.stretch * parallax;
      sy = 1 + light.drop * parallax;
      shear = light.skew * parallax;
      const opacity = plane.day + (1 - light.sun) * (plane.night - plane.day);
      minX = W;
      maxY = 0;
      coverage.fill(0);
      for (const branch of plane.branches) {
        const phase = branch.phase + variation;
        const t =
          time -
          plane.delay -
          0.13 * (1 + sin(phase)) -
          0.00035 * (1550 - branch.x);
        const a = strength * branch.reach * (0.91 + 0.16 * cos(phase));
        let x = branch.x,
          y = branch.y,
          dist = 0;
        for (const node of branch.nodes) {
          const f = node.position,
            delta = (f - dist) * branch.length;
          const q = t - 0.35 * f;
          const mid = (f + dist) * 0.5;
          const w = gust(q, phase) * a;
          const angle = branch.angle + branch.curve * mid - 0.081 * mid * w;
          const u = x + delta * cos(angle),
            v = y + delta * sin(angle);
          stem(x, y, u, v, (2.8 + 4 * (1 - f)) * (k === 2 ? 1 : 1.4));
          x = u;
          y = v;
          dist = f;
          let px = x,
            py = y,
            ix = 0;
          const wave = gust(q - 0.11, node.phase) * a;
          const env = pulse(q, 1.68, 1.68) + 0.45 * pulse(q, 3.34, 1.5);
          for (let j = 0; j < node.count; j++) {
            const s = (j + 0.5) / node.count;
            const flutter =
              env * sin(q * 5.8 + node.phase + variation - 1.6 * s) * a;
            const alpha =
              angle +
              node.lean +
              node.droop * s -
              0.21 * s * wave +
              0.068 * s * flutter;
            const nx = px + node.step * cos(alpha),
              ny = py + node.step * sin(alpha);
            stem(px, py, nx, ny, 2.35 - 1.12 * s);
            px = nx;
            py = ny;
            while (ix < node.leaves.length && node.leaves[ix].position === j) {
              const leaf = node.leaves[ix++];
              blade(
                leaf,
                px,
                py,
                alpha,
                wave,
                flutter * 0.68 +
                  env * 0.54 * a * sin(q * 9 + leaf.phase + variation)
              );
            }
          }
        }
      }
      soften(plane.radius + light.blur * (1 - k * 0.18));
      for (let i = 0; i < W * H; i++)
        density[i] += (1 - density[i]) * coverage[i] * opacity;
    }
    for (let i = 0; i < W * H; i++) pixels[i] = 255 * density[i];
    return pixels;
  }
  return { render, width: W, y: top / 2 };
}
