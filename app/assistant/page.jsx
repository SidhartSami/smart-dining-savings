import { loadCatalog } from '../../src/catalog.js';
import { currentAccount } from '../../src/session.js';
import DiningChat from './dining-chat.jsx';

export const metadata = { title: 'Dining Assistant' };

export default async function AssistantPage() {
  const account = await currentAccount();
  const catalog = await loadCatalog(account?.id);
  return <section className="wrap page-section">
    <div className="page-heading"><h1>Dining Assistant</h1><p>Ask in your own words. Include a city or neighborhood, cuisine, party size, and budget, then follow up to refine the results.</p></div>
    <DiningChat cards={catalog.cards} saved={catalog.saved} canUseModel={Boolean(account && process.env.OPENAI_API_KEY)} />
    <p className="subtle">Recommendations use published offers and the same bill calculator as Best Deals.</p>
  </section>;
}
