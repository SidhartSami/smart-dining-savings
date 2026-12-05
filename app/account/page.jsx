import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LockKeyhole } from 'lucide-react';
import { currentAccount } from '../../src/session.js';
import { brandName } from '../../src/dealicious-brand.js';
import BrandLogo from '../components/brand-logo.jsx';
import { register, signIn } from './actions.js';

export const metadata = { title: 'Account' };

const notices = {
  credentials: 'Check your email and password and try again.',
  invalid: 'Enter a valid email, name, and a password with at least 10 characters.',
  rate: 'Too many attempts. Try again in 15 minutes.',
  exists: 'An account already exists for this email. Sign in to continue.',
};

export default async function AccountPage({ searchParams }) {
  const account = await currentAccount();
  if (account) redirect(account.role === 'admin' ? '/admin' : account.role === 'merchant' ? '/partners' : '/cards');
  const { mode, notice } = await searchParams;
  const joining = mode === 'join' || mode === 'partner';

  return (
    <section className="auth-layout wrap">
      <div className="auth-intro">
        <BrandLogo />
        <h1>{joining ? 'A better way to dine out.' : 'Good to see you again.'}</h1>
        <p>Keep your cards, restaurant offers, and dining savings in one place.</p>
      </div>
      <div className="form-panel">
        <h2>{joining ? 'Create your account' : 'Sign in'}</h2>
        {Object.hasOwn(notices, notice) && <p className="notice error" role="alert">{notices[notice]}</p>}
        <form action={joining ? register : signIn} className="form-grid">
          {joining && <label>Name<input name="name" autoComplete="name" minLength={2} maxLength={80} required /></label>}
          <label>Email<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
          <label>Password<input name="password" type="password" autoComplete={joining ? 'new-password' : 'current-password'} minLength={joining ? 10 : undefined} maxLength={256} required /></label>
          {joining && <label>Account type<select name="role" defaultValue={mode === 'partner' ? 'merchant' : 'diner'}><option value="diner">Diner</option><option value="merchant">Restaurant partner</option></select></label>}
          <button className="button" type="submit">{joining ? 'Create account' : 'Sign in'}</button>
        </form>
        <p className="muted"><LockKeyhole size={14} aria-hidden="true" /> Your account stores card products only.</p>
        <Link className="text-link" href={joining ? '/account' : '/account?mode=join'}>
          {joining ? 'Already have an account? Sign in' : `New to ${brandName}? Create an account`}
        </Link>
      </div>
    </section>
  );
}
