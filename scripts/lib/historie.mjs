// The unlisted /historie/ page: one long-form Czech historical article per day about Central European
// (primarily Czech) history, 1200–1750. Written as data/historie/YYYY-MM-DD.json (see docs/HISTORIE_ROUTINE.md).
// It is a data source of its own, separate from data/editions and data/ai, and nothing in here may ever stop
// the build of the main site: build.mjs skips an invalid file with a warning, only `validate.mjs --historie`
// turns problems into an exit code. Like the other data files, these are untrusted input (same sanitizing
// helpers), and messages never echo file content because CI logs are public.

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, clean, toDate, readJsonFile } from './editions.mjs';
import { parseDate } from './format.mjs';

export const HISTORIE_DIR = path.join(ROOT, 'data', 'historie');

/** The page: slug is the output directory and URL (dist/historie/, /historie/), the texts are the heading and eyebrow. */
export const HISTORIE_PAGE = {
  slug: 'historie',
  title: 'Historie',
  eyebrow: 'České země · 1200–1750',
  lead: 'Denní článek o dějinách střední Evropy, především českých zemí.',
};

const FILE_RE = /^(\d{4}-\d{2}-\d{2})\.json$/;
const MAX_DAYS = 2000; // newest N day files are built
const MAX_TITLE = 200;
const MAX_PEREX = 600;
const MAX_PERIOD = 40;
const MAX_REGION = 80;
const MAX_SECTIONS = 20;
const MAX_HEADING = 120;
const MAX_PARAS = 30; // per section
const MAX_PARA = 2500;
const MAX_KEY_FACTS = 12;
const MAX_FACT_LABEL = 60;
const MAX_FACT_TEXT = 400;
const MAX_SOURCES = 20;
const MAX_SOURCE_NAME = 120;
const MAX_URL = 2048;
const MAX_READING_MIN = 90;

/** Plain text like clean(), but an over-long value is reported (and cut) instead of silently shortened. */
function text(value, max, label, warnings) {
  const s = clean(value, Infinity);
  if ([...s].length <= max) return s;
  warnings.push(`${label} má ${[...s].length} znaků, limit je ${max}, zkracuji`);
  return clean(s, max);
}

/** Normalized href of an absolute https URL without credentials, or null. http is rejected. */
export function safeHttpsUrl(value) {
  if (typeof value !== 'string') return null;
  const raw = value.trim();
  if (raw.length > MAX_URL || !/^https:\/\//i.test(raw) || /[\s\p{Cc}\p{Cf}]/u.test(raw)) return null;
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' || u.username || u.password) return null;
  return u.href;
}

function readSection(raw, i, warnings) {
  const where = `sections[${i}]`;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    warnings.push(`${where}: oddíl není objekt, vynechávám`);
    return null;
  }
  let heading = '';
  if (raw.heading !== undefined && raw.heading !== null && raw.heading !== '') {
    heading = text(raw.heading, MAX_HEADING, `${where}.heading`, warnings);
  }
  if (!Array.isArray(raw.paragraphs)) {
    warnings.push(`${where}: chybí pole paragraphs, vynechávám`);
    return null;
  }
  if (raw.paragraphs.length > MAX_PARAS) warnings.push(`${where}.paragraphs má ${raw.paragraphs.length} odstavců, zpracuji prvních ${MAX_PARAS}`);
  const paragraphs = [];
  raw.paragraphs.slice(0, MAX_PARAS).forEach((p, pi) => {
    const s = text(p, MAX_PARA, `${where}.paragraphs[${pi}]`, warnings);
    if (s) paragraphs.push(s);
    else warnings.push(`${where}.paragraphs[${pi}]: prázdný odstavec, vynechávám`);
  });
  if (paragraphs.length === 0) {
    warnings.push(`${where}: žádný platný odstavec, vynechávám`);
    return null;
  }
  return { heading, paragraphs };
}

function readKeyFact(raw, i, warnings) {
  const where = `key_facts[${i}]`;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    warnings.push(`${where}: položka není objekt, vynechávám`);
    return null;
  }
  const label = text(raw.label, MAX_FACT_LABEL, `${where}.label`, warnings);
  const body = text(raw.text, MAX_FACT_TEXT, `${where}.text`, warnings);
  if (!label || !body) {
    warnings.push(`${where}: chybí label nebo text, vynechávám`);
    return null;
  }
  return { label, text: body };
}

function readSource(raw, i, warnings) {
  const where = `sources[${i}]`;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    warnings.push(`${where}: položka není objekt, vynechávám`);
    return null;
  }
  const name = text(raw.name, MAX_SOURCE_NAME, `${where}.name`, warnings);
  if (!name) {
    warnings.push(`${where}: chybí name, vynechávám`);
    return null;
  }
  if (raw.url === undefined || raw.url === null || raw.url === '') return { name, url: null, host: '' };
  const url = safeHttpsUrl(raw.url);
  if (!url) {
    warnings.push(`${where}: url není platné absolutní https, ponechávám jen název`);
    return { name, url: null, host: '' };
  }
  const host = new URL(url).hostname.replace(/^www\./, '');
  return { name, url, host };
}

/**
 * Loads one day file.
 * errors:   the whole file is unusable and is skipped (article is null)
 * warnings: a defect that was repaired or dropped (section left out, text shortened, optional field ignored)
 * @returns {{file: string, errors: string[], warnings: string[], article: object|null}}
 */
