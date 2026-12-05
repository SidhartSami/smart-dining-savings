import Link from 'next/link';
import { Utensils } from 'lucide-react';
import { signOut } from '../account/actions.js';
import { currentAccount } from '../../src/session.js';

export default async function StaffNav() {
  const account = await currentAccount();
  return <header className="site-header"><div className="topbar wrap">
    <Link className="brand" href="/"><span><Utensils size={19} aria-hidden="true" /></span> Smart Dining</Link>
    {account && <form action={signOut}><button type="submit" className="button outline small">Sign out</button></form>}
  </div></header>;
}
