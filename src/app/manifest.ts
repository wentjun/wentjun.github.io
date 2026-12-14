import type { MetadataRoute } from 'next';

import { daylight } from '../components/home/lighting';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Wen Tjun',
    short_name: 'Wen Tjun',
    start_url: '/',
    background_color: daylight,
    theme_color: daylight,
    display: 'standalone',
    icons: [
      {
        src: '/icon.png?v=room',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
