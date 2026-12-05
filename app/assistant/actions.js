'use server';

import { rows } from '../../src/db.js';
import { currentAccount } from '../../src/session.js';
import { diningResults, loadCatalog } from '../../src/catalog.js';
import { combineFilters, mentionedCards, parseQuestion } from '../../src/dining-request.js';
import { modelFilters } from '../../src/dining-model.js';
import { today } from '../../src/display.js';

async function modelAllowance(account) {
  if (!account || !process.env.OPENAI_API_KEY) return false;
  const [entry] = await rows(
    `INSERT INTO auth_attempts (key,attempts,resets_at) VALUES ($1,1,now() + INTERVAL '1 hour')
     ON CONFLICT (key) DO UPDATE SET
       attempts=CASE WHEN auth_attempts.resets_at <= now() THEN 1 ELSE auth_attempts.attempts+1 END,
       resets_at=CASE WHEN auth_attempts.resets_at <= now() THEN EXCLUDED.resets_at ELSE auth_attempts.resets_at END
     RETURNING attempts`, [`assistant:${account.id}`],
  );
  return entry.attempts <= 15;
}

export async function askAssistant(previous, form) {
  const question = String(form.get('question') ?? '').trim();
  if (question.length < 3 || question.length > 500) return { error: 'Enter a dining request between 3 and 500 characters.' };
  const account = await currentAccount();
  const currentDate = today();
  let catalog = await loadCatalog(account?.id, currentDate);
  const selected = [...new Set(form.getAll('card'))];
  const mentioned = mentionedCards(question, catalog.cards);
  const active = new Set(catalog.cards.map(({ id }) => id));
  const priorCards = Array.isArray(previous?.cardProductIds) ? previous.cardProductIds : [];
  const cardProductIds = (mentioned.length ? mentioned : selected.length ? selected : priorCards)
    .filter((id) => active.has(id));
  const local = parseQuestion(question, catalog, currentDate);
  const model = form.get('model') === '1' && await modelAllowance(account)
    ? await modelFilters(question, catalog.restaurants, currentDate) : null;
  const criteria = combineFilters(previous?.criteria, local, model, catalog);
  const date = criteria.date ?? currentDate;
  if (date !== currentDate) catalog = await loadCatalog(account?.id, date);
  const results = cardProductIds.length ? diningResults(catalog, {
    city: criteria.city ?? catalog.preferences?.city ?? '',
    area: criteria.area ?? '',
    cuisine: criteria.cuisine ?? catalog.preferences?.cuisine ?? '',
    date, cardProductIds,
    subtotal: criteria.subtotal ?? undefined,
    budget: criteria.budget ?? undefined,
    partySize: criteria.partySize ?? 1,
    onlyDeals: true,
  }).slice(0, 5) : [];
  return { question, criteria, date, results, cardProductIds };
}
