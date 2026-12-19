import type { Metadata, Viewport } from 'next';
import { daylight } from '../../components/home/lighting';
import Whereabouts from '../../components/whereabouts/whereabouts';
import { getCountryHighlights, getCountryNames } from './country-highlights';

export const dynamic = 'force-static';
export const viewport: Viewport = { themeColor: daylight };

const title = 'Whereabouts - Wen Tjun';
const description =
  'Where I am now and a growing record of the places I’ve been.';
const url = 'https://wentjun.com/whereabouts';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, siteName: 'Wen Tjun', type: 'website' },
  twitter: { card: 'summary', title, description },
};

export default function WhereaboutsPage() {
  return (
    <Whereabouts
      initialMonth={new Date().toISOString().slice(0, 7)}
      countryNames={getCountryNames()}
      countryPaths={getCountryHighlights()}
    />
  );
}
