import type { Metadata, Viewport } from 'next';
import Home from '../components/home/home';
import { description, title } from '../components/home/identity';
import { daylight } from '../components/home/lighting';

export const dynamic = 'force-static';
const canonicalUrl = 'https://wentjun.com/';
const socialImage = {
  url: 'https://wentjun.com/social-preview.png?v=room',
  width: 1200,
  height: 630,
  alt: 'Wen Tjun, full-stack builder and applied AI engineer in Singapore. A black cat peeks over his name.',
};

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: canonicalUrl },
  openGraph: {
    title,
    description,
    url: canonicalUrl,
    siteName: 'Wen Tjun',
    type: 'website',
    images: [socialImage],
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
    images: [socialImage],
  },
};

export const viewport: Viewport = { themeColor: daylight };

export default function Page() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: {
      '@id': 'https://wentjun.com/#person',
      '@type': 'Person',
      name: 'Wen Tjun',
      givenName: 'Wen Tjun',
      familyName: 'Chan',
      url: canonicalUrl,
      description,
      sameAs: [
        'https://www.freecodecamp.org/news/author/wentjun/',
        'https://github.com/wentjun',
        'https://gitnation.com/person/chan_wen_tjun',
        'https://stackoverflow.com/users/10959940/wentjun',
        'https://www.linkedin.com/in/wentjun/',
      ],
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD requires raw script text; replacing < prevents tag injection.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <Home />
    </>
  );
}
