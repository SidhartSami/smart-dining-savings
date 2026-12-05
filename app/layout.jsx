import Link from 'next/link';
import { ArrowUpRight, Utensils } from 'lucide-react';
import { signOut } from './account/actions.js';
import { currentAccount } from '../src/session.js';
import './globals.css';

export const metadata = {
  title: { default: 'Smart Dining', template: '%s · Smart Dining' },
  description: 'Find restaurant offers for your cards and see what you’ll pay before you go.',
};

export default async function RootLayout({ children }) {
  const account = await currentAccount();
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <header className="site-header">
          <div className="topbar wrap">
            <Link className="brand" href="/"><span><Utensils size={19} /></span> Smart Dining</Link>
            <nav aria-label="Main navigation">
              <Link href="/">Discover</Link>
              <Link href="/deals">Best Deals</Link>
              <Link href="/assistant">Assistant</Link>
              {(!account || account.role === 'diner') && <Link href="/cards">My Cards</Link>}
              {account?.role === 'diner' && <Link href="/savings">My Savings</Link>}
              {account?.role === 'merchant' && <Link href="/partners">My Restaurant</Link>}
              {account?.role === 'admin' && <Link href="/admin">Admin</Link>}
            </nav>
            {account ? (
              <form action={signOut}><button type="submit" className="button outline small">Sign out</button></form>
            ) : <Link href="/account" className="button outline small">Sign in</Link>}
          </div>
        </header>
        <main id="main">{children}</main>
        <footer className="site-footer">
          <div className="wrap footer-inner">
            <Link href="/" className="brand"><span><Utensils size={16} /></span> Smart Dining</Link>
            <p>Restaurant offers and bill estimates for your cards.</p>
            <Link href="/partners">For restaurants <ArrowUpRight size={15} aria-hidden="true" /></Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
