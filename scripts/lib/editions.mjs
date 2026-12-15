// Loading, validating and normalizing edition files. Edition files are written by an LLM bot, so
// everything in them is untrusted input. The loader is deliberately tolerant: only a handful of
// problems make an edition invalid (see loadEdition), everything else produces a warning and the
// offending piece is dropped, defaulted or truncated. Hard limits below bound the work and the output.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDate } from './format.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const EDITIONS_DIR = path.join(ROOT, 'data', 'editions');
const TOPICS_FILE = path.join(ROOT, 'config', 'topics.json');

const FILE_RE = /^(\d{4}-\d{2}-\d{2})\.json$/;
export const MAX_FILE_BYTES = 1024 * 1024; // one data file (edition, AI day)
const MAX_EDITIONS = 2000; // newest N editions are built (~5.5 years)
const MAX_TITLE = 300;
const MAX_TEXT = 1500;
const MAX_NAME = 80;
const MAX_URL = 2048;
const MAX_BLOCKS = 50; // entries in topics[]
const MAX_ITEMS_PER_TOPIC = 30;
const MAX_BRIEF = 30;
const MAX_SOURCES = 5; // sources of the headline

/** Plain text only: collapse whitespace, drop control, format (bidi, zero-width, tag), private-use and lone-surrogate characters. */
export function clean(value, max) {
  if (typeof value !== 'string') return '';
  const s = value.replace(/\s+/g, ' ').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}]/gu, '').trim();
  const chars = [...s]; // count code points, never cut a surrogate pair
  return chars.length > max ? chars.slice(0, max - 1).join('').trimEnd() + '…' : s;
}

/** Normalized href of an absolute http(s) URL without credentials, or null. */
export function safeUrl(value) {
  if (typeof value !== 'string') return null;
  const raw = value.trim();
  // The URL parser silently removes tabs/newlines and fixes up "https:host"; reject such input instead.
  if (raw.length > MAX_URL || !/^https?:\/\//i.test(raw) || /[\s\p{Cc}\p{Cf}]/u.test(raw)) return null;
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.username || u.password) return null;
  return u.href;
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
    // hidden: kept out of every public page and file, see loadEdition
    return { id: t.id, name: t.name.trim(), desc: typeof t.desc === 'string' ? t.desc.trim() : '', hidden: t.hidden === true };
  });
}

/** Strict ISO 8601 instant with an explicit zone (a bare local time would be ambiguous), or null. */
export function toDate(value) {
  if (typeof value !== 'string') return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/.test(value.trim())) return null;
  const d = new Date(value.trim());
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Reads and parses one JSON data file (edition, AI day); returns {data} or {error}. Never echoes file content into messages (CI logs are public). */
export function readJsonFile(filePath) {
  let st;
  try {
    st = fs.lstatSync(filePath);
  } catch {
    return { error: 'soubor nelze přečíst' };
  }
  if (!st.isFile()) return { error: 'musí to být běžný soubor (ne odkaz ani složka)' };
  if (st.size > MAX_FILE_BYTES) return { error: `soubor je příliš velký (${st.size} B, limit ${MAX_FILE_BYTES} B)` };
  try {
    return { data: JSON.parse(fs.readFileSync(filePath, 'utf8').replace(/^﻿/, '')) };
  } catch (e) {
    const pos = /position (\d+)/.exec(e.message);
    return { error: `neparsovatelný JSON${pos ? ` (pozice ${pos[1]})` : ''}` };
  }
}

/**
 * Loads one edition file. In the result, headline, brief, sections and count are public and never contain
 * hidden topics; only allItems (every valid item) does.
 * @returns {{file: string, errors: string[], warnings: string[], edition: object|null}}
 */
