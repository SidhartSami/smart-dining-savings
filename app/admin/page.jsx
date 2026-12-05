import { rows } from '../../src/db.js';
import { requireAccount } from '../../src/session.js';
import { OfferTerms } from '../components/deal-results.jsx';
import { addCard, reviewItem, toggleCard } from './actions.js';

export const metadata = { title: 'Admin' };

const notices = {
  updated: 'Changes saved.',
  invalid: 'Check the submitted values.',
  duplicate: 'That bank and card product already exist.',
  unavailable: 'The item changed, or the offer needs an active card, a published restaurant, and a valid end date.',
};

function ReviewButtons({ item, kind }) {
  return <form action={reviewItem} className="actions">
    <input type="hidden" name="id" value={item.id} />
    <input type="hidden" name="kind" value={kind} />
    <input type="hidden" name="revision" value={item.revision} />
    {item.status !== 'published' && <button className="button small" type="submit" name="decision" value="published">Publish</button>}
    {item.status !== 'hidden' && <button className="button outline small" type="submit" name="decision" value="hidden">Hide</button>}
  </form>;
}

export default async function AdminPage({ searchParams }) {
  await requireAccount('admin');
  const [{ notice }, restaurants, offers, cards, accounts] = await Promise.all([
    searchParams,
    rows(`SELECT restaurants.*,accounts.name AS owner FROM restaurants LEFT JOIN accounts ON owner_id=accounts.id
          ORDER BY (restaurants.status='pending') DESC,restaurants.created_at DESC`),
    rows(`SELECT offers.id,offers.revision,offers.status,offers.discount_bps,offers.cap,offers.weekdays,offers.terms,
                 minimum_spend AS "minimumSpend", starts_on::text AS "startsOn",ends_on::text AS "endsOn",
                 verified_at::date::text AS "verifiedOn",restaurants.name AS restaurant,
                 card_products.bank,card_products.name AS card
          FROM offers JOIN restaurants ON restaurants.id=restaurant_id JOIN card_products ON card_products.id=card_id
          ORDER BY (offers.status='pending') DESC, offers.created_at DESC`),
    rows('SELECT * FROM card_products ORDER BY bank,name'),
    rows('SELECT role,count(*)::int AS total FROM accounts GROUP BY role ORDER BY role'),
  ]);

  return <section className="wrap page-section">
    <div className="page-heading"><h1>Platform admin</h1><p>Review restaurant listings, verify offer terms, and manage bank card products.</p></div>
    {Object.hasOwn(notices, notice) && <p className={`notice ${notice === 'updated' ? '' : 'error'}`} role="status">{notices[notice]}</p>}
    <div className="actions">{accounts.map(({ role, total }) => <span className="pill" key={role}>{role} accounts · {total}</span>)}<span className="pill">Pending reviews · {[...restaurants, ...offers].filter((item) => item.status === 'pending').length}</span></div>
    <div className="workspace-grid">
      <div className="stack">
        <section className="panel stack"><h2>Restaurant listings</h2>
          {restaurants.length ? <ul className="clean-list">{restaurants.map((restaurant) => <li key={restaurant.id}><div><strong>{restaurant.name}</strong><p className="subtle">{restaurant.city} · {restaurant.status} · {restaurant.demo ? 'Demo' : restaurant.owner}</p><p className="subtle">{restaurant.description}</p></div><ReviewButtons item={restaurant} kind="restaurant" /></li>)}</ul> : <p className="empty">No restaurants have been submitted.</p>}
        </section>
        <section className="panel stack"><h2>Card catalog</h2>
          <form action={addCard} className="form-grid"><label>Bank name<input name="bank" minLength={2} maxLength={90} required /></label><label>Card product<input name="name" minLength={2} maxLength={90} required /></label><button className="button" type="submit">Add card product</button></form>
          <ul className="clean-list">{cards.map((card) => <li key={card.id}><div><strong>{card.bank} {card.name}</strong><p className="subtle">{card.active ? 'Active' : 'Inactive'}</p></div><form action={toggleCard}><input type="hidden" name="id" value={card.id} /><input type="hidden" name="active" value={card.active ? '0' : '1'} /><button className="button outline small" type="submit">{card.active ? 'Deactivate' : 'Activate'}</button></form></li>)}</ul>
        </section>
      </div>
      <section className="panel stack"><h2>Offer reviews</h2>
        {offers.length ? <ul className="clean-list admin-offers">{offers.map((offer) => <li key={offer.id}><div><strong>{offer.restaurant} · {offer.discount_bps / 100}%</strong><p className="subtle">{offer.bank} {offer.card} · {offer.status}</p><details><summary>Review offer terms</summary><OfferTerms offer={offer} /></details></div><ReviewButtons item={offer} kind="offer" /></li>)}</ul> : <p className="empty">No offers have been submitted.</p>}
      </section>
    </div>
  </section>;
}
