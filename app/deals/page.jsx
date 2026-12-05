import Link from 'next/link';
import { Calculator } from 'lucide-react';
import { catalogOptions, diningResults, loadCatalog } from '../../src/catalog.js';
import { paisa, today, validDay } from '../../src/display.js';
import { currentAccount } from '../../src/session.js';
import DealResults from '../components/deal-results.jsx';

export const metadata = { title: 'Best Deals' };

export default async function DealsPage({ searchParams }) {
  const [account, params] = await Promise.all([currentAccount(), searchParams]);
  const submitted = params.compare === '1';
  const date = validDay(params.date) ? params.date : today();
  const catalog = await loadCatalog(account?.id, date);
  const cardProductIds = submitted
    ? catalog.cards.filter(({ id }) => [params.card].flat().includes(id)).map(({ id }) => id)
    : catalog.saved;
  const subtotal = paisa(params.bill);
  const budget = params.budget ? paisa(params.budget) : undefined;
  const branchId = typeof params.restaurant === 'string' ? params.restaurant : '';
  const city = typeof params.city === 'string' ? params.city : '';
  const cuisine = typeof params.cuisine === 'string' ? params.cuisine : '';
  const valid = Boolean(subtotal && cardProductIds.length && budget !== null && validDay(params.date) &&
    (!branchId || catalog.restaurants.some(({ id }) => id === branchId)));
  const scoped = branchId ? { ...catalog, restaurants: catalog.restaurants.filter(({ id }) => id === branchId) } : catalog;
  const results = submitted && valid ? diningResults(scoped, { city, cuisine, date, subtotal, budget, cardProductIds, onlyDeals: true }) : [];

  return (
    <section className="wrap page-section">
      <div className="page-heading"><h1>Best Deals</h1><p>Enter the bill before tax and service. Compare eligible cards using the estimated amount you’ll actually pay.</p></div>
      <form action="/deals#deal-results" className="form-panel">
        <input type="hidden" name="compare" value="1" />
        <div className="form-grid two">
          <label>Estimated subtotal (Rs.)<input type="number" name="bill" min=".01" max="1000000" step=".01" defaultValue={params.bill ?? ''} placeholder="5000" required /></label>
          <label>Total budget (Rs.), optional<input type="number" name="budget" min="0" max="1000000" step=".01" defaultValue={params.budget ?? ''} placeholder="4500" /></label>
          <label>Dining date<input type="date" name="date" defaultValue={date} required /></label>
          <label>Restaurant<select name="restaurant" defaultValue={branchId}><option value="">All restaurants</option>{catalog.restaurants.map((restaurant) => <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>)}</select></label>
          <label>City<select name="city" defaultValue={city}><option value="">Any city</option>{catalogOptions(catalog, 'city').map((option) => <option key={option}>{option}</option>)}</select></label>
          <label>Cuisine<select name="cuisine" defaultValue={cuisine}><option value="">Any cuisine</option>{catalogOptions(catalog, 'cuisine').map((option) => <option key={option}>{option}</option>)}</select></label>
        </div>
        <fieldset className="card-picker"><legend>Cards to compare</legend>
          {catalog.cards.map((card) => <label className="card-option" key={card.id}><input type="checkbox" name="card" value={card.id} defaultChecked={cardProductIds.includes(card.id)} /><span><strong>{card.bank}</strong>{' '}{card.name}</span></label>)}
          {!catalog.cards.length && <p className="empty">No card products are available yet.</p>}
        </fieldset>
        <button className="button" type="submit"><Calculator size={17} aria-hidden="true" /> Compare my cards</button>
      </form>
      <section className="stack" id="deal-results" aria-labelledby="deal-results-title">
        <div className="section-line"><h2 id="deal-results-title">Bill comparison</h2><Link href="/cards" className="text-link">Manage cards</Link></div>
        {submitted && !valid ? <p className="notice error" role="alert">Enter a valid bill and date, and choose at least one card.</p>
          : submitted ? <DealResults items={results} cards={catalog.cards} />
          : <p className="empty">Choose your cards and enter a subtotal to see prices and offer terms.</p>}
        <p className="subtle">Estimates apply one offer per bill. The calculator applies service to the discounted subtotal, then tax to the subtotal plus service. Confirm final terms with the restaurant.</p>
      </section>
    </section>
  );
}
