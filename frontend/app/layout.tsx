import type { Metadata } from 'next';
import { Inter, JetBrains_Mono, Source_Serif_4 } from 'next/font/google';
import Script from 'next/script';
import '../styles/globals.css';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { ShadeProvider } from '@/components/providers/ShadeProvider';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans',
  weight: ['400', '500', '600'],
});

const sourceSerif = Source_Serif_4({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-serif',
  weight: ['400'],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-mono',
  weight: ['400', '500'],
});

const description = 'U.S. statistics from official and primary sources. Every number links to the source it came from.';

export const metadata: Metadata = {
  metadataBase: new URL('https://letstalkstatistics.com'),
  title: {
    default: "Let's Talk Statistics",
    template: "%s | Let's Talk Statistics",
  },
  description,
  keywords: [
    'U.S. government statistics',
    'CPI-U',
    'national debt',
    'federal budget',
    'unemployment rate',
    'median household income',
    'Bureau of Labor Statistics',
    'U.S. Treasury',
  ],
  authors: [{ name: "Let's Talk Statistics", url: 'https://letstalkstatistics.com' }],
  creator: "Let's Talk Statistics",
  icons: {
    icon: '/favicon.svg',
    shortcut: '/favicon.svg',
    apple: '/favicon.svg',
  },
  openGraph: {
    title: "Let's Talk Statistics",
    description,
    url: 'https://letstalkstatistics.com',
    siteName: "Let's Talk Statistics",
    locale: 'en_US',
    type: 'website',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: "Let's Talk Statistics",
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: "Let's Talk Statistics",
    description,
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
  },
  manifest: '/manifest.json',
  formatDetection: {
    telephone: false,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="light" className={`${inter.variable} ${sourceSerif.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans flex min-h-screen flex-col antialiased">
        <Script id="motion-pref" strategy="beforeInteractive">
          {`try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.setAttribute('data-motion','on')}catch(e){}`}
        </Script>
        <noscript>
          <style>{`.reveal,.recharts-line-curve,.recharts-bar-rectangle,.recharts-rectangle,.recharts-area-area,.recharts-area-curve,.recharts-pie-sector{opacity:1!important;transform:none!important;stroke-dashoffset:0!important;animation:none!important}`}</style>
        </noscript>
        <ThemeProvider>
          <ShadeProvider>
            <Header />
            <main className="flex-1">{children}</main>
            <Footer />
          </ShadeProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
