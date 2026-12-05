import Link from 'next/link';

export const metadata = {
  title: { default: 'Smart Dining', template: '%s · Smart Dining' },
  description: 'Find restaurant offers for your cards and see what you’ll pay before you go.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <header><Link href="/">Smart Dining</Link></header>
        <main>{children}</main>
      </body>
    </html>
  );
}
