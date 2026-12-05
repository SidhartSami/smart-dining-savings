'use client';

import { useActionState, useEffect, useState } from 'react';
import { ArrowUp, Sparkles } from 'lucide-react';
import { dateLabel, money } from '../../src/display.js';
import DealResults from '../components/deal-results.jsx';
import { askAssistant } from './actions.js';

const initial = {};

export default function DiningChat({ cards, saved, canUseModel }) {
  const [state, action, pending] = useActionState(askAssistant, initial);
  const [question, setQuestion] = useState('');
  const [model, setModel] = useState(false);
  const [selected, setSelected] = useState(saved);
  useEffect(() => {
    if (state.cardProductIds) setSelected(state.cardProductIds);
  }, [state.cardProductIds]);
  const example = 'Italian dinner in Gulberg under Rs. 4,500 with Summit Bank Signature.';
  const criteria = state.criteria;
  const applied = criteria ? [
    criteria.city, criteria.area, criteria.cuisine,
    `${criteria.partySize ?? 1} ${criteria.partySize > 1 ? 'diners' : 'diner'}`,
    criteria.subtotal === null ? 'Typical restaurant prices' : `${money(criteria.subtotal)} subtotal`,
    criteria.budget === null ? null : `${money(criteria.budget)} budget`,
    dateLabel(state.date),
    ...cards.filter(({ id }) => state.cardProductIds.includes(id)).map(({ bank, name }) => `${bank} ${name}`),
  ].filter(Boolean) : [];
  return <div className="stack">
    <form action={action} className="form-panel">
      <label>Your dining request<textarea rows={3} name="question" value={question} onChange={(event) => setQuestion(event.target.value)} minLength={3} maxLength={500} required placeholder="Where would you like to eat?" /></label>
      <div className="actions"><button className="button outline small" type="button" onClick={() => setQuestion(example)}>Use an example</button></div>
      <fieldset className="card-picker"><legend>Cards to use</legend>
        {cards.map((card) => <label className="card-option" key={card.id}><input type="checkbox" name="card" value={card.id} checked={selected.includes(card.id)} onChange={(event) => {
          setSelected(event.target.checked ? [...selected, card.id] : selected.filter((id) => id !== card.id));
        }} /><span><strong>{card.bank}</strong>{' '}{card.name}</span></label>)}
      </fieldset>
      {canUseModel && <label className="check-line"><input type="checkbox" name="model" value="1" checked={model} onChange={(event) => setModel(event.target.checked)} /> Send this request to OpenAI to interpret it</label>}
      <button className="button" type="submit" disabled={pending}>{pending ? 'Checking offers…' : 'Find dining deals'} <ArrowUp size={17} aria-hidden="true" /></button>
    </form>
    {state.error && <p className="notice error" role="alert">{state.error}</p>}
    {state.question && <section className="stack" aria-live="polite">
      <div className="section-line"><h2><Sparkles size={22} aria-hidden="true" /> Dining matches</h2><a className="text-link" href="/assistant">Start over</a></div>
      <p className="subtle">“{state.question}”</p>
      {applied.length > 0 && <div className="actions">{applied.map((item, index) => <span className="pill" key={`${index}-${item}`}>{item}</span>)}</div>}
      {!state.cardProductIds.length ? <p className="empty">Select a card product or include its bank and product name in your request.</p> : <DealResults items={state.results} cards={cards} empty="No published offers match those criteria. Try another card, date, neighborhood, or budget." />}
    </section>}
  </div>;
}
