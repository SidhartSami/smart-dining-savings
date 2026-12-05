import { getCachedCatalog } from '../../src/chat-retrieval.js';
import { rows } from '../../src/db.js';
import { currentAccount } from '../../src/session.js';
import OnboardingClient from './onboarding-client.jsx';

export const metadata = { title: 'Scan Your Cards' };

export default async function OnboardingPage() {
  const catalog = getCachedCatalog();
  const account = await currentAccount();
  let initialSaved = [];
  if (account) {
    const saved = await rows('SELECT card_id FROM saved_cards WHERE account_id = $1', [account.id]);
    initialSaved = saved.map((row) => row.card_id);
  }
  return <OnboardingClient cards={catalog.cards} initialSaved={initialSaved} />;
}
