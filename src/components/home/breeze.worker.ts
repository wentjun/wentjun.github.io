import {
  createProjection,
  type FrameRequest,
  type FrameResult,
  height,
  width,
} from './projection';

async function texture(path: string) {
  const response = await fetch(path);
  if (!response.ok) throw new Error('Missing wall texture');
  const image = await createImageBitmap(await response.blob());
  try {
    const context = new OffscreenCanvas(width, height).getContext('2d');
    if (!context) throw new Error('No canvas context');
    context.drawImage(image, 0, 0, width, height);
    return context.getImageData(0, 0, width, height).data;
  } finally {
    image.close();
  }
}

// A single request owns the reusable pixel buffer until presentation.
// The main thread sends a new light only when the clock or cat changes it.
async function start() {
  const [day, night] = await Promise.all([
    texture('/room/day.webp'),
    texture('/room/night.webp'),
  ]);
  const render = createProjection(day, night);
  let light: FrameRequest['light'];
  self.onmessage = ({ data }: MessageEvent<FrameRequest>) => {
    light = data.light ?? light;
    if (!light) throw new Error('Missing initial lighting');
    const { pixels } = data;
    const shade = render({ ...data, light }, pixels.data);
    self.postMessage({ pixels, shade } satisfies FrameResult, {
      transfer: [pixels.data.buffer],
    });
  };
  self.postMessage({
    pixels: new ImageData(width, height),
  } satisfies FrameResult);
}

start().catch(() => self.postMessage(null));
