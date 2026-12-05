import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { Heart, Wallet } from 'lucide-react';
import { rows } from '../../src/db.js';
import { dateLabel, money, today } from '../../src/display.js';
import { requireAccount } from '../../src/session.js';
import { deleteSaving, recordSaving, setFavorite } from './actions.js';

export const metadata = { title: 'My Savings' };

const notices = { invalid: 'Enter a positive amount and a date on or before today.', saved: 'Saving recorded.', unavailable: 'This saving already exists or the restaurant is unavailable.' };

export default async function SavingsPage({ searchParams }) {
  const [account, { notice }] = await Promise.all([requireAccount('diner'), searchParams]);
  const [history, restaurants, favorites] = await Promise.all([
    rows(`SELECT savings.id, restaurants.name, savings.amount, dined_on::text AS date
          FROM savings JOIN restaurants ON restaurants.id = savings.restaurant_id
          WHERE account_id = $1 ORDER BY dined_on DESC, savings.id`, [account.id]),
    rows("SELECT id,name,city FROM restaurants WHERE status = 'published' ORDER BY name"),
    rows(`SELECT restaurants.id,name,city FROM favorites JOIN restaurants ON restaurants.id = restaurant_id
          WHERE account_id = $1 AND status = 'published' ORDER BY name`, [account.id]),
  ]);
  return <section className="wrap page-section">
    <div className="page-heading"><h1>My Savings</h1><p>Track discounts you actually received and keep your favorite tables handy.</p></div>
    {Object.hasOwn(notices, notice) && <p className={`notice ${notice === 'saved' ? '' : 'error'}`} role="status">{notices[notice]}</p>}
    <div className="workspace-grid">
      <div className="stack">
        <div className="panel stat-panel"><Wallet aria-hidden="true" /><h2>{money(history.reduce((sum, entry) => sum + entry.amount, 0))}</h2><p>{history.length} recorded {history.length === 1 ? 'saving' : 'savings'}</p></div>
        <form action={recordSaving} className="form-panel">
          <h2>Record a discount</h2>
          <input type="hidden" name="entry" value={randomUUID()} />
          <label>Restaurant<select name="restaurant" required><option value="">Choose a restaurant</option>{restaurants.map((restaurant) => <option key={restaurant.id} value={restaurant.id}>{restaurant.name} · {restaurant.city}</option>)}</select></label>
          <label>Actual savings (Rs.)<input type="number" name="amount" required min=".01" max="1000000" step=".01" /></label>
          <label>Date<input type="date" name="date" defaultValue={today()} max={today()} required /></label>
          <button className="button" type="submit">Record saving</button>
        </form>
      </div>
      <div className="stack">
        <section className="panel stack"><h2>Savings history</h2>
          {history.length ? <ul className="clean-list">{history.map((entry) => <li key={entry.id}><div><strong>{entry.name}</strong><p className="subtle">{dateLabel(entry.date)}</p></div><div className="actions"><strong>{money(entry.amount)}</strong><form action={deleteSaving}><input type="hidden" name="entry" value={entry.id} /><button className="button outline small" type="submit" aria-label={`Remove saving from ${entry.name} on ${dateLabel(entry.date)}`}>Remove</button></form></div></li>)}</ul> : <p className="empty">Your recorded discounts will appear here.</p>}
        </section>
        <section className="panel stack"><h2>Favorite restaurants</h2>
          {favorites.length ? <ul className="clean-list">{favorites.map((restaurant) => <li key={restaurant.id}><Link href={`/restaurants/${restaurant.id}`} className="text-link">{restaurant.name}</Link><form action={setFavorite}><input type="hidden" name="restaurant" value={restaurant.id} /><input type="hidden" name="saved" value="1" /><input type="hidden" name="from" value="savings" /><button className="button outline small" type="submit">Remove</button></form></li>)}</ul> : <p className="empty"><Heart size={17} aria-hidden="true" /> Save restaurants from their listing pages.</p>}
        </section>
      </div>
    </div>
  </section>;
}