export function loadHistorieDay(filePath) {
  const name = path.basename(filePath);
  const file = name.replace(/[^\w.-]/g, '?');
  const errors = [];
  const warnings = [];
  const fail = () => ({ file, errors, warnings, article: null });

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

  const title = text(data.title, MAX_TITLE, 'title', warnings);
  const perex = text(data.perex, MAX_PEREX, 'perex', warnings);
  const period = text(data.period, MAX_PERIOD, 'period', warnings);
  const region = text(data.region, MAX_REGION, 'region', warnings);
  const missing = [!title && 'title', !perex && 'perex', !period && 'period', !region && 'region'].filter(Boolean);
  if (missing.length) {
    errors.push(`chybí nebo je prázdné: ${missing.join(', ')}`);
    return fail();
  }

  if (!Array.isArray(data.sections) || data.sections.length === 0) {
    errors.push('chybí pole "sections" (neprázdné pole oddílů článku)');
    return fail();
  }
  if (data.sections.length > MAX_SECTIONS) warnings.push(`sections má ${data.sections.length} oddílů, zpracuji prvních ${MAX_SECTIONS}`);
  const sections = data.sections.slice(0, MAX_SECTIONS).map((raw, i) => readSection(raw, i, warnings)).filter(Boolean);
  if (sections.length === 0) {
    errors.push('po validaci nezůstal žádný platný oddíl');
    return fail();
  }

  if (!Array.isArray(data.sources)) {
    errors.push('chybí pole "sources" (pole zdrojů; prázdné pole je povolené)');
    return fail();
  }
  if (data.sources.length > MAX_SOURCES) warnings.push(`sources má ${data.sources.length} položek, zpracuji prvních ${MAX_SOURCES}`);
  const sources = data.sources.slice(0, MAX_SOURCES).map((raw, i) => readSource(raw, i, warnings)).filter(Boolean);
  if (sources.length === 0) warnings.push('sources je prázdné');

  let generatedAt = null;
  if (data.generated_at === undefined) {
    warnings.push('chybí generated_at (ISO 8601 se zónou)');
  } else {
    generatedAt = toDate(data.generated_at);
    if (!generatedAt) warnings.push('generated_at není platné ISO 8601 se zónou, ignoruji');
  }

  let readingTimeMin = null;
  if (data.reading_time_min !== undefined) {
    const n = data.reading_time_min;
    if (Number.isInteger(n) && n >= 1 && n <= MAX_READING_MIN) readingTimeMin = n;
    else warnings.push(`reading_time_min musí být celé číslo 1–${MAX_READING_MIN}, ignoruji`);
  }

  let keyFacts = [];
  if (data.key_facts !== undefined) {
    if (!Array.isArray(data.key_facts)) {
      warnings.push('key_facts musí být pole, ignoruji');
    } else {
      if (data.key_facts.length > MAX_KEY_FACTS) warnings.push(`key_facts má ${data.key_facts.length} položek, zpracuji prvních ${MAX_KEY_FACTS}`);
      keyFacts = data.key_facts.slice(0, MAX_KEY_FACTS).map((raw, i) => readKeyFact(raw, i, warnings)).filter(Boolean);
    }
  }

  return {
    file,
    errors,
    warnings,
    article: { date: data.date, generatedAt, title, perex, period, region, readingTimeMin, sections, keyFacts, sources },
  };
}

/**
 * Loads every data/historie/*.json (newest MAX_DAYS only). A missing directory or no file is fine: the page is then empty.
 * Never throws for bad data. `articles` are the valid days, newest first.
 */
export function loadAllHistorie() {
  let files = [];
  try {
    files = fs.readdirSync(HISTORIE_DIR).filter((f) => f.toLowerCase().endsWith('.json')).sort();
  } catch {
    /* no data/historie yet */
  }
  const notes = [];
  const dated = files.filter((f) => FILE_RE.test(f));
  if (dated.length > MAX_DAYS) {
    const skip = new Set(dated.slice(0, dated.length - MAX_DAYS));
    files = files.filter((f) => !skip.has(f));
    notes.push(`data/historie obsahuje ${dated.length} souborů, zpracuji jen nejnovějších ${MAX_DAYS}`);
  }
  const results = files.map((f) => loadHistorieDay(path.join(HISTORIE_DIR, f)));
  const articles = results.filter((r) => r.article).map((r) => r.article).sort((a, b) => (a.date < b.date ? 1 : -1));
  return { results, articles, notes };
}

/**
 * Prints the report; returns true if there is nothing to fix. In strict mode (validate.mjs --historie) every error
 * and warning is a CHYBA and makes the result false; otherwise they are printed as warnings that say what the build
 * does about them, and the result is only informative (the main site never depends on it).
 */
export function reportHistorie({ results, notes }, { strict = false, log = console.log } = {}) {
  const annotate = process.env.GITHUB_ACTIONS === 'true' && !strict;
  const out = (kind, file, msg) => {
    log(`${kind}${file ? ` ${file}: ` : ' '}${msg}`);
    if (annotate && kind !== 'POZNÁMKA') console.log(`::warning title=Historie data::${file ? `${file}: ` : ''}${msg}`);
  };
  const bad = strict ? 'CHYBA   ' : 'VAROVÁNÍ';
  for (const n of notes) out(bad, 'Historie', n);
  for (const r of results) {
    const where = `Historie ${r.file}`;
    for (const e of r.errors) out(bad, where, strict ? e : `${e}; SOUBOR JE PŘESKOČEN, na stránce /historie/ nebude`);
    for (const w of r.warnings) out(bad, where, w);
  }
  const invalid = results.filter((r) => r.errors.length).length;
  const warns = results.reduce((n, r) => n + r.warnings.length, 0) + notes.length;
  log(`Historie: zkontrolováno ${results.length} souborů: ${results.length - invalid} platných, ${invalid} neplatných, ${warns} varování.`);
  return invalid === 0 && warns === 0;
}
