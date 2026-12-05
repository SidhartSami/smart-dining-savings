import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { rows } from '../../src/db.js';
import { currentAccount } from '../../src/session.js';
import { today } from '../../src/display.js';
import { dayLabels } from '../components/deal-results.jsx';
import { pauseOffer, saveOffer, saveRestaurant } from './actions.js';

export const metadata = { title: 'Restaurant Partners' };

const notices = {
  submitted: 'Saved and submitted for admin review.',
  paused: 'Offer paused.',
  stale: 'This item changed or is unavailable. Reload the form and try again.',
  'restaurant-invalid': 'Check the restaurant fields, price, and percentage rates.',
  'offer-invalid': 'Check the card, discount amount, validity dates, weekdays, and terms.',
};
const percent = { type: 'number', min: '0', max: '100', step: '.01', required: true };
const currency = { type: 'number', min: '0', max: '1000000', step: '.01' };

function RestaurantForm({ restaurant }) {
  return <form className="form-panel" action={saveRestaurant}>
    <h2>{restaurant ? 'Edit restaurant' : 'Add a restaurant'}</h2>
    <input type="hidden" name="id" value={restaurant?.id ?? randomUUID()} />
    <input type="hidden" name="revision" value={restaurant?.revision ?? 0} />
    <div className="form-grid two">
      <label className="full">Restaurant name<input name="name" defaultValue={restaurant?.name} minLength={2} maxLength={90} required /></label>
      <label>City<input name="city" defaultValue={restaurant?.city} minLength={2} maxLength={90} required /></label>
      <label>Neighborhood<input name="area" defaultValue={restaurant?.area} minLength={2} maxLength={90} required /></label>
      <label>Cuisine<input name="cuisine" defaultValue={restaurant?.cuisine} minLength={2} maxLength={90} required /></label>
      <label>Typical subtotal per diner (Rs.)<input name="price" {...currency} min=".01" defaultValue={restaurant ? restaurant.price / 100 : ''} required /></label>
      <label>Service charge (%)<input name="service" {...percent} defaultValue={(restaurant?.service_bps ?? 0) / 100} /></label>
      <label>Tax (%)<input name="tax" {...percent} defaultValue={(restaurant?.tax_bps ?? 0) / 100} /></label>
      <label className="full">Description<textarea name="description" rows={3} defaultValue={restaurant?.description} minLength={12} maxLength={700} required /></label>
    </div>
    <button className="button" type="submit">Submit listing for review</button>
  </form>;
}

function OfferForm({ offer, restaurants, cards }) {
  return <form className="form-panel" action={saveOffer}>
    <h2>{offer ? 'Edit offer' : 'Create an offer'}</h2>
    <input type="hidden" name="id" value={offer?.id ?? randomUUID()} />
    <input type="hidden" name="revision" value={offer?.revision ?? 0} />
    <div className="form-grid two">
      {offer ? <input type="hidden" name="restaurant" value={offer.restaurant_id} /> : <label>Restaurant<select name="restaurant" required>{restaurants.map((restaurant) => <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>)}</select></label>}
      <label>Eligible card<select name="card" defaultValue={offer?.card_id} required>{cards.map((card) => <option key={card.id} value={card.id}>{card.bank} {card.name}</option>)}</select></label>
      <label>Discount (%)<input name="discount" {...percent} min=".01" defaultValue={offer ? offer.discount_bps / 100 : ''} /></label>
      <label>Maximum discount (Rs.), optional<input name="cap" {...currency} min=".01" defaultValue={offer?.cap ? offer.cap / 100 : ''} /></label>
      <label>Minimum spend (Rs.)<input name="minimum" {...currency} defaultValue={(offer?.minimum_spend ?? 0) / 100} required /></label>
      <label>Starts on<input type="date" name="start" defaultValue={offer?.starts_on ?? today()} required /></label>
      <label>Ends on<input type="date" name="end" defaultValue={offer?.ends_on ?? ''} required /></label>
      <fieldset className="weekday-picker full"><legend>Eligible days</legend>{dayLabels.map((label, day) => <label className="card-option" key={label}><input type="checkbox" name="weekday" value={day} defaultChecked={!offer || offer.weekdays.includes(day)} />{label}</label>)}</fieldset>
      <label className="full">Offer terms<textarea name="terms" rows={3} defaultValue={offer?.terms} minLength={8} maxLength={1000} required /></label>
    </div>
    <button className="button" type="submit">Submit offer for review</button>
  </form>;
}

