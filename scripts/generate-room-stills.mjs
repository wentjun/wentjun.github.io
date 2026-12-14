// Run with node scripts/generate-room-stills.mjs on Node 22.15+ when the
// projection, schedule or wall textures change. No build-time step is needed.
import { mkdir } from 'node:fs/promises';
import { createRequire, registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve('next/package.json'))('sharp');
const home = new URL('../src/components/home/', import.meta.url);
const room = fileURLToPath(new URL('../public/room/', import.meta.url));

// Match the app's extensionless TypeScript imports when running in Node.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (
      context.parentURL?.startsWith(home.href) &&
      specifier.startsWith('./')
    ) {
      return next(`${specifier}.ts`, context);
    }
    return next(specifier, context);
  },
});
const { createProjection, width, height } = await import(
  '../src/components/home/projection.ts'
);
const { lightingAt, stillMinutes } = await import(
  '../src/components/home/lighting.ts'
);
hooks.deregister();

const texture = (name) =>
  sharp(`${room}${name}.webp`)
    .resize(width, height)
    .ensureAlpha()
    .raw()
    .toBuffer();
const render = createProjection(await texture('day'), await texture('night'));
const pixels = new Uint8ClampedArray(width * height * 4);
await mkdir(`${room}stills`, { recursive: true });
for (const minute of stillMinutes) {
  render({ light: lightingAt(minute), time: 0, power: 1, phase: 0 }, pixels);
  await sharp(pixels, { raw: { width, height, channels: 4 } })
    .webp({ quality: 85 })
    .toFile(`${room}stills/${minute}.webp`);
}