export function loadEdition(filePath, topics) {
  const name = path.basename(filePath);
  const file = name.replace(/[^\w.-]/g, '?'); // for logs: no control characters (CI log commands) from odd file names
  const errors = [];
  const warnings = [];
  const fail = () => ({ file, errors, warnings, edition: null });
  const topicIds = new Set(topics.map((t) => t.id));
  const publicTopics = topics.filter((t) => !t.hidden);
  const hiddenIds = new Set(topics.filter((t) => t.hidden).map((t) => t.id));

  const nameMatch = FILE_RE.exec(name);
  if (!nameMatch) {
    errors.push('název souboru musí mít tvar YYYY-MM-DD.json');
    return fail();
  }

  const { data, error } = readJsonFile(filePath);
  if (error) {
    errors.push(error);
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
    errors.push('pole "date" není platné datum YYYY-MM-DD');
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
    if (!generatedAt) warnings.push('generated_at není platné ISO 8601 se zónou, ignoruji');
  }

  const readSource = (src) => {
    if (!src || typeof src !== 'object') return null;
    const url = safeUrl(src.url);
    if (!url) return null;
    // Hostname is already punycode for IDNs, so a homoglyph domain is never shown as the real one.
    const host = new URL(url).hostname.replace(/^www\./, '');
    return { name: clean(src.name, MAX_NAME) || host, url, host };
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
      if (!publishedAt) warnings.push(`${where} ("${title}"): published_at není platné ISO 8601 se zónou, ignoruji`);
    }
    const summary = clean(raw.summary, MAX_TEXT);
    if (!summary) warnings.push(`${where} ("${title}"): chybí summary`);
    return { topic, title, summary, source, publishedAt };
  };

  // --- headline ---
  let headline = null;
  if (data.headline !== undefined) {
    const h = data.headline;
    if (!h || typeof h !== 'object' || Array.isArray(h)) {
      warnings.push('headline není objekt, ignoruji');
    } else if (typeof h.topic !== 'string' || !topicIds.has(h.topic)) {
      warnings.push('headline: neznámé téma, ignoruji');
    } else if (hiddenIds.has(h.topic)) {
      warnings.push('headline: skryté téma nemůže být zprávou dne, ignoruji');
    } else {
      const title = clean(h.title, MAX_TITLE);
      const sources = (Array.isArray(h.sources) ? h.sources.slice(0, MAX_SOURCES) : []).map(readSource).filter(Boolean);
      if (!title) warnings.push('headline: chybí title, ignoruji');
      else if (sources.length === 0) warnings.push('headline: chybí platný zdroj (sources[].url, http/https), ignoruji');
      else {
        const summary = clean(h.summary, MAX_TEXT);
        if (!summary) warnings.push('headline: chybí summary');
        headline = { topic: h.topic, title, summary, sources };
      }
    }
  }

  // --- topics ---
  const byTopic = new Map(topics.map((t) => [t.id, []]));
  const seenBlocks = new Set();
  if (data.topics !== undefined && !Array.isArray(data.topics)) {
    warnings.push('topics musí být pole, ignoruji');
  } else {
    const blocks = data.topics || [];
    if (blocks.length > MAX_BLOCKS) warnings.push(`topics má ${blocks.length} bloků, zpracuji prvních ${MAX_BLOCKS}`);
    blocks.slice(0, MAX_BLOCKS).forEach((block, bi) => {
      if (!block || typeof block !== 'object') {
        warnings.push(`topics[${bi}]: není objekt, přeskakuji`);
        return;
      }
      if (typeof block.id !== 'string' || !topicIds.has(block.id)) {
        warnings.push(`topics[${bi}]: neznámé téma, přeskakuji`);
        return;
      }
      if (!Array.isArray(block.items)) {
        warnings.push(`topics[${bi}] (${block.id}): items není pole, přeskakuji`);
        return;
      }
      if (seenBlocks.has(block.id)) warnings.push(`topics[${bi}]: téma "${block.id}" je uvedeno vícekrát, položky se sloučí`);
      seenBlocks.add(block.id);
      const list = byTopic.get(block.id);
      for (let ii = 0; ii < block.items.length; ii++) {
        if (list.length >= MAX_ITEMS_PER_TOPIC) {
          warnings.push(`topics[${bi}] (${block.id}): limit ${MAX_ITEMS_PER_TOPIC} zpráv na téma, zbytek vynechávám`);
          break;
        }
        const item = readItem(block.items[ii], `topics[${bi}].items[${ii}] (${block.id})`, block.id);
        if (item) list.push(item);
      }
    });
  }

  // taken before the fallback headline below removes an item from its topic
  const allItems = topics.flatMap((t) => byTopic.get(t.id));

  // --- fallback headline: first valid public item (removed from its topic to avoid duplicates) ---
  if (!headline) {
    for (const t of publicTopics) {
      const list = byTopic.get(t.id);
      if (list.length) {
        const first = list.shift();
        headline = { topic: t.id, title: first.title, summary: first.summary, sources: [first.source] };
        warnings.push(data.headline === undefined ? 'chybí headline, jako zprávu dne použita první platná zpráva' : 'jako zpráva dne použita první platná zpráva z témat');
        break;
      }
    }
  }

  // --- brief ---
  const brief = [];
  if (data.brief !== undefined && !Array.isArray(data.brief)) {
    warnings.push('brief musí být pole, ignoruji');
  } else {
    const rows = data.brief || [];
    if (rows.length > MAX_BRIEF) warnings.push(`brief má ${rows.length} řádků, zpracuji prvních ${MAX_BRIEF}`);
    rows.slice(0, MAX_BRIEF).forEach((b, i) => {
      if (!b || typeof b !== 'object' || typeof b.topic !== 'string' || !topicIds.has(b.topic)) {
        warnings.push(`brief[${i}]: neznámé téma, přeskakuji`);
        return;
      }
      if (hiddenIds.has(b.topic)) {
        warnings.push(`brief[${i}]: skryté téma do briefu nepatří, přeskakuji`);
        return;
      }
      const text = clean(b.text, MAX_TEXT);
      if (text) brief.push({ topic: b.topic, text });
      else warnings.push(`brief[${i}]: chybí text, přeskakuji`);
    });
  }

  // An edition with news in hidden topics only counts as empty: it must not become a blank public edition.
  const sections = publicTopics.map((t) => ({ ...t, items: byTopic.get(t.id) })).filter((s) => s.items.length > 0);
  const count = (headline ? 1 : 0) + sections.reduce((n, s) => n + s.items.length, 0);
  if (count === 0) {
    errors.push('po validaci nezůstala žádná platná zpráva');
    return fail();
  }

  return { file, errors, warnings, edition: { date: data.date, generatedAt, headline, brief, sections, count, allItems } };
}