export default async function PartnersPage({ searchParams }) {
  const [account, params] = await Promise.all([currentAccount(), searchParams]);
  if (account?.role !== 'merchant') return <section className="wrap page-section"><div className="page-heading"><h1>Restaurant Partners</h1><p>List a restaurant, publish card offers after review, and update your terms as they change.</p></div>{!account && <div className="actions"><Link className="button" href="/account?mode=partner">Create a partner account</Link><Link className="text-link" href="/account">Sign in</Link></div>}{account && <p className="notice">Sign in with a restaurant partner account to manage listings.</p>}</section>;

  const [restaurants, offers, cards] = await Promise.all([
    rows('SELECT * FROM restaurants WHERE owner_id = $1 ORDER BY created_at DESC', [account.id]),
    rows(`SELECT offers.id,offers.restaurant_id,offers.card_id,offers.discount_bps,offers.cap,
                 offers.minimum_spend,offers.weekdays,offers.terms,offers.status,offers.revision,
                 starts_on::text AS starts_on,ends_on::text AS ends_on,restaurants.name AS restaurant_name,
                 card_products.bank, card_products.name AS card_name
          FROM offers JOIN restaurants ON restaurants.id = restaurant_id
          JOIN card_products ON card_products.id = card_id
          WHERE owner_id = $1 ORDER BY offers.created_at DESC`, [account.id]),
    rows('SELECT id,bank,name FROM card_products WHERE active ORDER BY bank,name'),
  ]);
  const selectedRestaurant = restaurants.find(({ id }) => id === params.editRestaurant);
  const selectedOffer = offers.find(({ id }) => id === params.editOffer);

  return <section className="wrap page-section">
    <div className="page-heading"><h1>Restaurant workspace</h1><p>Review your listings and offers, and submit changes for approval.</p></div>
    {Object.hasOwn(notices, params.notice) && <p className="notice" role="status">{notices[params.notice]}</p>}
    <div className="workspace-grid">
      <div className="stack">
        <section className="panel stack"><h2>Your restaurants</h2>
          {restaurants.length ? <ul className="clean-list">{restaurants.map((restaurant) => <li key={restaurant.id}><div><strong>{restaurant.name}</strong><p className="subtle">{restaurant.area}, {restaurant.city} · {restaurant.status}</p></div><Link className="text-link" href={`/partners?editRestaurant=${restaurant.id}#restaurant-form`}>Edit</Link></li>)}</ul> : <p className="empty">Add a listing to start creating card offers.</p>}
        </section>
        <section className="panel stack"><h2>Your offers</h2>
          {offers.length ? <ul className="clean-list">{offers.map((offer) => <li key={offer.id}><div><strong>{offer.restaurant_name}</strong><p className="subtle">{offer.bank} {offer.card_name} · {offer.discount_bps / 100}% · {offer.status}</p></div><div className="actions"><Link className="text-link" href={`/partners?editOffer=${offer.id}#offer-form`}>Edit</Link>{offer.status !== 'hidden' && <form action={pauseOffer}><input type="hidden" name="id" value={offer.id} /><input type="hidden" name="revision" value={offer.revision} /><button className="button outline small" type="submit">Pause</button></form>}</div></li>)}</ul> : <p className="empty">Submitted offers will appear here.</p>}
        </section>
      </div>
      <div className="stack">
        <section id="restaurant-form"><RestaurantForm restaurant={selectedRestaurant} key={selectedRestaurant?.id ?? 'new'} /></section>
        {restaurants.length > 0 && cards.length > 0 && <section id="offer-form"><OfferForm offer={selectedOffer} restaurants={restaurants} cards={cards} key={selectedOffer?.id ?? 'new'} /></section>}
        {restaurants.length > 0 && cards.length === 0 && <p className="empty">An administrator needs to add a card product before you can create offers.</p>}
      </div>
    </div>
  </section>;
}
