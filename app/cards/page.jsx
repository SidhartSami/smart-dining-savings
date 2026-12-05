import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CreditCard } from 'lucide-react';
import { catalogOptions, loadCatalog } from '../../src/catalog.js';
import { currentAccount } from '../../src/session.js';
import { saveCards } from './actions.js';

export const metadata = { title: 'My Cards' };

export default async function CardsPage({ searchParams }) {
  const [account, { notice }] = await Promise.all([currentAccount(), searchParams]);
  if (!account) redirect('/?tab=cards');
  if (account?.role !== 'diner') {
    return <section className="wrap page-section"><div className="page-heading"><h1>My Cards</h1><p>Save the card products you use to see matching offers as you browse.</p></div><Link href={account ? '/deals' : '/account'} className="button">{account ? 'Compare offers as a guest' : 'Sign in to save cards'}</Link><Link href="/deals" className="text-link">Try Best Deals</Link></section>;
  }
  const catalog = await loadCatalog(account.id);
  const options = (field) => [...new Set([...catalogOptions(catalog, field), catalog.preferences?.[field]].filter(Boolean))].sort();

  return (
    <section className="wrap page-section">
      <div className="page-heading"><h1>My Cards</h1><p>Choose your card products and dining preferences. We ask only for the product name.</p></div>
      {notice === 'saved' && <p className="notice" role="status">Cards and preferences saved.</p>}
      {notice === 'invalid' && <p className="notice error" role="alert">One or more card products are unavailable.</p>}
      <form action={saveCards} className="form-panel">
        <fieldset className="card-picker">
          <legend>Your card products</legend>
          {catalog.cards.map((card) => <label className="card-option" key={card.id}>
            <input type="checkbox" name="card" value={card.id} defaultChecked={catalog.saved.includes(card.id)} />
            <CreditCard size={22} aria-hidden="true" /><span><strong>{card.bank}</strong>{' '}{card.name}</span>
          </label>)}
          {!catalog.cards.length && <p className="empty">The card catalog is empty.</p>}
        </fieldset>
        <div className="form-grid two">
          <label>Preferred city<select name="city" defaultValue={catalog.preferences?.city ?? ''}><option value="">Any city</option>{options('city').map((city) => <option key={city}>{city}</option>)}</select></label>
          <label>Favorite cuisine<select name="cuisine" defaultValue={catalog.preferences?.cuisine ?? ''}><option value="">Any cuisine</option>{options('cuisine').map((cuisine) => <option key={cuisine}>{cuisine}</option>)}</select></label>
        </div>
        <button className="button" type="submit">Save cards and preferences</button>
      </form>
    </section>
  );
}
