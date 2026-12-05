import { z } from 'zod';
import { paisa, validDay } from './display.js';

const smallText = z.string().trim().max(90);
export const requestFilters = z.object({
  city: smallText.nullable(),
  area: smallText.nullable(),
  cuisine: smallText.nullable(),
  date: z.string().refine(validDay).nullable(),
  partySize: z.number().int().min(1).max(30).nullable(),
  budget: z.number().int().min(0).max(100_000_000).nullable(),
  subtotal: z.number().int().min(1).max(100_000_000).nullable(),
});

const groupWords = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const amount = '(?:rs\\.?|pkr|₨)?\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)\\s*(k|thousand)?';
const budgetPattern = new RegExp(`\\b(?:under|within|up to|budget(?: of| is|:)?|less than|max(?:imum)?)\\s+${amount}`, 'i');
const subtotalPattern = new RegExp(`\\b(?:subtotal|bill(?: of| is|:)?|spend(?:ing)?)\\s+${amount}`, 'i');
const words = (text) => ` ${text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

function findOption(query, options) {
  return [...options].sort((a, b) => b.length - a.length).find((option) => words(query).includes(words(option))) ?? null;
}

function matchedMoney(query, pattern) {
  const match = query.match(pattern);
  if (!match) return null;
  const value = paisa(match[1].replaceAll(',', ''));
  if (value === null) return null;
  const scaled = match[2] ? value * 1000 : value;
  return scaled <= 100_000_000 ? scaled : null;
}

export function parseQuestion(question, catalog, date) {
  const options = (key) => [...new Set(catalog.restaurants.map((restaurant) => restaurant[key]))];
  const explicitDate = question.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
  const tomorrow = new Date(`${date}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const party = question.match(/\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:people|diners|guests|of us)\b|\b(?:table|dinner|lunch|meal) for (\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\b/i);
  const withFriends = question.match(/\bwith (\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten) friends?\b/i)?.[1];
  const count = (text) => groupWords[text.toLowerCase()] ?? Number(text);
  const size = party ? count(party[1] ?? party[2]) : withFriends ? count(withFriends) + 1 : null;
  return {
    city: findOption(question, options('city')),
    area: findOption(question, options('area')),
    cuisine: findOption(question, options('cuisine')),
    date: validDay(explicitDate) ? explicitDate : /\btomorrow\b/i.test(question) ? tomorrow.toISOString().slice(0, 10)
      : /\b(?:today|tonight)\b/i.test(question) ? date : null,
    partySize: size >= 1 && size <= 30 ? size : null,
    budget: matchedMoney(question, budgetPattern),
    subtotal: matchedMoney(question, subtotalPattern) || null,
  };
}

export function mentionedCards(question, cards) {
  const normalized = words(question);
  return cards.filter(({ bank, name }) => {
    const shortName = name.replace(/\s+(?:credit|debit)$/i, '');
    return normalized.includes(words(`${bank} ${name}`)) ||
      (normalized.includes(words(bank)) && normalized.includes(words(shortName)));
  }).map(({ id }) => id);
}

export function combineFilters(previous, local, model, catalog) {
  const prior = requestFilters.safeParse(previous).data ?? {};
  const updated = {};
  for (const key of Object.keys(requestFilters.shape)) {
    updated[key] = local[key] ?? model?.[key] ?? prior[key] ?? null;
  }
  for (const key of ['city', 'area', 'cuisine']) {
    if (!catalog.restaurants.some((restaurant) => restaurant[key] === updated[key])) updated[key] = null;
  }
  return updated;
}
