// The unlisted /ai/ page: summaries of articles from the blogs of AI model publishers, written by a Claude routine
// (see docs/AI_ROUTINE.md), one file data/ai/YYYY-MM-DD.json per day. It is a data source of its own, separate from
// data/editions, and nothing in here may ever stop the build of the main site: build.mjs skips an invalid file with a
// warning, only `validate.mjs --ai` turns problems into an exit code. Like the editions, the files are untrusted input
// (same sanitizing helpers), and messages never echo file content because CI logs are public.
// The archive is by ISO weeks (Monday to Sunday, by the file's date, which is a Europe/Prague calendar date).

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, clean, safeUrl, toDate, readJsonFile } from './editions.mjs';
import { parseDate, isoWeek } from './format.mjs';

export const AI_DIR = path.join(ROOT, 'data', 'ai');

/** The page: slug is the output directory and URL (dist/ai/, /ai/), the texts are the heading and eyebrow. */
export const AI_PAGE = {
  slug: 'ai',
  title: 'AI',
  eyebrow: 'AI modely',
  lead: 'Shrnutí novinek z blogů vydavatelů AI modelů.',
};

const FILE_RE = /^(\d{4}-\d{2}-\d{2})\.json$/;
const MAX_DAYS = 2000; // newest N day files are built
const MAX_ITEMS = 40; // per file
const MAX_PUBLISHER = 60;
const MAX_TITLE = 200;
const MAX_SUMMARY = 1200;

/** Plain text like clean(), but an over-long value is reported (and cut) instead of silently shortened. */
function text(value, max, label, warnings) {
  const s = clean(value, Infinity);
  if ([...s].length <= max) return s;
  warnings.push(`${label} má ${[...s].length} znaků, limit je ${max}, zkracuji`);
  return clean(s, max);
}

/** Identity of an article for de-duplication: the normalized URL without the fragment. */
const urlKey = (href) => href.replace(/#.*$/, '');

function readItem(raw, i, warnings) {
  const where = `items[${i}]`;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    warnings.push(`${where}: položka není objekt, vynechávám`);
    return null;
  }
  const publisher = text(raw.publisher, MAX_PUBLISHER, `${where}.publisher`, warnings);
  const title = text(raw.title, MAX_TITLE, `${where}.title`, warnings);
  const summary = text(raw.summary, MAX_SUMMARY, `${where}.summary`, warnings);
  const url = safeUrl(raw.url);
  const missing = [!publisher && 'publisher', !title && 'title', !summary && 'summary', !url && 'url (absolutní http/https bez přihlašovacích údajů)'].filter(Boolean);
  if (missing.length) {
    warnings.push(`${where}: chybí nebo je neplatné: ${missing.join(', ')}, vynechávám`);
    return null;
  }
  let publishedAt = null;
  if (raw.published_at !== undefined) {
    publishedAt = toDate(raw.published_at);
    if (!publishedAt) warnings.push(`${where}.published_at není platné ISO 8601 se zónou, ignoruji`);
  }
  // Hostname is already punycode for IDNs, so a homoglyph domain is never shown as the real one.
  const host = new URL(url).hostname.replace(/^www\./, '');
  // Same shape as an edition item, so the page reuses renderItem: the publisher is the link text.
  return { index: i, title, summary, source: { name: publisher, url, host }, publishedAt };
}

/**
 * Loads one day file.
 * errors:   the whole file is unusable and is skipped (day is null)
 * warnings: a defect that was repaired or dropped (item left out, text shortened, optional field ignored)
 * notes:    information only (an article already published on an earlier day)
 * @returns {{file: string, errors: string[], warnings: string[], notes: string[], day: object|null}}
 */
export function loadAiDay(filePath) {
  const name = path.basename(filePath);
  const file = name.replace(/[^\w.-]/g, '?'); // for logs: no control characters (CI log commands) from odd file names
  const errors = [];
  const warnings = [];
  const notes = [];
  const fail = () => ({ file, errors, warnings, notes, day: null });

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
  if (!Array.isArray(data.items)) {
    errors.push('chybí pole "items" (pole zpráv; den bez novinek má "items": [])');
    return fail();
  }

  let generatedAt = null;
  if (data.generated_at !== undefined) {
    generatedAt = toDate(data.generated_at);
    if (!generatedAt) warnings.push('generated_at není platné ISO 8601 se zónou, ignoruji');
  }
  if (data.items.length > MAX_ITEMS) warnings.push(`items má ${data.items.length} položek, zpracuji prvních ${MAX_ITEMS}`);
  const items = data.items.slice(0, MAX_ITEMS).map((raw, i) => readItem(raw, i, warnings)).filter(Boolean);
  return { file, errors, warnings, notes, day: { date: data.date, generatedAt, items } };
}

