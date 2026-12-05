import { z } from 'zod';
import { getCachedCatalog } from '../../../../src/chat-retrieval.js';
import { database, rows } from '../../../../src/db.js';

const bodySchema = z.object({
  cardIds: z.array(z.string().trim().min(1).max(120)).max(50),
  merge: z.boolean().optional(),
});

async function safeCurrentAccount() {
  try {
    const { currentAccount } = await import('../../../../src/session.js');
    return await currentAccount();
  } catch {
    return null;
  }
}

export async function GET() {
  const account = await safeCurrentAccount();
  if (!account) {
    return Response.json({ authenticated: false, cardIds: [] });
  }
  const saved = await rows('SELECT card_id FROM saved_cards WHERE account_id = $1 ORDER BY card_id', [account.id]);
  return Response.json({
    authenticated: true,
    accountName: account.name,
    cardIds: saved.map((row) => row.card_id),
  });
}

export async function POST(request) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: 'Provide a valid cardIds array (max 50 items).' }, { status: 400 });
  }

  const { cardIds, merge = false } = parsed.data;
  const uniqueRequested = [...new Set(cardIds)];

  const catalog = getCachedCatalog();
  const catalogById = new Map(catalog.cards.map((card) => [card.id, card]));

  const unknownInCatalog = uniqueRequested.filter((id) => !catalogById.has(id));
  let dbValidIds = new Set();
  if (unknownInCatalog.length > 0) {
    try {
      const existing = await rows(
        'SELECT id FROM card_products WHERE active AND id = ANY($1::text[])',
        [unknownInCatalog],
      );
      dbValidIds = new Set(existing.map((row) => row.id));
    } catch {
      dbValidIds = new Set();
    }
  }

  const validIds = uniqueRequested.filter((id) => catalogById.has(id) || dbValidIds.has(id));
  const account = await safeCurrentAccount();

  if (!account) {
    return Response.json({
      ok: true,
      cardIds: validIds,
      savedToAccount: false,
    });
  }

  const db = await database();
  const finalIds = await db.transaction(async (tx) => {
    await tx.query('SELECT id FROM accounts WHERE id = $1 FOR UPDATE', [account.id]);

    let targetIds = validIds;
    if (merge) {
      const { rows: existingSaved } = await tx.query(
        'SELECT card_id FROM saved_cards WHERE account_id = $1',
        [account.id],
      );
      targetIds = [...new Set([...existingSaved.map((r) => r.card_id), ...validIds])].slice(0, 50);
    }

    const resolvedIds = [];
    for (const id of targetIds) {
      const catalogCard = catalogById.get(id);
      if (catalogCard) {
        await tx.query(
          'INSERT INTO card_products (id, bank, name, active) VALUES ($1, $2, $3, true) ON CONFLICT DO NOTHING',
          [catalogCard.id, catalogCard.bank, catalogCard.name],
        );
        const { rows: matchedRows } = await tx.query(
          'SELECT id FROM card_products WHERE id = $1 OR (bank = $2 AND name = $3) LIMIT 1',
          [catalogCard.id, catalogCard.bank, catalogCard.name],
        );
        if (matchedRows[0]?.id) {
          resolvedIds.push(matchedRows[0].id);
        }
      } else {
        resolvedIds.push(id);
      }
    }

    const deduplicatedResolved = [...new Set(resolvedIds)];
    await tx.query('DELETE FROM saved_cards WHERE account_id = $1', [account.id]);
    if (deduplicatedResolved.length > 0) {
      await tx.query(
        'INSERT INTO saved_cards (account_id, card_id) SELECT $1, unnest($2::text[]) ON CONFLICT DO NOTHING',
        [account.id, deduplicatedResolved],
      );
    }
    return deduplicatedResolved;
  });

  return Response.json({
    ok: true,
    cardIds: finalIds,
    savedToAccount: true,
  });
}
