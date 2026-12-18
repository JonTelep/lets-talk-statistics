import type { Metadata } from 'next';
import cadence from '@/data/cadence.json';
import energy from '@/data/energy.json';
import Freshness from '@/components/layout/Freshness';
import { freshnessFor } from '@/lib/freshness';

const title = 'Updates';
const description = 'When each dataset updates, and the pages that are planned.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: 'https://letstalkstatistics.com/updates' },
  openGraph: { title, description, url: 'https://letstalkstatistics.com/updates' },
};

const PLANNED = [
  {
    name: 'Data centers',
    cadence: 'Monthly, once a dataset is on the site.',
    note: 'There is no official count of U.S. data center projects or planned builds in this build.',
  },
  {
    name: 'Custom AI chips and fabs',
    cadence: 'Monthly, once a dataset is on the site.',
    note: 'Little first-party information on SpaceX chips is public. The OpenAI chip codename is unconfirmed. Only its Broadcom custom accelerator partnership is confirmed.',
  },
  {
    name: 'AI usage and benchmarks',
    cadence: 'Weekly, once a dataset is on the site.',
    note: 'OpenRouter stats cover only OpenRouter traffic. No credible public source for total spend across AI providers is in this build.',
  },
];

export default function UpdatesPage() {
  const pages = ['prices', 'budget', 'economy', 'energy', 'immigration', 'crime'] as const;
  const energyFresh = freshnessFor('energy');

  return (
    <div className="page-wrap">
      <p className="kicker">Release cadence</p>
      <h1 className="mt-4">{title}</h1>
      <Freshness page="updates" />
      <p className="mt-4 max-w-3xl">
        Cadence is the publisher&apos;s release schedule. A date is shown only when the publisher listed the next release in the file we fetched.
      </p>

      <section className="section-gap">
        <h2>Datasets on the site</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="text-fg-muted">
              <tr>
                <th className="py-2 pr-4 font-medium">Page</th>
                <th className="py-2 pr-4 font-medium">Last updated</th>
                <th className="py-2 font-medium">Next update</th>
              </tr>
            </thead>
            <tbody>
              {pages.map((page) => {
                const fresh = freshnessFor(page);
                return (
                  <tr key={page} className="border-t border-border align-top">
                    <td className="py-3 pr-4">
                      <a className="text-accent hover:underline" href={`/${page}`}>
                        {cadence.pages[page].title}
                      </a>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">{fresh.lastUpdated}</td>
                    <td className="py-3">{page === 'energy' ? energyFresh.nextUpdate : fresh.nextUpdate}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-4 max-w-3xl text-sm text-fg-muted">
          Energy annual totals stay as EIA published them until a later Monthly Energy Review revises them.
          The EIA-860M inventory on this build is {energy.sources.find((item) => item.id === 'eia_860m')?.release}, released{' '}
          {energy.sources.find((item) => item.id === 'eia_860m')?.release_date}. The Monthly Energy Review edition is{' '}
          {energy.sources.find((item) => item.id === 'eia_mer_total')?.release}, released{' '}
          {energy.sources.find((item) => item.id === 'eia_mer_total')?.release_date}.
        </p>
      </section>

      <section className="section-gap">
        <h2>Planned</h2>
        <div className="mt-4 space-y-4">
          {PLANNED.map((item) => (
            <article key={item.name} className="card p-6">
              <h3 className="text-lg font-normal">{item.name}</h3>
              <p className="mt-2 text-sm">Cadence: {item.cadence}</p>
              <p className="mt-2 text-sm">{item.note}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
