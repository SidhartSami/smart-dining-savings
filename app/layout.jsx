import { DM_Sans, Instrument_Sans } from 'next/font/google';
import 'glisse/styles.css';
import './globals.css';
import { brandName, brandSurface } from '../src/dealicious-brand.js';

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-display',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata = {
  title: { default: brandName, template: `%s · ${brandName}` },
  description: 'Explore Karachi dining offers tailored to your bank cards and nearby distance.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#faf8f5' },
    { media: '(prefers-color-scheme: dark)', color: '#141414' },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${instrumentSans.variable} ${dmSans.variable}`} style={{ '--brand-surface': brandSurface }}>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <main id="main">{children}</main>
      </body>
    </html>
  );
}
