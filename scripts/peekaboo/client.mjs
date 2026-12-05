import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

export const KARACHI_URL = 'https://peekaboo.guru/karachi';
export const KARACHI_LOC = {
  city: 'Karachi',
  country: 'Pakistan',
  lat: 24.861462,
  long: 67.009939,
  language: 'en',
};

const BASE_HEADERS = {
  medium: 'WEB',
  version: '2.1.0.2',
  'Content-Type': 'application/json',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
};

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

function extractJsonVar(html, name) {
  const marker = `window.${name}=`;
  const start = html.indexOf(marker);
  if (start === -1) throw new Error(`Missing window.${name} in ${KARACHI_URL}`);
  let i = html.indexOf('{', start + marker.length);
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let end = i; end < html.length; end++) {
    const ch = html[end];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) {
      return JSON.parse(html.slice(i, end + 1));
    }
  }
  throw new Error(`Unterminated JSON for window.${name}`);
}

export async function createPeekabooClient() {
  const res = await fetch(KARACHI_URL, { headers: { 'User-Agent': BASE_HEADERS['User-Agent'] } });
  if (!res.ok) throw new Error(`Failed to fetch ${KARACHI_URL}: ${res.status}`);
  const html = await res.text();
  const guest = extractJsonVar(html, '__guest__');
  const city = extractJsonVar(html, '__city__');
  const headers = { ...BASE_HEADERS, Authorization: `Bearer ${guest.token}` };

  async function request(method, path, payload = {}, retries = 4) {
    let url = `https://peekaboo.guru${path}`;
    const init = { method, headers };
    if (method === 'GET') {
      const qs = new URLSearchParams({ ...KARACHI_LOC, ...payload }).toString();
      if (qs) url += `?${qs}`;
    } else {
      init.body = JSON.stringify({ ...KARACHI_LOC, ...payload });
    }
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const resp = await fetch(url, init);
        if (resp.status >= 500 || resp.status === 429) {
          if (attempt < retries) {
            await sleep(300 * 2 ** attempt);
            continue;
          }
        }
        if (!resp.ok) {
          throw new Error(`${method} ${path} -> ${resp.status}: ${(await resp.text()).slice(0, 200)}`);
        }
        return await resp.json();
      } catch (err) {
        if (attempt >= retries) throw err;
        await sleep(300 * 2 ** attempt);
      }
    }
  }

  return {
    city,
    get: (path, params) => request('GET', path, params),
    post: (path, body) => request('POST', path, body),
  };
}

export async function mapPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const index = next++;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, run));
  return results;
}

export async function writeJson(filePath, data) {
  const abs = resolve(filePath);
  await mkdir(dirname(abs), { recursive: true });
  await writeFile(abs, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}
