import { getCachedCatalog } from '../../src/chat-retrieval.js';
import { rows } from '../../src/db.js';
import { today } from '../../src/display.js';
import { currentAccount } from '../../src/session.js';
import AssistantClient from './assistant-client.jsx';

export const metadata = { title: 'Dining Concierge' };

export default async function AssistantPage() {
  const catalog = getCachedCatalog();
  const account = await currentAccount();
  let initialSaved = [];
  if (account) {
    const saved = await rows('SELECT card_id FROM saved_cards WHERE account_id = $1', [account.id]);
    initialSaved = saved.map((row) => row.card_id);
  }
  return <AssistantClient cards={catalog.cards} initialSaved={initialSaved} date={today()} />;
}
