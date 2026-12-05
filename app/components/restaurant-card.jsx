import Link from 'next/link';
import { ArrowUpRight, MapPin, Utensils } from 'lucide-react';
import { money } from '../../src/display.js';

export function RestaurantPhoto({ restaurant, className = '' }) {
  return (
    <div className={`restaurant-photo ${className}`}>
      {restaurant.image
        ? <img src={`/dining/${restaurant.image}.jpg`} alt="" loading="lazy" />
        : <Utensils size={34} aria-hidden="true" />}
    </div>
  );
}

export default function RestaurantCard({ item }) {
  const { restaurant, deals, liveOffers, estimatedTotal } = item;
  const topRate = Math.max(0, ...liveOffers.map((offer) => offer.discountBps / 100));
  return (
    <article className="restaurant-card">
      <Link className="restaurant-media" href={`/restaurants/${restaurant.id}`} aria-label={restaurant.name}>
        <RestaurantPhoto restaurant={restaurant} />
        {topRate > 0 && <span className="offer-tag">{topRate}% off</span>}
      </Link>
      <div className="restaurant-body">
        <div className="restaurant-meta">
          <span>{restaurant.cuisine}</span>
          <span><MapPin size={14} aria-hidden="true" /> {restaurant.area}, {restaurant.city}</span>
        </div>
        <h3><Link href={`/restaurants/${restaurant.id}`}>{restaurant.name}</Link></h3>
        <p>{restaurant.description}</p>
        <div className="restaurant-bottom">
          <span>{deals[0] ? `Save ${money(deals[0].estimatedSavings)} with your card` : `Est. ${money(estimatedTotal)} per diner`}</span>
          <Link href={`/restaurants/${restaurant.id}`} aria-label={`View ${restaurant.name}`}><ArrowUpRight size={17} /></Link>
        </div>
      </div>
    </article>
  );
}
