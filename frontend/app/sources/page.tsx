import type { Metadata } from 'next';
import cadence from '@/data/cadence.json';
import dataCenters from '@/data/data_centers.json';
import energy from '@/data/energy.json';
import Freshness from '@/components/layout/Freshness';
import { formatRetrieved } from '@/lib/format';
import { site } from '@/lib/site';

const title = 'Sources';
const description = 'Every data source on this site, grouped by page, with the publisher, the use, and the update cadence.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: 'https://letstalkstatistics.com/sources' },
  openGraph: { title, description, url: 'https://letstalkstatistics.com/sources' },
};

const PAGE_ORDER = ['prices', 'budget', 'economy', 'energy', 'immigration', 'crime'] as const;

const GAPS = [
  'No official federal count of U.S. data center projects or planned builds exists.',
  'Little first-party information on SpaceX chips.',
  'The OpenAI chip codename is unconfirmed. Only its Broadcom custom accelerator partnership is confirmed.',
  'OpenRouter stats cover only OpenRouter traffic.',
  'No credible public source for total spend across AI providers.',
];

export default function SourcesPage() {
  const byPage = new Map<string, { id: string; use: string; cadence: string }[]>();
  for (const [id, item] of Object.entries(cadence.sources)) {
    const list = byPage.get(item.page) ?? [];
    list.push({ id, use: item.use, cadence: item.cadence });
    byPage.set(item.page, list);
  }
  const records = new Map(site.sources.map((source) => [source.id, source]));

  return (
    <div className="page-wrap">
      <p className="kicker">Publishers and files</p>
      <h1 className="mt-4">{title}</h1>
      <Freshness page="sources" />
      <div className="mt-4 max-w-3xl space-y-4">
        <p>
          Each file below was downloaded by scripts/fetch, saved under data/raw, and checked against the numbers on the page.
          This build was generated at {site.generated_at}.
        </p>
        <p>
          {site.presidents.note.replace(
            'Background bands mark who was president.',
            'Vertical rules mark the president in office.',
          )}
        </p>
        <p>
          President dates: {site.presidents.source_name}.{' '}
          <a className="text-accent hover:underline" href={site.presidents.source_url}>
            {site.presidents.source_url.replace(/^https?:\/\//, '')}
          </a>
        </p>
      </div>

      {PAGE_ORDER.map((page) => {
        const meta = cadence.pages[page];
        const rows = byPage.get(page) ?? [];
        return (
          <section key={page} className="section-gap">
            <h2>{meta.title}</h2>
            {page === 'crime' && rows.length === 0 ? (
              <p className="mt-4 max-w-3xl text-sm">
                No crime file is in this build. Violent crime and property crime charts are omitted until an official FBI file can be fetched and checked.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="text-fg-muted">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Source</th>
                      <th className="py-2 pr-4 font-medium">Publisher</th>
                      <th className="py-2 pr-4 font-medium">Use</th>
                      <th className="py-2 font-medium">Update cadence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const source = records.get(row.id);
                      if (!source) return null;
                      const href = source.series_url || source.url;
                      return (
                        <tr key={row.id} className="border-t border-border align-top">
                          <td className="py-3 pr-4">
                            <a className="text-accent hover:underline" href={href}>
                              {source.title}
                            </a>
                            <span className="mt-1 block text-xs text-fg-muted">Retrieved {formatRetrieved(source.retrieved_at)}</span>
                          </td>
                          <td className="py-3 pr-4">{source.publisher}</td>
                          <td className="py-3 pr-4">{row.use}</td>
                          <td className="py-3">{row.cadence}</td>
                        </tr>
                      );
                    })}
                    {page === 'energy' &&
                      energy.sources
                        .filter((item) => item.id === 'eia_860m')
                        .map((item) => (
                          <tr key={item.id} className="border-t border-border align-top">
                            <td className="py-3 pr-4">
                              <a className="text-accent hover:underline" href={item.page_url}>
                                {item.title}
                              </a>
                              <span className="mt-1 block text-xs text-fg-muted">
                                Data vintage: {item.release}, released {item.release_date}. Retrieved {formatRetrieved(item.retrieved_at)}.
                              </span>
                            </td>
                            <td className="py-3 pr-4">{item.publisher}</td>
                            <td className="py-3 pr-4">
                              Operating, retired, and planned generators at plants with 1 MW or more of combined nameplate capacity. Capacity added, retirements, and planned projects on the energy page.
                            </td>
                            <td className="py-3">EIA releases the Preliminary Monthly Electric Generator Inventory monthly. Next release listed by EIA: {item.next_release}.</td>
                          </tr>
                        ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}

      <section className="section-gap">
        <h2>{cadence.pages['data-centers'].title}</h2>
        <p className="mt-4 max-w-3xl text-sm">{dataCenters.gap}</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-fg-muted">
              <tr>
                <th className="py-2 pr-4 font-medium">Source</th>
                <th className="py-2 pr-4 font-medium">Publisher</th>
                <th className="py-2 pr-4 font-medium">Series or table</th>
                <th className="py-2 font-medium">Use</th>
              </tr>
            </thead>
            <tbody>
              {dataCenters.sources.map((source) => {
                const series =
                  'series_ids' in source && source.series_ids
                    ? source.series_ids.join(', ')
                    : 'report_number' in source && source.report_number
                      ? `${source.report_number}${source.vintage ? `, ${source.vintage}` : ''}`
                      : 'series' in source && source.series
                        ? `${source.series}${'table' in source && source.table ? `, ${source.table}` : ''}`
                        : 'Announcement';
                const vintage = 'vintage' in source && source.vintage ? `Data vintage: ${source.vintage}. ` : '';
                return (
                  <tr key={source.id} className="border-t border-border align-top">
                    <td className="py-3 pr-4">
                      <a className="text-accent hover:underline" href={source.url}>
                        {source.title}
                      </a>
                      <span className="mt-1 block text-xs text-fg-muted">
                        {vintage}Retrieved {formatRetrieved(source.retrieved_at)}.
                      </span>
                    </td>
                    <td className="py-3 pr-4">{source.publisher}</td>
                    <td className="py-3 pr-4">{series}</td>
                    <td className="py-3">{source.use}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section-gap">
        <h2>Known gaps</h2>
        <ul className="mt-4 max-w-3xl space-y-3">
          {GAPS.map((gap) => (
            <li key={gap}>{gap}</li>
          ))}
        </ul>
      </section>

      <section className="section-gap">
        <h2>Omitted in this build</h2>
        <div className="mt-4 space-y-4">
          {site.todos.map((item) => (
            <article key={item.id} className="card p-6">
              <h3 className="text-lg font-normal">{item.dataset}</h3>
              <p className="mt-2 text-sm">{item.reason}</p>
              {item.url && (
                <p className="mt-2 text-sm">
                  <a className="text-accent hover:underline" href={item.url}>
                    {item.url.replace(/^https?:\/\//, '')}
                  </a>
                </p>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
