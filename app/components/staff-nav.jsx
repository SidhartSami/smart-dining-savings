import Link from 'next/link';
import { signOut } from '../account/actions.js';
import { currentAccount } from '../../src/session.js';
import BrandLogo from './brand-logo.jsx';

export default async function StaffNav() {
  const account = await currentAccount();
  return <header className="site-header"><div className="topbar wrap">
    <Link className="brand-lockup" href="/" aria-label="Dealicious home"><BrandLogo decorative /></Link>
    {account && <form action={signOut}><button type="submit" className="button outline small">Sign out</button></form>}
  </div></header>;
}
