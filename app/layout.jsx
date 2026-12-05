import 'glisse/styles.css';
import './globals.css';

export const metadata = {
  title: { default: 'Smart Dining', template: '%s · Smart Dining' },
  description: 'Explore Karachi dining on a map and find offers for your cards.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <main id="main">{children}</main>
      </body>
    </html>
  );
}
