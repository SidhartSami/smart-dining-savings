import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Calculator, Heart, MapPin } from 'lucide-react';
import { loadCatalog } from '../../../src/catalog.js';
import { money, today } from '../../../src/display.js';
import { currentAccount } from '../../../src/session.js';
import { OfferTerms } from '../../components/deal-results.jsx';
import { RestaurantPhoto } from '../../components/restaurant-card.jsx';
import { setFavorite } from '../../savings/actions.js';

export default async function RestaurantPage({ params }) {
  const [{ id }, account] = await Promise.all([params, currentAccount()]);
  const catalog = await loadCatalog(account?.id);
  const restaurant = catalog.restaurants.find((item) => item.id === id);
  if (!restaurant) notFound();
  const saved = catalog.favorites.includes(id);
  const cards = new Map(catalog.cards.map((card) => [card.id, card]));
  const date = today();

  return <article className="wrap page-section">
    <Link className="text-link" href="/#restaurants">Back to discovery</Link>
    <div className="detail-intro panel">
      <div className="stack">
        <span className="pill">{restaurant.cuisine}{restaurant.demo ? ' · Demo' : ''}</span>
        <div className="page-heading"><h1>{restaurant.name}</h1><p><MapPin size={17} aria-hidden="true" /> {restaurant.area}, {restaurant.city}</p></div>
        <p>{restaurant.description}</p>
        <p className="subtle">Typical subtotal {money(restaurant.price)} per diner · Service {restaurant.serviceChargeBps / 100}% · Tax {restaurant.taxBps / 100}%</p>
        <div className="actions">
          <Link className="button" href={`/deals?restaurant=${id}&bill=${restaurant.price / 100}`}><Calculator size={17} aria-hidden="true" /> Estimate my bill</Link>
          {account?.role === 'diner' ? <form action={setFavorite}><input type="hidden" name="restaurant" value={id} /><input type="hidden" name="saved" value={saved ? '1' : '0'} /><button className="button outline" type="submit"><Heart size={17} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />{saved ? 'Remove favorite' : 'Save favorite'}</button></form> : !account && <Link className="button outline" href="/account"><Heart size={17} aria-hidden="true" /> Sign in to save</Link>}
        </div>
      </div>
      <RestaurantPhoto restaurant={restaurant} className="detail-photo" />
    </div>
    <section className="stack"><h2>Card offers</h2>
      {restaurant.offers.length ? restaurant.offers.map((offer) => {
        const card = cards.get(offer.cardProductId);
        return <div className="panel stack" key={offer.id}>
          <div className="section-line"><div><h3>{card.bank} {card.name}</h3><p className="subtle">{offer.startsOn > date ? 'Upcoming offer' : catalog.saved.includes(card.id) ? 'Matches a saved card' : 'Card product required'}</p></div><span className="pill">{offer.discountBps / 100}% off</span></div>
          <OfferTerms offer={offer} />
        </div>;
      }) : <p className="empty">There are no current or upcoming published offers for this restaurant.</p>}
    </section>
  </article>;
}
