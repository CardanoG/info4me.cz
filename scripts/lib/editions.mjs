// Loading, validating and normalizing edition files. The loader is deliberately tolerant:
// only a handful of problems make an edition invalid (see loadEdition), everything else
// produces a warning and the offending piece is dropped or defaulted.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDate } from './format.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const EDITIONS_DIR = path.join(ROOT, 'data', 'editions');
export const TOPICS_FILE = path.join(ROOT, 'config', 'topics.json');

const MAX_TITLE = 300;
const MAX_TEXT = 1500;
const FILE_RE = /^(\d{4}-\d{2}-\d{2})\.json$/;

function clean(value, max) {
  if (typeof value !== 'string') return '';
  // strip control characters, collapse whitespace
  let s = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
  if (max && s.length > max) s = s.slice(0, max - 1).trimEnd() + '…';
  return s;
}

/** Returns the normalized href of an http(s) URL, or null. */
export function safeUrl(value) {
  if (typeof value !== 'string') return null;
  let u;
  try {
    u = new URL(value.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  if (u.username || u.password) return null;
  return u.href;
}

function hostLabel(url) {
  return new URL(url).hostname.replace(/^www\./, '');
}

export function loadTopics() {
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(TOPICS_FILE, 'utf8'));
  } catch (e) {
    throw new Error(`config/topics.json: ${e.message}`);
  }
  if (!raw || !Array.isArray(raw.topics) || raw.topics.length === 0) {
    throw new Error('config/topics.json: očekávám {"topics": [...]} s alespoň jedním tématem');
  }
  const seen = new Set();
  return raw.topics.map((t, i) => {
    if (!t || typeof t.id !== 'string' || !/^[a-z][a-z0-9_-]*$/.test(t.id)) throw new Error(`config/topics.json: téma #${i + 1} má neplatné id`);
    if (seen.has(t.id)) throw new Error(`config/topics.json: duplicitní id "${t.id}"`);
    seen.add(t.id);
    if (typeof t.name !== 'string' || !t.name.trim()) throw new Error(`config/topics.json: téma "${t.id}" nemá name`);
    return { id: t.id, name: t.name.trim(), desc: typeof t.desc === 'string' ? t.desc.trim() : '' };
  });
}

/**
 * Loads one edition file.
 * @returns {{file: string, errors: string[], warnings: string[], edition: object|null}}
 */
