import { z } from 'zod';
import {
  resolveAnthropicConfig,
  sendAnthropicMessage,
  streamAnthropicMessage,
} from '../../../src/anthropic-client.js';
import { getCachedCatalog, retrieveChatContext } from '../../../src/chat-retrieval.js';
import { brandName } from '../../../src/dealicious-brand.js';
import { today, validDay } from '../../../src/display.js';
import { karachiCenter } from '../../../src/karachi-map.js';

const messageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(2000),
});

const requestSchema = z.object({
  messages: z.array(messageSchema).min(1).max(24),
  savedCardIds: z.array(z.string().trim().min(1).max(120)).max(50).optional().default([]),
  location: z
    .object({
      lat: z.number().min(-90).max(90),
      lon: z.number().min(-180).max(180),
    })
    .optional(),
  date: z.string().refine(validDay).optional(),
  stream: z.boolean().optional().default(true),
});

function buildSystemPrompt(contextText) {
  return [
    `You are the ${brandName} dining concierge for Karachi.`,
    'Ground every restaurant name, discount percentage, cap, day restriction, card eligibility, and distance strictly in the Verified Karachi Dining Matches below.',
    'Never invent restaurants, branches, cards, or discount terms that are not in the verified context.',
    'Keep answers calm, concise, warm, scannable, and natural for spoken audio.',
    'Use a short numbered list and bold restaurant names when listing offers. Avoid Markdown tables, raw URLs, exclamation marks, and hype buzzwords.',
    'Recommend the best 2 to 4 picks in short clear sentences, mentioning the discount, eligible card or bank, area, and distance.',
    'If none of the verified picks match a specific constraint, state that plainly and offer the closest verified alternatives.',
    '',
    contextText,
  ].join('\n');
}

function buildGroundedFallback(recommendations) {
  if (!recommendations.length) {
    return 'No active Karachi dining offers matched those filters for the selected date. Try widening the area or cuisine.';
  }

  const top = recommendations.slice(0, 4);
  const lines = top.map((rec, index) => {
    const discount = rec.bestDiscount ? `${rec.bestDiscount}% off` : 'a bank offer';
    const cardPhrase = rec.matchesUserCard && rec.matchedCardNames.length
      ? `with your ${rec.matchedCardNames[0]}`
      : rec.bestOfferIssuer
        ? `with ${rec.bestOfferIssuer}`
        : 'with an eligible bank card';
    const capPhrase = rec.bestOfferCap ? `, capped at Rs. ${rec.bestOfferCap.toLocaleString('en-PK')}` : '';
    const daysPhrase = rec.bestOfferDays ? `, valid ${rec.bestOfferDays}` : '';
    const areaPhrase = rec.area ? ` in ${rec.area}` : '';
    return `${index + 1}. **${rec.name}${areaPhrase}** offers ${discount} ${cardPhrase}${capPhrase}${daysPhrase}, ${rec.distance} km away.`;
  });

  return `Here are the top verified Karachi dining offers from the catalog:\n\n${lines.join('\n')}`;
}

function normalizeMessagesForAnthropic(messages) {
  const cleaned = messages.map((m) => ({ role: m.role, content: m.content }));
  const firstUserIdx = cleaned.findIndex((m) => m.role === 'user');
  if (firstUserIdx === -1) return cleaned;
  return cleaned.slice(firstUserIdx);
}

function sseChunk(event, data) {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function POST(request) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json(
      { error: 'Provide 1 to 24 messages and valid optional location, savedCardIds, or YYYY-MM-DD date.' },
      { status: 400 },
    );
  }

  const { messages, savedCardIds, location, date, stream } = parsed.data;
  const latestUserQuery = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';

  const catalog = getCachedCatalog();
  const { recommendations, contextText, appliedHints } = retrieveChatContext(catalog, {
    query: latestUserQuery,
    savedCardIds,
    center: location ?? karachiCenter,
    date: date ?? today(),
    limit: 6,
  });

  const byokConfig = {
    apiKey: request.headers.get('x-byok-api-key') || undefined,
    baseUrl: request.headers.get('x-byok-base-url') || undefined,
    model: request.headers.get('x-byok-model') || undefined,
  };
  const resolvedConfig = resolveAnthropicConfig(byokConfig);
  const systemPrompt = buildSystemPrompt(contextText);
  const anthropicMessages = normalizeMessagesForAnthropic(messages);

  if (!stream) {
    try {
      const result = await sendAnthropicMessage({
        system: systemPrompt,
        messages: anthropicMessages,
        maxTokens: 1024,
        temperature: 0.3,
        config: byokConfig,
      });

      const replyText = result.text.trim();
      if (!replyText) {
        return Response.json({
          reply: buildGroundedFallback(recommendations),
          recommendations,
          fallback: true,
          notice: 'Model returned an empty response; showing verified catalog matches.',
          model: result.model,
        });
      }

      return Response.json({
        reply: replyText,
        recommendations,
        fallback: false,
        notice: null,
        model: result.model,
      });
    } catch (error) {
      return Response.json({
        reply: buildGroundedFallback(recommendations),
        recommendations,
        fallback: true,
        notice: error?.message || 'AI model unavailable; showing verified catalog matches.',
        model: resolvedConfig.model,
      });
    }
  }

  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      const send = (event, data) => {
        controller.enqueue(encoder.encode(sseChunk(event, data)));
      };

      send('meta', {
        recommendations,
        appliedHints,
        model: resolvedConfig.model,
      });

      let solvingEmitted = false;
      let composingEmitted = false;
      let fullReply = '';

      try {
        for await (const chunk of streamAnthropicMessage({
          system: systemPrompt,
          messages: anthropicMessages,
          maxTokens: 1024,
          temperature: 0.3,
          config: byokConfig,
          signal: request.signal,
        })) {
          if (chunk.type === 'thinking') {
            if (!solvingEmitted) {
              solvingEmitted = true;
              send('state', { phase: 'solving' });
            }
          } else if (chunk.type === 'text') {
            if (!composingEmitted) {
              composingEmitted = true;
              send('state', { phase: 'composing' });
            }
            fullReply += chunk.text;
            send('delta', { text: chunk.text });
          } else if (chunk.type === 'error') {
            throw new Error(chunk.message || 'Upstream streaming error.');
          }
        }

        const trimmed = fullReply.trim();
        if (!trimmed) {
          const fallbackReply = buildGroundedFallback(recommendations);
          if (!composingEmitted) {
            send('state', { phase: 'composing' });
          }
          send('delta', { text: fallbackReply });
          send('done', {
            reply: fallbackReply,
            recommendations,
            fallback: true,
            notice: 'Model returned an empty response; showing verified catalog matches.',
          });
        } else {
          send('done', {
            reply: trimmed,
            recommendations,
            fallback: false,
          });
        }
      } catch (error) {
        const fallbackReply = fullReply.trim() || buildGroundedFallback(recommendations);
        if (!fullReply.trim()) {
          if (!composingEmitted) {
            send('state', { phase: 'composing' });
          }
          send('delta', { text: fallbackReply });
        }
        send('done', {
          reply: fallbackReply,
          recommendations,
          fallback: true,
          notice: error?.message || 'AI model unavailable; showing verified catalog matches.',
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
