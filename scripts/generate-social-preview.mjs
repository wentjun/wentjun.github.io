import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve('next/package.json'))('sharp');
const assets = new URL('../public/', import.meta.url);
let svg = await readFile(new URL('social-preview.svg', assets), 'utf8');

// The SVG renderer silently skips WebP references. Embed both layers as PNGs.
for (const path of ['room/day.webp', 'room/canopy.webp']) {
  const layer = await sharp(fileURLToPath(new URL(path, assets)))
    .png()
    .toBuffer();
  svg = svg.replace(path, `data:image/png;base64,${layer.toString('base64')}`);
}

await sharp(Buffer.from(svg))
  .png()
  .toFile(fileURLToPath(new URL('social-preview.png', assets)));
