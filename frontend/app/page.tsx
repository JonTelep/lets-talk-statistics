import type { Metadata } from 'next';
import LatestUpdate from '@/components/home/LatestUpdate';
import SectionList from '@/components/home/SectionList';
import StatOfTheWeekForm from '@/components/layout/StatOfTheWeekForm';

const description = 'U.S. statistics from official and primary sources. Every number links to the source it came from.';

export const metadata: Metadata = {
  title: "Let's Talk Statistics",
  description,
  alternates: { canonical: 'https://letstalkstatistics.com' },
  openGraph: {
    title: "Let's Talk Statistics",
    description,
    url: 'https://letstalkstatistics.com',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: "Let's Talk Statistics" }],
  },
  twitter: {
    card: 'summary_large_image',
    title: "Let's Talk Statistics",
    description,
    images: ['/og-image.png'],
  },
};

export default function HomePage() {
  const website = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: "Let's Talk Statistics",
    url: 'https://letstalkstatistics.com',
    description,
  };

  return (
    <div className="page-wrap">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(website) }} />
      <p className="kicker">Official sources</p>
      <h1 className="mt-4 max-w-3xl text-[2.5rem] leading-[1.2] tracking-[-0.02em] sm:text-5xl">
        Let&apos;s Talk Statistics
      </h1>
      <p className="mt-6 max-w-2xl text-base sm:text-lg">
        U.S. statistics from official and primary sources. Every number on a data page links to the source it came from.
      </p>

      <LatestUpdate />
      <SectionList />

      <section className="section-gap border-t border-border pt-10">
        <h2>Stat of the week</h2>
        <p className="mt-3 max-w-xl text-sm">One official figure and the government source it comes from, once a week.</p>
        <div className="mt-6">
          <StatOfTheWeekForm idPrefix="home" placement="home" />
        </div>
      </section>
    </div>
  );
}
