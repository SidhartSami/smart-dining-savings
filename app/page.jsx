import Link from 'next/link';
import { ArrowRight, CreditCard, MapPin, Search, SlidersHorizontal } from 'lucide-react';
import { currentAccount } from '../src/session.js';
import { catalogOptions, diningResults, loadCatalog } from '../src/catalog.js';
import { paisa } from '../src/display.js';
import RestaurantCard from './components/restaurant-card.jsx';

const value = (input) => typeof input === 'string' ? input.trim().slice(0, 80) : '';

export default async function Home({ searchParams }) {
  const [account, params] = await Promise.all([currentAccount(), searchParams]);
  const catalog = await loadCatalog(account?.id);
  const search = value(params.q);
  const city = value(params.city);
  const cuisine = value(params.cuisine);
  const area = value(params.area);
  const budgetInput = value(params.budget);
  const budget = budgetInput ? paisa(budgetInput) : undefined;
  const onlyDeals = params.eligible === '1';
  const results = diningResults(catalog, { search, city, cuisine, area, budget: budget ?? undefined, onlyDeals });
  const filtering = Boolean(search || city || cuisine || area || budgetInput || onlyDeals);

  return (
    <div className="wrap discovery">
      {params.notice === 'forbidden' && <p className="notice error" role="alert">This page is for a different account type.</p>}
      <section className="hero" aria-labelledby="discovery-title">
        <div className="hero-content">
          <p className="hero-label"><CreditCard size={17} aria-hidden="true" /> Dining offers for your cards</p>
          <h1 id="discovery-title">Eat well.<br /><em>Spend less.</em></h1>
          <p className="hero-description">Find a place you’ll love, see which card to use, and estimate what you’ll pay before you go.</p>
          <Link className="button light" href="/deals">Find my best deal <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
        <div className="hero-image" />
      </section>

      <section id="restaurants" className="discovery-list" aria-labelledby="restaurant-title">
        <div className="section-line">
          <div>
            <h2 id="restaurant-title">{filtering ? 'Search results' : 'Find your next table'}</h2>
            <p className="muted">{catalog.saved.length > 0 ? 'Recommendations consider your saved cards and dining preferences.' : 'Explore restaurants, then add your cards to see your savings.'}</p>
          </div>
          <Link className="text-link" href="/cards">Manage cards <ArrowRight size={15} aria-hidden="true" /></Link>
        </div>
        <form className="filter-bar" action="/#restaurants">
          <label className="search-field"><span><Search size={15} /> Search</span><input name="q" defaultValue={search} placeholder="Restaurant or neighborhood" /></label>
          <label><span><MapPin size={15} /> City</span><select name="city" defaultValue={city}><option value="">All cities</option>{catalogOptions(catalog, 'city').map((option) => <option key={option}>{option}</option>)}</select></label>
          <label>Neighborhood<select name="area" defaultValue={area}><option value="">Any area</option>{catalogOptions(catalog, 'area').map((option) => <option key={option}>{option}</option>)}</select></label>
          <label>Cuisine<select name="cuisine" defaultValue={cuisine}><option value="">All cuisines</option>{catalogOptions(catalog, 'cuisine').map((option) => <option key={option}>{option}</option>)}</select></label>
          <label>Budget per diner<input type="number" min="0" max="1000000" step=".01" name="budget" defaultValue={budgetInput} placeholder="Rs." /></label>
          <button className="button" type="submit"><SlidersHorizontal size={16} aria-hidden="true" /> Apply filters</button>
          {catalog.saved.length > 0 && <label className="check-line"><input name="eligible" type="checkbox" value="1" defaultChecked={onlyDeals} /> Eligible for my cards</label>}
        </form>
        {budget === null && <p className="notice error" role="alert">Enter a valid dining budget in rupees.</p>}
        {filtering && <div className="section-line search-summary"><p>{results.length} {results.length === 1 ? 'restaurant' : 'restaurants'}</p><Link className="text-link" href="/#restaurants">Clear filters</Link></div>}
        {catalog.restaurants.some(({ demo }) => demo) && <p className="subtle">Demo listings and offers are fictional.</p>}
        <div className="restaurant-grid">
          {results.length ? results.map((item) => <RestaurantCard key={item.restaurant.id} item={item} />) : <p className="empty">No restaurants match these filters.</p>}
        </div>
      </section>
    </div>
  );
}
