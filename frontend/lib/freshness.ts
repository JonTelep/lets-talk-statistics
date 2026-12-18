import cadence from '@/data/cadence.json';
import dataCenters from '@/data/data_centers.json';
import energy from '@/data/energy.json';
import { formatRetrieved } from '@/lib/format';
import { seriesFor, site, sourcesFor, type Series } from '@/lib/site';

export type FreshnessCopy = {
  lastUpdated: string;
  nextUpdate: string;
};

function latestRetrieved(dates: string[]): string | undefined {
  const cleaned = dates.map((value) => formatRetrieved(value)).filter(Boolean).sort();
  return cleaned.at(-1);
}

export function freshnessFor(page: string, retrievedAt?: string): FreshnessCopy {
  const pages = cadence.pages as Record<string, { next_update: string }>;
  const entry = pages[page];
  const nextUpdate =
    page === 'energy'
      ? energy.snapshot.next_update
      : page === 'data-centers'
        ? dataCenters.snapshot.next_update
        : entry?.next_update ?? '';
  if (retrievedAt) {
    return { lastUpdated: formatRetrieved(retrievedAt), nextUpdate };
  }
  if (page === 'energy') {
    return { lastUpdated: energy.snapshot.last_updated, nextUpdate };
  }
  if (page === 'data-centers') {
    return { lastUpdated: dataCenters.snapshot.last_updated, nextUpdate };
  }
  if (page === 'sources' || page === 'updates') {
    const dates = [formatRetrieved(site.generated_at), energy.snapshot.last_updated, dataCenters.snapshot.last_updated].sort();
    return { lastUpdated: dates.at(-1) ?? dataCenters.snapshot.last_updated, nextUpdate };
  }
  const ids = Object.entries(cadence.sources)
    .filter(([, item]) => item.page === page)
    .map(([id]) => id);
  const dates = site.sources.filter((source) => ids.includes(source.id)).map((source) => source.retrieved_at);
  const fromCharts = site.charts
    .filter((chart) => chart.page === page)
    .flatMap((chart) => seriesFor(chart).flatMap((series) => sourcesFor(series).map((source) => source.retrieved_at)));
  const lastUpdated = latestRetrieved([...dates, ...fromCharts]) ?? formatRetrieved(site.generated_at);
  return { lastUpdated, nextUpdate };
}

export function freshnessForSeries(page: string, series: Series[]): FreshnessCopy {
  const dates = series.flatMap((item) => sourcesFor(item).map((source) => source.retrieved_at));
  return freshnessFor(page, latestRetrieved(dates));
}
