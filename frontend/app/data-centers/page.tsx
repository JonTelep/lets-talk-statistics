import type { Metadata } from 'next';
import DataCenters from '@/components/data-centers/DataCenters';
import Freshness from '@/components/layout/Freshness';

const title = 'Data centers';
const description =
  'Private U.S. data center construction spending from Census C30, electricity figures from the 2024 Lawrence Berkeley National Laboratory report, EIA Annual Energy Outlook 2026 Table 5, and company announcements.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: 'https://letstalkstatistics.com/data-centers' },
  openGraph: {
    title,
    description,
    url: 'https://letstalkstatistics.com/data-centers',
  },
  twitter: { card: 'summary_large_image', title, description },
};

export default function DataCentersPage() {
  return (
    <div className="page-wrap">
      <p className="kicker">Construction and electricity</p>
      <h1 className="mt-4">{title}</h1>
      <Freshness page="data-centers" />
      <DataCenters />
    </div>
  );
}
