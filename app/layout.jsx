import 'glisse/styles.css';
import './globals.css';
import { brandName, brandSurface } from '../src/dealicious-brand.js';

export const metadata = {
  title: { default: brandName, template: `%s · ${brandName}` },
  description: 'Explore Karachi dining on a map and find offers for your cards.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" style={{ '--brand-surface': brandSurface }}>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <main id="main">{children}</main>
      </body>
    </html>
  );
}
