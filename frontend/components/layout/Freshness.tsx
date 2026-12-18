import { freshnessFor, freshnessForSeries } from '@/lib/freshness';
import type { Series } from '@/lib/site';

export default function Freshness({ page, series }: { page: string; series?: Series[] }) {
  const copy = series ? freshnessForSeries(page, series) : freshnessFor(page);
  return (
    <p className="mt-3 text-sm text-fg-muted">
      Last updated {copy.lastUpdated}. Next update {copy.nextUpdate}.
    </p>
  );
}
