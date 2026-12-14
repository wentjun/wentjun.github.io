import type { Metadata } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import '../styles/global.css';
import { description } from '../components/home/identity';
import LegacyServiceWorkerCleanup from './legacy-service-worker-cleanup';
import UmamiAnalytics from './umami-analytics';

const sans = localFont({
  src: './fonts/sans.woff2',
  variable: '--font-sans',
  weight: '100 900',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Wen Tjun',
  description,
  icons: {
    icon: [
      {
        url: '/favicon.ico?v=room',
        sizes: '16x16 32x32 48x48',
        type: 'image/x-icon',
      },
      { url: '/favicon.svg?v=room', sizes: 'any', type: 'image/svg+xml' },
    ],
    apple: { url: '/apple-touch-icon.png?v=room', sizes: '180x180' },
  },
  manifest: '/manifest.webmanifest',
};

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en" className={sans.variable}>
      <body>
        <LegacyServiceWorkerCleanup />
        {children}
        <UmamiAnalytics />
      </body>
    </html>
  );
}
