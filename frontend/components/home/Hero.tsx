import Link from 'next/link';

export default function Hero() {
  return (
    <div className="page-wrap">
      <p className="kicker">Official sources</p>
      <h1 className="mt-4 max-w-3xl text-[2.5rem] leading-[1.2] tracking-[-0.02em] sm:text-5xl">
        Let&apos;s Talk Statistics
      </h1>
      <p className="mt-6 max-w-2xl text-base sm:text-lg">
        U.S. statistics from official and primary sources. Every number on a data page links to the source it came from.
      </p>
      <div className="mt-8 flex gap-3">
        <Link href="/energy" className="btn-primary">
          Energy
        </Link>
        <Link href="/sources" className="btn-secondary">
          Sources
        </Link>
      </div>
    </div>
  );
}