export function loadEdition(filePath, topics) {
  const file = path.basename(filePath);
  const errors = [];
  const warnings = [];
  const fail = () => ({ file, errors, warnings, edition: null });
  const topicIds = new Set(topics.map((t) => t.id));

  const nameMatch = FILE_RE.exec(file);
  if (!nameMatch) {
    errors.push('název souboru musí mít tvar YYYY-MM-DD.json');
    return fail();
  }

  let data;
  try {
    data = JSON.parse(fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
  } catch (e) {
    errors.push(`neparsovatelný JSON: ${e.message}`);
    return fail();
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    errors.push('kořen musí být JSON objekt');
    return fail();
  }

  // --- fatal: date ---
  if (typeof data.date !== 'string' || !data.date) {
    errors.push('chybí pole "date"');
    return fail();
  }
  if (!parseDate(data.date)) {
    errors.push(`pole "date" není platné datum YYYY-MM-DD: ${JSON.stringify(data.date)}`);
    return fail();
  }
  if (data.date !== nameMatch[1]) {
    errors.push(`"date" (${data.date}) nesedí s názvem souboru (${nameMatch[1]})`);
    return fail();
  }

  // --- optional: generated_at ---
  let generatedAt = null;
  if (data.generated_at !== undefined) {
    generatedAt = toDate(data.generated_at);
    if (!generatedAt) warnings.push(`generated_at není platné ISO 8601, ignoruji: ${JSON.stringify(data.generated_at)}`);
  }

  const readImage = (value, where) => {
    if (value === undefined || value === null || value === '') return null;
    const url = safeUrl(value);
    if (!url) warnings.push(`${where}: image není http(s) URL, ignoruji`);
    return url;
  };

  const readSource = (src) => {
    if (!src || typeof src !== 'object') return null;
    const url = safeUrl(src.url);
    if (!url) return null;
    return { name: clean(src.name, 80) || hostLabel(url), url };
  };

  const readItem = (raw, where, topic) => {
    if (!raw || typeof raw !== 'object') {
      warnings.push(`${where}: položka není objekt, vynechávám`);
      return null;
    }
    const title = clean(raw.title, MAX_TITLE);
    if (!title) {
      warnings.push(`${where}: chybí title, vynechávám`);
      return null;
    }
    const source = readSource(raw.source);
    if (!source) {
      warnings.push(`${where} ("${title}"): chybí platný source.url (http/https), vynechávám`);
      return null;
    }
    let publishedAt = null;
    if (raw.published_at !== undefined) {
      publishedAt = toDate(raw.published_at);
      if (!publishedAt) warnings.push(`${where} ("${title}"): published_at není platné ISO 8601, ignoruji`);
    }
    const summary = clean(raw.summary, MAX_TEXT);
    if (!summary) warnings.push(`${where} ("${title}"): chybí summary`);
    return { topic, title, summary, source, publishedAt, image: readImage(raw.image, `${where} ("${title}")`) };
  };

  // --- headline ---
  let headline = null;
  if (data.headline !== undefined) {
    const h = data.headline;
    if (!h || typeof h !== 'object' || Array.isArray(h)) {
      warnings.push('headline není objekt, ignoruji');
    } else if (typeof h.topic !== 'string' || !topicIds.has(h.topic)) {
      warnings.push(`headline: neznámé téma ${JSON.stringify(h.topic)}, ignoruji`);
    } else {
      const title = clean(h.title, MAX_TITLE);
      const sources = (Array.isArray(h.sources) ? h.sources : []).map(readSource).filter(Boolean);
      if (!title) warnings.push('headline: chybí title, ignoruji');
      else if (sources.length === 0) warnings.push('headline: chybí platný zdroj (sources[].url, http/https), ignoruji');
      else {
        const summary = clean(h.summary, MAX_TEXT);
        if (!summary) warnings.push('headline: chybí summary');
        headline = { topic: h.topic, title, summary, sources, image: readImage(h.image, 'headline') };
      }
    }
  }

  // --- topics ---
  const byTopic = new Map(topics.map((t) => [t.id, []]));
  const seenBlocks = new Set();
  if (data.topics !== undefined && !Array.isArray(data.topics)) {
    warnings.push('topics musí být pole, ignoruji');
  } else {
    (data.topics || []).forEach((block, bi) => {
      if (!block || typeof block !== 'object') {
        warnings.push(`topics[${bi}]: není objekt, přeskakuji`);
        return;
      }
      if (typeof block.id !== 'string' || !topicIds.has(block.id)) {
        warnings.push(`topics[${bi}]: neznámé téma ${JSON.stringify(block.id)}, přeskakuji`);
        return;
      }
      if (!Array.isArray(block.items)) {
        warnings.push(`topics[${bi}] (${block.id}): items není pole, přeskakuji`);
        return;
      }
      if (seenBlocks.has(block.id)) warnings.push(`topics[${bi}]: téma "${block.id}" je uvedeno vícekrát, položky se sloučí`);
      seenBlocks.add(block.id);
      block.items.forEach((raw, ii) => {
        const item = readItem(raw, `topics[${bi}].items[${ii}] (${block.id})`, block.id);
        if (item) byTopic.get(block.id).push(item);
      });
    });
  }

  // --- fallback headline: first valid item (removed from its topic to avoid duplicates) ---
  if (!headline) {
    for (const t of topics) {
      const list = byTopic.get(t.id);
      if (list.length) {
        const first = list.shift();
        headline = { topic: t.id, title: first.title, summary: first.summary, sources: [first.source], image: first.image };
        if (data.headline === undefined) warnings.push('chybí headline, jako zprávu dne použita první platná zpráva');
        else warnings.push('jako zpráva dne použita první platná zpráva z témat');
        break;
      }
    }
  }

  // --- brief ---
  const brief = [];
  if (data.brief !== undefined && !Array.isArray(data.brief)) {
    warnings.push('brief musí být pole, ignoruji');
  } else {
    (data.brief || []).forEach((b, i) => {
      const text = b && typeof b === 'object' ? clean(b.text, MAX_TEXT) : '';
      if (!b || typeof b.topic !== 'string' || !topicIds.has(b.topic)) {
        warnings.push(`brief[${i}]: neznámé téma ${JSON.stringify(b && b.topic)}, přeskakuji`);
      } else if (!text) {
        warnings.push(`brief[${i}]: chybí text, přeskakuji`);
      } else {
        brief.push({ topic: b.topic, text });
      }
    });
  }

  const sections = topics.map((t) => ({ ...t, items: byTopic.get(t.id) })).filter((s) => s.items.length > 0);
  const count = (headline ? 1 : 0) + sections.reduce((n, s) => n + s.items.length, 0);
  if (count === 0) {
    errors.push('po validaci nezůstala žádná platná zpráva');
    return fail();
  }

  return {
    file,
    errors,
    warnings,
    edition: { date: data.date, generatedAt, headline, brief, sections, count },
  };
}

function toDate(value) {
  if (typeof value !== 'string') return null;
  // require an explicit zone; a bare local time would be ambiguous
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/.test(value.trim())) return null;
  const d = new Date(value.trim());
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Loads every *.json in data/editions. Editions come back newest first. */
export function loadAllEditions() {
  const topics = loadTopics();
  const files = fs.existsSync(EDITIONS_DIR) ? fs.readdirSync(EDITIONS_DIR).filter((f) => f.toLowerCase().endsWith('.json')).sort() : [];
  const results = files.map((f) => loadEdition(path.join(EDITIONS_DIR, f), topics));
  const editions = results.filter((r) => r.edition).map((r) => r.edition).sort((a, b) => (a.date < b.date ? 1 : -1));
  return { topics, results, editions };
}

/** Prints a validation report; returns true if everything is valid. */
export function report(results, log = console.log) {
  let ok = true;
  for (const r of results) {
    for (const e of r.errors) {
      ok = false;
      log(`CHYBA    ${r.file}: ${e}`);
    }
    for (const w of r.warnings) log(`VAROVÁNÍ ${r.file}: ${w}`);
  }
  if (results.length === 0) {
    ok = false;
    log('CHYBA    data/editions neobsahuje žádné vydání');
  }
  const errors = results.filter((r) => r.errors.length).length;
  const warns = results.reduce((n, r) => n + r.warnings.length, 0);
  log(`Zkontrolováno ${results.length} vydání: ${results.length - errors} platných, ${errors} neplatných, ${warns} varování.`);
  return ok;
}
