import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="page-wrap">
      <h1>Page not found</h1>
      <p className="mt-4">
        <Link href="/" className="text-accent hover:underline">
          Back to the charts
        </Link>
      </p>
    </div>
  );
}
