import Link from 'next/link';
import Sparkline from '@/components/home/Sparkline';
import { Reveal } from '@/components/motion/InView';
import energy from '@/data/energy.json';

type Row = {
  name: string;
  status: 'Live' | 'Planned';
  href?: string;
  text: string;
  spark?: boolean;
};

const SECTIONS: Row[] = [
  {
    name: 'Energy',
    status: 'Live',
    href: '/energy',
    spark: true,
    text: 'Electricity generation, primary energy production, capacity, and planned generators.',
  },
  {
    name: 'Data centers',
    status: 'Planned',
    text: 'No official count of U.S. data center projects or planned builds is in this build.',
  },
  {
    name: 'Chips',
    status: 'Planned',
    text: 'Custom AI chips and fabs. Little first-party information on SpaceX chips is public. The OpenAI chip codename is unconfirmed.',
  },
  {
    name: 'AI',
    status: 'Planned',
    text: 'AI usage and benchmarks. OpenRouter stats cover only OpenRouter traffic. No credible public source for total spend across AI providers is in this build.',
  },
];

const PUBLISHED: Row[] = [
  { name: 'Prices and inflation', status: 'Live', href: '/prices', text: 'CPI-U and the sales price of new houses.' },
  { name: 'Federal budget and debt', status: 'Live', href: '/budget', text: 'Treasury debt, the monthly statement, and OMB historical tables.' },
  { name: 'Economy and wages', status: 'Live', href: '/economy', text: 'Unemployment, hourly earnings, household income, and GDP.' },
  { name: 'Immigration', status: 'Live', href: '/immigration', text: 'Lawful permanent residents and CBP nationwide encounters.' },
  { name: 'Crime', status: 'Live', href: '/crime', text: 'No crime rate is shown until an official FBI file is fetched.' },
  { name: 'Sources', status: 'Live', href: '/sources', text: 'Every file, the publisher, what it is used for, and how often it updates.' },
  { name: 'Updates', status: 'Live', href: '/updates', text: 'What is planned, and when each dataset updates.' },
];

function RowView({ row }: { row: Row }) {
  const year = energy.generation.latest_year;
  const first = energy.generation.total_twh[0]?.date;
  const body = (
    <div className={`grid gap-4 py-6 sm:items-center sm:gap-8 ${row.spark ? 'sm:grid-cols-[7.5rem_minmax(0,1fr)_auto]' : 'sm:grid-cols-[7.5rem_minmax(0,1fr)]'}`}>
      <p className="kicker">{row.status}</p>
      <div>
        <h3 className="text-xl">{row.name}</h3>
        <p className="mt-2 max-w-2xl text-sm">{row.text}</p>
      </div>
      {row.spark ? (
        <div className="sm:justify-self-end">
          <Sparkline
            points={energy.generation.total_twh}
            label={`United States electricity net generation, ${first} to ${year}, terawatthours`}
          />
        </div>
      ) : null}
    </div>
  );

  return (
    <Reveal>
      {row.href ? (
        <Link href={row.href} className="broadsheet-row block">
          {body}
        </Link>
      ) : (
        <div className="broadsheet-row">{body}</div>
      )}
    </Reveal>
  );
}

export default function SectionList() {
  return (
    <>
      <section className="section-gap">
        <h2>Sections</h2>
        <div className="mt-6 border-b border-border">
          {SECTIONS.map((row) => (
            <RowView key={row.name} row={row} />
          ))}
        </div>
      </section>
      <section className="section-gap">
        <h2>Also published</h2>
        <div className="mt-6 border-b border-border">
          {PUBLISHED.map((row) => (
            <RowView key={row.href} row={row} />
          ))}
        </div>
      </section>
    </>
  );
}
