const DEFAULT_BASE_URL = 'https://token-plan-sgp.xiaomimimo.com/anthropic';
const DEFAULT_MODEL = 'mimo-v2.6-flash';

function cleanValue(value) {
  if (typeof value !== 'string') return '';
  return value.trim();
}

export function resolveAnthropicConfig(override = {}) {
  const apiKey = cleanValue(override?.apiKey) || cleanValue(process.env.ANTHROPIC_API_KEY);
  const baseUrl = (cleanValue(override?.baseUrl) || cleanValue(process.env.ANTHROPIC_BASE_URL) || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const model = cleanValue(override?.model) || cleanValue(process.env.ANTHROPIC_MODEL) || DEFAULT_MODEL;
  return { apiKey, baseUrl, model };
}

export function extractAnthropicText(payload) {
  if (!payload || !Array.isArray(payload.content)) return '';
  return payload.content
    .filter((block) => block && block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('\n')
    .trim();
}

export function extractAnthropicThinking(payload) {
  if (!payload || !Array.isArray(payload.content)) return '';
  return payload.content
    .filter((block) => block && block.type === 'thinking' && typeof block.thinking === 'string')
    .map((block) => block.thinking)
    .join('\n')
    .trim();
}

function buildError(message, status, details) {
  const error = new Error(message);
  error.status = status;
  if (details !== undefined) error.details = details;
  return error;
}

async function parseErrorResponse(response) {
  const raw = await response.text().catch(() => '');
  let message = `Anthropic API request failed with status ${response.status}.`;
  let details;
  if (raw) {
    try {
      const json = JSON.parse(raw);
      details = json;
      message = json?.error?.message || json?.message || message;
    } catch {
      message = raw.slice(0, 300);
    }
  }
  return buildError(message, response.status, details);
}

function buildRequestBody({ system, messages, maxTokens, temperature, model, stream }) {
  const body = {
    model,
    max_tokens: maxTokens,
    temperature,
    messages,
  };
  if (typeof system === 'string' && system.trim()) {
    body.system = system;
  }
  if (stream) {
    body.stream = true;
  }
  return body;
}

export async function sendAnthropicMessage({
  system,
  messages,
  maxTokens = 1536,
  temperature = 0.2,
  config,
  timeoutMs = 35000,
}) {
  const resolved = resolveAnthropicConfig(config);
  if (!resolved.apiKey) {
    throw buildError('Missing Anthropic API key. Provide x-byok-api-key or configure ANTHROPIC_API_KEY.', 400);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Anthropic request timed out.')), timeoutMs);

  try {
    const response = await fetch(`${resolved.baseUrl}/v1/messages`, {
      method: 'POST',
      headers: {
        'x-api-key': resolved.apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify(
        buildRequestBody({
          system,
          messages,
          maxTokens,
          temperature,
          model: resolved.model,
          stream: false,
        }),
      ),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw await parseErrorResponse(response);
    }

    const raw = await response.json();
    return {
      text: extractAnthropicText(raw),
      thinking: extractAnthropicThinking(raw),
      raw,
      model: raw?.model || resolved.model,
      usage: raw?.usage ?? null,
    };
  } catch (error) {
    if (error?.name === 'AbortError' || controller.signal.aborted) {
      throw buildError('Anthropic request timed out.', 504);
    }
    if (error?.status) throw error;
    throw buildError(error?.message || 'Anthropic request failed.', 502);
  } finally {
    clearTimeout(timer);
  }
}

export async function* streamAnthropicMessage({
  system,
  messages,
  maxTokens = 1024,
  temperature = 0.3,
  config,
  signal,
}) {
  const resolved = resolveAnthropicConfig(config);
  if (!resolved.apiKey) {
    throw buildError('Missing Anthropic API key. Provide x-byok-api-key or configure ANTHROPIC_API_KEY.', 400);
  }

  const response = await fetch(`${resolved.baseUrl}/v1/messages`, {
    method: 'POST',
    headers: {
      'x-api-key': resolved.apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify(
      buildRequestBody({
        system,
        messages,
        maxTokens,
        temperature,
        model: resolved.model,
        stream: true,
      }),
    ),
    signal,
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (!response.body) {
    throw buildError('Anthropic stream response has no body.', 502);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let usage = null;
  let doneEmitted = false;

  const processLine = (rawLine) => {
    const line = rawLine.replace(/\r$/, '');
    if (!line.startsWith('data:')) return null;
    const dataText = line.slice(5).trim();
    if (!dataText || dataText === '[DONE]') return null;

    let payload;
    try {
      payload = JSON.parse(dataText);
    } catch {
      return null;
    }

    if (payload.type === 'message_start' && payload.message?.usage) {
      usage = { ...usage, ...payload.message.usage };
      return null;
    }

    if (payload.type === 'message_delta' && payload.usage) {
      usage = { ...usage, ...payload.usage };
      return null;
    }

    if (payload.type === 'content_block_delta' && payload.delta) {
      if (payload.delta.type === 'thinking_delta' && typeof payload.delta.thinking === 'string') {
        return { type: 'thinking', text: payload.delta.thinking };
      }
      if (payload.delta.type === 'text_delta' && typeof payload.delta.text === 'string') {
        return { type: 'text', text: payload.delta.text };
      }
      return null;
    }

    if (payload.type === 'message_stop') {
      doneEmitted = true;
      return { type: 'done', usage };
    }

    if (payload.type === 'error') {
      return {
        type: 'error',
        message: payload.error?.message || payload.message || 'Upstream streaming error.',
      };
    }

    return null;
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let newlineIdx = buffer.indexOf('\n');
      while (newlineIdx !== -1) {
        const line = buffer.slice(0, newlineIdx);
        buffer = buffer.slice(newlineIdx + 1);
        const event = processLine(line);
        if (event) yield event;
        newlineIdx = buffer.indexOf('\n');
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      for (const line of buffer.split('\n')) {
        const event = processLine(line);
        if (event) yield event;
      }
    }

    if (!doneEmitted) {
      yield { type: 'done', usage };
    }
  } finally {
    reader.releaseLock();
  }
}
