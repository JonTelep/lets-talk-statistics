import ChartCard from '@/components/charts/ChartCard';
import { Reveal } from '@/components/motion/InView';
import { formatDateLabel, formatExact, formatRetrieved } from '@/lib/format';
import { site, type ChartSpec, type Series, type SourceRecord } from '@/lib/site';
import raw from '@/data/data_centers.json';

type Point = { date: string; label: string; value: string; status: string };
type FileSource = {
  id: string;
  publisher: string;
  title: string;
  url: string;
  page_url?: string;
  retrieved_at: string;
  sha256?: string;
  vintage?: string;
  source_line?: string;
  sheet?: string;
  drb?: string;
  report_number?: string;
  use: string;
};
type EiaSeries = {
  series_id: string;
  name: string;
  section: string;
  group: string;
  points: { date: string; value: string }[];
  chart: boolean;
  values_match_series_id?: string;
};

const centers = raw as unknown as {
  gap: string;
  sources: FileSource[];
  construction: {
    index_url: string;
    saar: { points: Point[]; latest: Point; first: Point };
    nsa: { points: Point[]; latest: Point; first: Point };
  };
  lbnl: { figures: { id: string; period: string; kind: string; statement: string; locator: string }[] };
  eia: {
    report: string;
    table: string;
    scenario: string;
    scenario_code: string;
    nems_run: string;
    release: string;
    scope: string;
    series: EiaSeries[];
  };
  announced_projects: {
    heading: string;
    note: string;
    rows: { id: string; company: string; location: string; investment: string; capacity: string; date: string; url: string }[];
  };
};

const saSource = centers.sources.find((item) => item.id === 'census_c30_private_data_center_sa');
const nsaSource = centers.sources.find((item) => item.id === 'census_c30_private_data_center_nsa');
const lbnlSource = centers.sources.find((item) => item.id === 'lbnl_2024_data_center_energy');
const eiaSource = centers.sources.find((item) => item.id === 'eia_aeo2026_table5');

function censusRecord(source: FileSource, seriesUrl: string): SourceRecord {
  return {
    id: source.id,
    publisher: source.publisher,
    title: source.title,
    url: source.url,
    series_url: seriesUrl,
    retrieved_at: source.retrieved_at,
    sha256: source.sha256 ?? '',
    vintage: `${source.vintage ?? ''} release. ${source.source_line ?? ''}`,
  };
}

function lineSeries(
  id: string,
  name: string,
  units: string,
  adjustment: string,
  nominal: string,
  frequency: string,
  points: { date: string; value: string }[],
  sourceId: string,
  notes: string,
): Series {
  return {
    id,
    name,
    units,
    adjustment,
    nominal_or_real: nominal,
    frequency,
    source_id: sourceId,
    series_url: '',
    notes,
    points,
  };
}

function ChartBlock({ chart, series, sources }: { chart: ChartSpec; series: Series[]; sources: SourceRecord[] }) {
  return (
    <ChartCard
      chart={chart}
      series={series}
      terms={site.presidents.terms}
      presidentNote={site.presidents.note}
      sources={sources}
      catalogued={false}
    />
  );
}

