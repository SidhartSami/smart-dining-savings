import { z } from 'zod';
import { sendAnthropicMessage } from '../../../../src/anthropic-client.js';
import { matchDetectedCards } from '../../../../src/card-matcher.js';
import { getCachedCatalog } from '../../../../src/chat-retrieval.js';
import { database } from '../../../../src/db.js';

const MAX_BASE64_LENGTH = 7_500_000;
const MAX_BODY_LENGTH = 7_600_000;

const requestSchema = z.object({
  imageBase64: z.string().trim().min(16),
  mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  autoSave: z.boolean().optional(),
});

async function safeCurrentAccount() {
  try {
    const { currentAccount } = await import('../../../../src/session.js');
    return await currentAccount();
  } catch {
    return null;
  }
}

function stripDataUrlPrefix(base64) {
  return base64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').trim();
}

function parseJsonPayload(text) {
  const raw = String(text ?? '').trim();
  if (!raw) return { cards: [] };

  const unfenced = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const candidates = [unfenced];
  const firstBrace = unfenced.indexOf('{');
  const lastBrace = unfenced.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(unfenced.slice(firstBrace, lastBrace + 1));
  }
  const firstBracket = unfenced.indexOf('[');
  const lastBracket = unfenced.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    candidates.push(unfenced.slice(firstBracket, lastBracket + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (Array.isArray(parsed)) return { cards: parsed };
      if (parsed && Array.isArray(parsed.cards)) return { cards: parsed.cards };
    } catch {
      // Try next candidate slice.
    }
  }

  return null;
}

function buildCatalogSummary(cards) {
  const banks = [...new Set(cards.map((c) => c.bank).filter(Boolean))].sort();
  const tiers = [
    'Infinite',
    'World',
    'Signature',
    'Platinum',
    'Titanium',
    'Gold',
    'Classic',
    'Silver',
    'Premium',
    'Metal',
    'Business',
    'PayPak',
    'Visa',
    'Mastercard',
    'UnionPay',
    'Debit',
    'Credit',
  ];
  return {
    banksText: banks.join(', '),
    tiersText: tiers.join(', '),
  };
}

async function mergeMatchedCardsToAccount(accountId, matched, catalogById) {
  const db = await database();
  await db.transaction(async (tx) => {
    await tx.query('SELECT id FROM accounts WHERE id = $1 FOR UPDATE', [accountId]);
    const { rows: existingSaved } = await tx.query(
      'SELECT card_id FROM saved_cards WHERE account_id = $1',
      [accountId],
    );
    const existingIds = existingSaved.map((r) => r.card_id);
    const resolvedNewIds = [];

    for (const item of matched) {
      const catalogCard = catalogById.get(item.cardId);
      if (!catalogCard) continue;
      await tx.query(
        'INSERT INTO card_products (id, bank, name, active) VALUES ($1, $2, $3, true) ON CONFLICT DO NOTHING',
        [catalogCard.id, catalogCard.bank, catalogCard.name],
      );
      const { rows: found } = await tx.query(
        'SELECT id FROM card_products WHERE id = $1 OR (bank = $2 AND name = $3) LIMIT 1',
        [catalogCard.id, catalogCard.bank, catalogCard.name],
      );
      if (found[0]?.id) resolvedNewIds.push(found[0].id);
    }

    const merged = [...new Set([...existingIds, ...resolvedNewIds])].slice(0, 50);
    if (merged.length > 0) {
      await tx.query(
        'INSERT INTO saved_cards (account_id, card_id) SELECT $1, unnest($2::text[]) ON CONFLICT DO NOTHING',
        [accountId, merged],
      );
    }
  });
}

export async function POST(request) {
  let rawText = '';
  try {
    rawText = await request.text();
  } catch {
    return Response.json({ error: 'Unable to read request body.' }, { status: 400 });
  }

  if (rawText.length > MAX_BODY_LENGTH) {
    return Response.json({ error: 'Image payload is too large.' }, { status: 413 });
  }

  let payload;
  try {
    payload = JSON.parse(rawText);
  } catch {
    return Response.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (typeof payload?.imageBase64 === 'string' && payload.imageBase64.length > MAX_BASE64_LENGTH) {
    return Response.json({ error: 'Image payload exceeds 7,500,000 characters.' }, { status: 413 });
  }

  const parsed = requestSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json(
      { error: 'Provide imageBase64 and a valid mediaType (image/jpeg, image/png, image/webp, or image/gif).' },
      { status: 400 },
    );
  }

  const cleanBase64 = stripDataUrlPrefix(parsed.data.imageBase64);
  if (cleanBase64.length > MAX_BASE64_LENGTH) {
    return Response.json({ error: 'Image payload exceeds 7,500,000 characters.' }, { status: 413 });
  }

  const catalog = getCachedCatalog();
  const { banksText, tiersText } = buildCatalogSummary(catalog.cards);

  const byokConfig = {
    apiKey: request.headers.get('x-byok-api-key') || undefined,
    baseUrl: request.headers.get('x-byok-base-url') || undefined,
    model: request.headers.get('x-byok-model') || undefined,
  };

  const systemPrompt = [
    'You identify Pakistani bank debit and credit cards from photos for dining discount matching.',
    'Return strict JSON only with no markdown fences and no extra commentary.',
    'Schema: {"cards":[{"rawLabel":"string","bank":"string","productName":"string","network":"string","tier":"string","cardType":"Debit|Credit|Prepaid|Unknown","confidence":0.0}]}',
    'CRITICAL PRIVACY RULE: Ignore and NEVER read, transcribe, or output card numbers, PAN digits, CVV codes, expiry dates, or cardholder names.',
    `Known Pakistani banks: ${banksText}.`,
    `Common networks and tiers: ${tiersText}.`,
    'If no bank card is visible, return {"cards":[]}.',
  ].join('\n');

  let aiResult;
  try {
    aiResult = await sendAnthropicMessage({
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: parsed.data.mediaType,
                data: cleanBase64,
              },
            },
            {
              type: 'text',
              text: 'Detect every visible bank debit or credit card in this photo and return only the JSON object.',
            },
          ],
        },
      ],
      maxTokens: 1536,
      temperature: 0.1,
      config: byokConfig,
    });
  } catch (error) {
    const status = error?.status === 400 ? 400 : 502;
    return Response.json({ error: error?.message || 'Vision card detection failed.' }, { status });
  }

  const extracted = parseJsonPayload(aiResult.text);
  if (!extracted) {
    return Response.json(
      { error: 'Unable to parse structured card detections from model response.' },
      { status: 502 },
    );
  }

  const { matched, unmatched } = matchDetectedCards(extracted.cards, catalog.cards);
  const autoSave = parsed.data.autoSave !== false;
  const account = await safeCurrentAccount();
  let savedToAccount = false;

  if (autoSave && account && matched.length > 0) {
    const catalogById = new Map(catalog.cards.map((c) => [c.id, c]));
    await mergeMatchedCardsToAccount(account.id, matched, catalogById);
    savedToAccount = true;
  }

  return Response.json({
    detectedCount: extracted.cards.length,
    matched,
    unmatched,
    savedToAccount,
    model: aiResult.model,
  });
}
