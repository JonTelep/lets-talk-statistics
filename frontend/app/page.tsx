import type { Metadata } from 'next';
import Link from 'next/link';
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

const AVAILABLE = [
  { href: '/prices', name: 'Prices and inflation', text: 'CPI-U and the sales price of new houses.' },
  { href: '/budget', name: 'Federal budget and debt', text: 'Treasury debt, the monthly statement, and OMB historical tables.' },
  { href: '/economy', name: 'Economy and wages', text: 'Unemployment, hourly earnings, household income, and GDP.' },
  { href: '/energy', name: 'Energy', text: 'Electricity generation, primary energy production, capacity, and planned generators.' },
  { href: '/immigration', name: 'Immigration', text: 'Lawful permanent residents and CBP nationwide encounters.' },
  { href: '/crime', name: 'Crime', text: 'No crime rate is shown until an official FBI file is fetched.' },
  { href: '/sources', name: 'Sources', text: 'Every file, the publisher, what it is used for, and how often it updates.' },
  { href: '/updates', name: 'Updates', text: 'What is planned, and when each dataset updates.' },
];

const PLANNED = ['Data centers', 'Custom AI chips and fabs', 'AI usage and benchmarks'];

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
      <h1 className="max-w-3xl text-4xl font-normal tracking-tight sm:text-5xl">Let&apos;s Talk Statistics</h1>
      <p className="mt-6 max-w-2xl text-base sm:text-lg">
        U.S. statistics from official and primary sources. Every number on a data page links to the source it came from.
      </p>

      <section className="mt-16 sm:mt-24">
        <h2>Available now</h2>
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {AVAILABLE.map((page) => (
            <Link key={page.href} href={page.href} className="card card-hover p-6">
              <h3 className="text-xl font-normal">{page.name}</h3>
              <p className="mt-2 text-sm">{page.text}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-16 sm:mt-24">
        <h2>Being worked on</h2>
        <ul className="mt-6 space-y-2 text-base">
          {PLANNED.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="mt-16 border-t border-border pt-10 sm:mt-24">
        <h2>Stat of the week</h2>
        <p className="mt-3 max-w-xl text-sm">One official figure and the government source it comes from, once a week.</p>
        <div className="mt-6">
          <StatOfTheWeekForm idPrefix="home" placement="home" />
        </div>
      </section>
    </div>
  );
}
