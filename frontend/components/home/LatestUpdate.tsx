import Link from 'next/link';
import Sparkline from '@/components/home/Sparkline';
import { Reveal } from '@/components/motion/InView';
import energy from '@/data/energy.json';
import { formatExact } from '@/lib/format';
import { freshnessFor } from '@/lib/freshness';

function at(points: { date: string; value: string }[], date: string) {
  return points.find((point) => point.date === date);
}

export default function LatestUpdate() {
  const generation = energy.generation;
  const production = energy.production;
  const year = generation.latest_year;
  const total = at(generation.total_twh, year);
  const change = generation.yoy.find((row) => row.year === year);
  const produced = at(production.points, production.latest_year);
  const solar = at(generation.small_scale_solar.million_kwh, year);
  const mer = energy.sources.find((item) => item.id === 'eia_mer_total');
  const fresh = freshnessFor('energy');
  if (!total || !change || !produced || !solar || !mer || !('generation_url' in mer) || !('production_url' in mer) || !('small_scale_url' in mer)) {
    return null;
  }

  const tiles = [
    {
      label: `Net generation, ${year}`,
      value: formatExact(total.value),
      unit: 'Terawatthours',
      note: 'Table 7.2a total, computed from million kilowatthours.',
    },
    {
      label: `Change, ${change.prior_year} to ${change.year}`,
      value: formatExact(change.percent),
      unit: 'Percent',
      note: `${formatExact(change.absolute_twh)} terawatthours, computed.`,
    },
    {
      label: `Primary production, ${production.latest_year}`,
      value: formatExact(produced.value),
      unit: production.units,
      note: production.series_id,
    },
    {
      label: `Small-scale solar, ${solar.date}`,
      value: formatExact(solar.value),
      unit: 'Million kilowatthours',
      note: generation.small_scale_solar.series_id,
    },
  ];

  return (
    <section className="section-gap border-y border-border bg-surface-100 px-4 py-8 sm:px-6">
      <p className="kicker">Latest update</p>
      <div className="mt-6 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((tile) => (
          <Reveal key={tile.label}>
            <p className="kicker">{tile.label}</p>
            <p className="data-value mt-3 text-3xl text-foreground">{tile.value}</p>
            <p className="mt-1 text-sm text-fg-secondary">{tile.unit}</p>
            <p className="chart-meta">{tile.note}</p>
          </Reveal>
        ))}
      </div>
      <p className="chart-meta max-w-3xl">
        Source: {mer.publisher}, Monthly Energy Review, {mer.release} edition, released {mer.release_date}.{' '}
        <a className="text-accent hover:underline" href={mer.generation_url}>
          Table 7.2a
        </a>
        {', '}
        <a className="text-accent hover:underline" href={mer.small_scale_url}>
          Table 10.6
        </a>
        {', '}
        <a className="text-accent hover:underline" href={mer.production_url}>
          Table 1.1
        </a>
        . Last updated {fresh.lastUpdated}. Next update {fresh.nextUpdate}.
      </p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="chart-meta">
          Electricity net generation, {generation.total_twh[0]?.date} to {year}, terawatthours.
        </p>
        <Sparkline
          points={generation.total_twh}
          label={`United States electricity net generation, ${generation.total_twh[0]?.date} to ${year}, terawatthours`}
        />
      </div>
      <p className="mt-4 text-sm">
        <Link href="/energy" className="text-accent hover:underline">Energy page</Link>
      </p>
    </section>
  );
}
