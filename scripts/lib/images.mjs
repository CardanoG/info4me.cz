// Resolves og:image for items without an explicit image. Results are cached in
// data/.og-cache.json (not committed; persisted in CI via actions/cache).

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, safeUrl } from './editions.mjs';

export const CACHE_FILE = path.join(ROOT, 'data', '.og-cache.json');

const TIMEOUT_MS = 5000;
const CONCURRENCY = 6;
const MAX_HTML_BYTES = 256 * 1024;
const OK_TTL = 30 * 24 * 3600 * 1000; // successful lookups stay fresh for 30 days
const FAIL_TTL = 24 * 3600 * 1000; // failures are retried after a day
const PRUNE_AGE = 90 * 24 * 3600 * 1000;
export const FETCH_LATEST_EDITIONS = 7; // older editions only use the cache
const USER_AGENT = 'Mozilla/5.0 (compatible; info4me-build/1.0; +https://info4me.cz)';

function readCache() {
  try {
    const raw = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

function writeCache(cache) {
  const now = Date.now();
  for (const [k, v] of Object.entries(cache)) if (!v || now - v.at > PRUNE_AGE) delete cache[k];
  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 1));
}

function decodeEntities(s) {
  return s.replace(/&(amp|quot|#39|#x27|lt|gt);/gi, (_, e) => ({ amp: '&', quot: '"', '#39': "'", '#x27': "'", lt: '<', gt: '>' })[e.toLowerCase()]);
}

/** Extracts og:image / twitter:image from an HTML head. Exported for testing. */
export function extractImage(html, baseUrl) {
  const wanted = ['og:image', 'og:image:secure_url', 'og:image:url', 'twitter:image', 'twitter:image:src'];
  const found = {};
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const attrs = {};
    for (const m of tag.matchAll(/([a-zA-Z:_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
    const key = (attrs.property || attrs.name || '').toLowerCase();
    if (wanted.includes(key) && attrs.content && !found[key]) found[key] = decodeEntities(attrs.content.trim());
  }
  for (const key of wanted) {
    if (!found[key]) continue;
    try {
      const url = safeUrl(new URL(found[key], baseUrl).href);
      if (url) return url;
    } catch {
      /* try next candidate */
    }
  }
  return null;
}

async function fetchOgImage(pageUrl) {
  try {
    const res = await fetch(pageUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'user-agent': USER_AGENT, accept: 'text/html,application/xhtml+xml' },
    });
    if (!res.ok || !/html/i.test(res.headers.get('content-type') || '')) return null;
    // read only the beginning of the document – meta tags live in <head>
    const reader = res.body.getReader();
    const chunks = [];
    let size = 0;
    while (size < MAX_HTML_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.length;
    }
    reader.cancel().catch(() => {});
    return extractImage(Buffer.concat(chunks).toString('utf8'), res.url || pageUrl);
  } catch {
    return null;
  }
}

// A site root usually gives only a logo, not an article picture – skip those.
function worthFetching(url) {
  const u = new URL(url);
  return u.pathname.replace(/\/+$/, '') !== '';
}

/**
 * Fills `image` of items/headlines that lack one. `editions` must be sorted newest first.
 * Mutates the editions. Returns stats for logging.
 */
export async function resolveImages(editions, { fetchEnabled }) {
  const cache = readCache();
  const now = Date.now();
  const targets = []; // {holder, url, fresh}
  editions.forEach((ed, index) => {
    const fresh = index < FETCH_LATEST_EDITIONS;
    const holders = [];
    if (ed.headline) holders.push({ holder: ed.headline, urls: ed.headline.sources.slice(0, 2).map((s) => s.url) });
    for (const s of ed.sections) for (const it of s.items) holders.push({ holder: it, urls: [it.source.url] });
    for (const h of holders) if (!h.holder.image) targets.push({ ...h, fresh });
  });

  const stats = { fetched: 0, found: 0, assigned: 0 };
  const toFetch = new Set();
  const lookup = (url, fresh) => {
    const c = cache[url];
    if (c && (!fetchEnabled || !fresh || now - c.at < (c.image ? OK_TTL : FAIL_TTL))) return { hit: true, image: c.image };
    if (fetchEnabled && fresh && worthFetching(url)) toFetch.add(url);
    return { hit: false };
  };
  for (const t of targets) for (const u of t.urls) lookup(u, t.fresh);

  if (toFetch.size) {
    const queue = [...toFetch];
    const worker = async () => {
      while (queue.length) {
        const url = queue.shift();
        const image = await fetchOgImage(url);
        stats.fetched++;
        if (image) stats.found++;
        cache[url] = { image, at: Date.now() };
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker));
    try {
      writeCache(cache);
    } catch (e) {
      console.warn(`Cache og:image se nepodařilo uložit: ${e.message}`);
    }
  }

  for (const t of targets) {
    for (const u of t.urls) {
      const c = cache[u];
      if (c && c.image) {
        t.holder.image = c.image;
        stats.assigned++;
        break;
      }
    }
  }
  return stats;
}