/**
 * Loads every data/ai/*.json (newest MAX_DAYS only). A missing directory or no file is fine: the page is then empty.
 * An article URL appears once on the page, on the oldest day that has it (the repeat is dropped with a note).
 * Never throws for bad data. `days` are the valid days, newest first (a day may have no items).
 */
export function loadAllAi() {
  let files = [];
  try {
    files = fs.readdirSync(AI_DIR).filter((f) => f.toLowerCase().endsWith('.json')).sort();
  } catch {
    /* no data/ai yet */
  }
  const notesGlobal = [];
  const dated = files.filter((f) => FILE_RE.test(f));
  if (dated.length > MAX_DAYS) {
    const skip = new Set(dated.slice(0, dated.length - MAX_DAYS));
    files = files.filter((f) => !skip.has(f));
    notesGlobal.push(`data/ai obsahuje ${dated.length} souborů, zpracuji jen nejnovějších ${MAX_DAYS}`);
  }
  const results = files.map((f) => loadAiDay(path.join(AI_DIR, f)));

  // oldest first, so the first occurrence of a URL is the oldest one
  const firstDay = new Map();
  for (const r of results.filter((x) => x.day).sort((a, b) => (a.day.date < b.day.date ? -1 : 1))) {
    r.day.items = r.day.items.filter((item) => {
      const key = urlKey(item.source.url);
      const seenOn = firstDay.get(key);
      if (seenOn === undefined) {
        firstDay.set(key, r.day.date);
        return true;
      }
      r.notes.push(`items[${item.index}]: URL už je ${seenOn === r.day.date ? 'v tomto souboru výš' : `ve dni ${seenOn}`}, vynechávám opakování`);
      return false;
    });
  }
  const days = results.filter((r) => r.day).map((r) => r.day).sort((a, b) => (a.date < b.date ? 1 : -1));
  return { results, days, notes: notesGlobal };
}

/**
 * Weeks that have at least one item, newest first; in a week the days with items, newest first.
 * @returns {{id: string, year: number, week: number, monday: string, sunday: string, days: object[], count: number}[]}
 */
export function collectAiWeeks(days) {
  const weeks = [];
  for (const day of days) {
    if (day.items.length === 0) continue;
    const w = isoWeek(day.date);
    let cur = weeks[weeks.length - 1];
    if (!cur || cur.id !== w.id) weeks.push((cur = { ...w, days: [], count: 0 }));
    cur.days.push(day);
    cur.count += day.items.length;
  }
  return weeks;
}

/**
 * Prints the report; returns true if there is nothing to fix. In strict mode (validate.mjs --ai) every error and warning
 * is a CHYBA and makes the result false; otherwise they are printed as warnings that say what the build does about them,
 * and the result is only informative (the main site never depends on it).
 */
export function reportAi({ results, notes }, { strict = false, log = console.log } = {}) {
  const annotate = process.env.GITHUB_ACTIONS === 'true' && !strict; // GitHub Actions: visible yellow annotation on the run
  const out = (kind, file, msg) => {
    log(`${kind}${file ? ` ${file}: ` : ' '}${msg}`);
    if (annotate && kind !== 'POZNÁMKA') console.log(`::warning title=AI data::${file ? `${file}: ` : ''}${msg}`);
  };
  const bad = strict ? 'CHYBA   ' : 'VAROVÁNÍ';
  for (const n of notes) out(bad, 'AI', n);
  for (const r of results) {
    const where = `AI ${r.file}`;
    for (const e of r.errors) out(bad, where, strict ? e : `${e}; SOUBOR JE PŘESKOČEN, na stránce /ai/ nebude`);
    for (const w of r.warnings) out(bad, where, w);
    for (const n of r.notes) out('POZNÁMKA', where, n);
  }
  const invalid = results.filter((r) => r.errors.length).length;
  const warns = results.reduce((n, r) => n + r.warnings.length, 0) + notes.length;
  log(`AI: zkontrolováno ${results.length} souborů: ${results.length - invalid} platných, ${invalid} neplatných, ${warns} varování.`);
  return invalid === 0 && warns === 0;
}