export default function DataCenters() {
  if (!saSource?.sha256 || !nsaSource?.sha256 || !lbnlSource?.url || !eiaSource?.sha256 || !eiaSource.page_url) {
    return null;
  }
  const sa = centers.construction.saar;
  const nsa = centers.construction.nsa;
  const nsaByDate = new Map(nsa.points.map((point) => [point.date, point]));
  const recent = sa.points.slice(-13).reverse();
  const saRecord = censusRecord(saSource, saSource.url);
  const nsaRecord = censusRecord(nsaSource, nsaSource.url);
  const eiaRecord: SourceRecord = {
    id: eiaSource.id,
    publisher: eiaSource.publisher,
    title: eiaSource.title,
    url: eiaSource.url,
    series_url: eiaSource.page_url,
    retrieved_at: eiaSource.retrieved_at,
    sha256: eiaSource.sha256,
    vintage: `${eiaSource.vintage} release. ${centers.eia.scenario}. ${centers.eia.nems_run}`,
  };
  const saSeries = [
    lineSeries(
      'census_c30_data_center_saar',
      'Data center',
      'Millions of dollars',
      'Seasonally adjusted annual rate',
      'nominal',
      'monthly',
      sa.points,
      saSource.id,
      'Private construction, Office category, Data center column. The latest month in this release is preliminary when the workbook marks it p.',
    ),
  ];
  const nsaSeries = [
    lineSeries(
      'census_c30_data_center_nsa',
      'Data center',
      'Millions of dollars',
      'Not seasonally adjusted',
      'nominal',
      'monthly',
      nsa.points,
      nsaSource.id,
      'Private construction, Office category, Data center column. Monthly value put in place, not an annual rate.',
    ),
  ];
  const eiaChartSeries = centers.eia.series.filter((item) => item.chart).map((item) =>
    lineSeries(
      item.series_id,
      item.group ? `${item.group}, ${item.name}` : `${item.section}, ${item.name}`,
      'Quadrillion Btu',
      centers.eia.scenario,
      'Projection',
      'annual',
      item.points,
      eiaSource.id,
      `${item.series_id}. ${item.section}${item.group ? `, ${item.group}` : ''}.`,
    ),
  );
  const matched = centers.eia.series.find((item) => item.values_match_series_id);

  return (
    <>
      <Reveal>
        <aside className="card mt-8 p-4 sm:p-6">
          <p className="kicker">Gap</p>
          <p className="mt-3 max-w-3xl">{centers.gap}</p>
        </aside>
      </Reveal>

      <p className="mt-6 max-w-3xl">
        Private data center construction spending from the Census Bureau Value of Construction Put in Place survey
        (C30). Electricity figures from the Lawrence Berkeley National Laboratory 2024 report, and commercial data
        center server energy from EIA Annual Energy Outlook 2026 Table 5. Company announcements are listed separately.
      </p>

      <Reveal>
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <article className="card p-4 sm:p-6">
            <p className="kicker">Seasonally adjusted annual rate</p>
            <p className="data-value mt-3 text-3xl">{formatExact(sa.latest.value)}</p>
            <p className="mt-2 text-sm">
              {sa.latest.label}
              {sa.latest.status ? `, ${sa.latest.status}` : ''}. Million dollars.
            </p>
          </article>
          <article className="card p-4 sm:p-6">
            <p className="kicker">Not seasonally adjusted</p>
            <p className="data-value mt-3 text-3xl">{formatExact(nsa.latest.value)}</p>
            <p className="mt-2 text-sm">
              {nsa.latest.label}
              {nsa.latest.status ? `, ${nsa.latest.status}` : ''}. Million dollars.
            </p>
          </article>
        </div>
      </Reveal>

      <section className="section-gap">
        <h2>Construction spending</h2>
        <p className="mt-4 max-w-3xl">
          Census table Value of Private Construction Put in Place. Series: Data center, under Office, the column after
          General and before Financial. Units are millions of dollars, as published. The seasonally adjusted series is
          an annual rate. The other series is the monthly value.
        </p>
        <div className="mt-6">
          <ChartBlock
            chart={{
              id: 'census-c30-data-center-saar',
              title: 'Private data center construction, seasonally adjusted annual rate',
              page: 'data-centers',
              frequency: 'monthly',
              shade: 'month',
              series: ['census_c30_data_center_saar'],
              notes: `${sa.first.label} to ${sa.latest.label}. Workbook ${saSource.sheet ?? ''}, column Data center.`,
            }}
            series={saSeries}
            sources={[saRecord]}
          />
        </div>
        <div className="mt-6">
          <ChartBlock
            chart={{
              id: 'census-c30-data-center-nsa',
              title: 'Private data center construction, not seasonally adjusted',
              page: 'data-centers',
              frequency: 'monthly',
              shade: 'month',
              series: ['census_c30_data_center_nsa'],
              notes: `${nsa.first.label} to ${nsa.latest.label}. Workbook ${nsaSource.sheet ?? ''}, column Data center.`,
            }}
            series={nsaSeries}
            sources={[nsaRecord]}
          />
        </div>

        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <caption className="mb-3 text-left text-fg-muted">
              Latest months in the {saSource.vintage} release. Million dollars.
            </caption>
            <thead className="text-fg-muted">
              <tr>
                <th className="py-2 pr-4 font-medium">Month</th>
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 pr-4 text-right font-medium">Seasonally adjusted annual rate</th>
                <th className="py-2 text-right font-medium">Not seasonally adjusted</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((point) => {
                const other = nsaByDate.get(point.date);
                return (
                  <tr key={point.date} className="border-t border-border">
                    <td className="py-3 pr-4">{formatDateLabel(point.date, 'monthly')}</td>
                    <td className="py-3 pr-4">{point.status}</td>
                    <td className="py-3 pr-4 text-right font-mono">{formatExact(point.value)}</td>
                    <td className="py-3 text-right font-mono">{other ? formatExact(other.value) : ''}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="chart-meta">
          {saSource.publisher}. {saSource.source_line} Disclosure Review Board approval {saSource.drb ?? ''}.{' '}
          <a className="text-accent hover:underline" href={centers.construction.index_url}>
            {centers.construction.index_url.replace(/^https?:\/\//, '')}
          </a>
        </p>
      </section>

      <section className="section-gap">
        <h2>Electricity use in the 2024 laboratory report</h2>
        <p className="mt-4 max-w-3xl">
          Lawrence Berkeley National Laboratory, 2024 United States Data Center Energy Usage Report, {lbnlSource.report_number},{' '}
          {lbnlSource.vintage}. The figures below are the sentences in that report. A projection range is the
          report&apos;s projection range.
        </p>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="text-fg-muted">
              <tr>
                <th className="py-2 pr-4 font-medium">Period</th>
                <th className="py-2 pr-4 font-medium">What the report states</th>
                <th className="py-2 font-medium">Label</th>
              </tr>
            </thead>
            <tbody>
              {centers.lbnl.figures.map((figure) => (
                <tr key={figure.id} className="border-t border-border align-top">
                  <td className="py-3 pr-4 whitespace-nowrap">{figure.period}</td>
                  <td className="py-3 pr-4">
                    {figure.statement}
                    <span className="mt-1 block text-xs text-fg-muted">{figure.locator}</span>
                  </td>
                  <td className="py-3">{figure.kind}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="chart-meta">
          {lbnlSource.publisher}, {lbnlSource.title}. Data vintage: {lbnlSource.vintage}. Retrieved{' '}
          {formatRetrieved(lbnlSource.retrieved_at)}.{' '}
          <a className="text-accent hover:underline" href={lbnlSource.url}>
            {lbnlSource.url.replace(/^https?:\/\//, '')}
          </a>
        </p>
      </section>

      <section className="section-gap">
        <h2>EIA commercial data center servers</h2>
        <p className="mt-4 max-w-3xl">
          {centers.eia.report}, {centers.eia.table}. Case: {centers.eia.scenario} ({centers.eia.scenario_code}), NEMS run{' '}
          {centers.eia.nems_run}, {centers.eia.release}. {centers.eia.scope}
        </p>
        {matched?.values_match_series_id ? (
          <p className="mt-4 max-w-3xl text-sm">
            {matched.series_id} ({matched.section}) publishes the same values as {matched.values_match_series_id} in this
            workbook, so the chart shows that series once.
          </p>
        ) : null}
        <div className="mt-6">
          <ChartBlock
            chart={{
              id: 'eia-aeo2026-data-center-servers',
              title: 'Commercial data center server energy, outlook projection',
              page: 'data-centers',
              frequency: 'annual',
              shade: 'none',
              series: eiaChartSeries.map((item) => item.id),
              notes: 'Annual Energy Outlook projection. Quadrillion Btu. Not a count of operating data centers.',
            }}
            series={eiaChartSeries}
            sources={[eiaRecord]}
          />
        </div>
      </section>

      <section className="section-gap">
        <h2>{centers.announced_projects.heading}</h2>
        <p className="mt-4 max-w-3xl">{centers.announced_projects.note}</p>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="text-fg-muted">
              <tr>
                <th className="py-2 pr-4 font-medium">Company</th>
                <th className="py-2 pr-4 font-medium">Location</th>
                <th className="py-2 pr-4 font-medium">Announced investment</th>
                <th className="py-2 pr-4 font-medium">Capacity</th>
                <th className="py-2 pr-4 font-medium">Date</th>
                <th className="py-2 font-medium">Source</th>
              </tr>
            </thead>
            <tbody>
              {centers.announced_projects.rows.map((row) => (
                <tr key={row.id} className="border-t border-border align-top">
                  <td className="py-3 pr-4">{row.company}</td>
                  <td className="py-3 pr-4">{row.location}</td>
                  <td className="py-3 pr-4">{row.investment}</td>
                  <td className="py-3 pr-4">{row.capacity}</td>
                  <td className="py-3 pr-4 whitespace-nowrap">{row.date}</td>
                  <td className="py-3">
                    <a className="text-accent hover:underline" href={row.url}>
                      {row.url.replace(/^https?:\/\//, '')}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
