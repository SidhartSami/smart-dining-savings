import { requestFilters } from './dining-request.js';

export async function modelFilters(question, restaurants, date) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  const location = (field) => [...new Set(restaurants.map((restaurant) => restaurant[field]))];
  const nullable = (type) => ({ type: [type, 'null'] });
  try {
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(7000),
      body: JSON.stringify({
        model: process.env.OPENAI_DINING_MODEL || 'gpt-4.1-mini',
        store: false,
        max_output_tokens: 300,
        instructions: `Extract dining filters from user input. Use null for missing values. Today's date is ${date} in Pakistan. Dates use YYYY-MM-DD. Use integer paisa for budget and subtotal (1 PKR = 100 paisa). Budget is the whole party's maximum final bill. Subtotal is the whole bill before charges when given. Use exact names only from these catalog lists: ${JSON.stringify({
          cities: location('city'), areas: location('area'), cuisines: location('cuisine'),
        })}.`,
        input: question,
        text: { format: {
          type: 'json_schema', name: 'dining_filters', strict: true,
          schema: {
            type: 'object', additionalProperties: false, required: Object.keys(requestFilters.shape),
            properties: {
              city: nullable('string'), area: nullable('string'), cuisine: nullable('string'), date: nullable('string'),
              partySize: nullable('integer'), budget: nullable('integer'), subtotal: nullable('integer'),
            },
          },
        } },
      }),
    });
    if (!response.ok) return null;
    const payload = await response.json();
    const output = payload.output?.flatMap((item) => item.content ?? []).find((item) => item.type === 'output_text');
    return output ? requestFilters.safeParse(JSON.parse(output.text)).data ?? null : null;
  } catch {
    return null;
  }
}
