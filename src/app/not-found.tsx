import type { Metadata, Viewport } from 'next';
import { name } from '../components/home/identity';
import { daylight } from '../components/home/lighting';
import MissingRoom from '../components/home/missing-room';

export const metadata: Metadata = {
  title: `Page not found — ${name}`,
  description: `This page couldn't be found on ${name}’s site.`,
};

export const viewport: Viewport = { themeColor: daylight };

export default function NotFound() {
  return <MissingRoom />;
}