/** Sanitized edition in the shape of the input files (only validated, normalized values) for dist/latest.json. */
export function publicEdition(ed) {
  const source = (s) => ({ name: s.name, url: s.url });
  return {
    date: ed.date,
    generated_at: ed.generatedAt ? ed.generatedAt.toISOString() : undefined,
    headline: ed.headline && { topic: ed.headline.topic, title: ed.headline.title, summary: ed.headline.summary, sources: ed.headline.sources.map(source) },
    brief: ed.brief,
    topics: ed.sections.map((s) => ({
      id: s.id,
      items: s.items.map((i) => ({ title: i.title, summary: i.summary, source: source(i.source), published_at: i.publishedAt ? i.publishedAt.toISOString() : undefined })),
    })),
  };
}

/** Loads every *.json in data/editions (newest MAX_EDITIONS only). Editions come back newest first. */
export function loadAllEditions() {
  const topics = loadTopics();
  let files = fs.existsSync(EDITIONS_DIR) ? fs.readdirSync(EDITIONS_DIR).filter((f) => f.toLowerCase().endsWith('.json')).sort() : [];
  const notes = [];
  const dated = files.filter((f) => FILE_RE.test(f));
  if (dated.length > MAX_EDITIONS) {
    const skip = new Set(dated.slice(0, dated.length - MAX_EDITIONS));
    files = files.filter((f) => !skip.has(f));
    notes.push(`data/editions obsahuje ${dated.length} vydání, zpracuji jen nejnovějších ${MAX_EDITIONS}`);
  }
  const results = files.map((f) => loadEdition(path.join(EDITIONS_DIR, f), topics));
  const editions = results.filter((r) => r.edition).map((r) => r.edition).sort((a, b) => (a.date < b.date ? 1 : -1));
  return { topics, results, editions, notes };
}

/** Prints a validation report; returns true if everything is valid. */
export function report({ results, notes }, log = console.log) {
  let ok = true;
  for (const n of notes) log(`VAROVÁNÍ ${n}`);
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
  const invalid = results.filter((r) => r.errors.length).length;
  const warns = results.reduce((n, r) => n + r.warnings.length, 0) + notes.length;
  log(`Zkontrolováno ${results.length} vydání: ${results.length - invalid} platných, ${invalid} neplatných, ${warns} varování.`);
  return ok;
}
