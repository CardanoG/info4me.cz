#!/usr/bin/env node
// Static site generator: data/editions/*.json + config/topics.json -> dist/
// Usage: node scripts/build.mjs [--validate]
//   --validate  only validate, do not build

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadAllEditions, publicEdition, report } from './lib/editions.mjs';
import { HIDDEN_PAGES, checkHiddenPages, collectHiddenDays } from './lib/hidden-pages.mjs';
import { todayPrague } from './lib/format.mjs';
import { renderEditionPage, renderArchivePage, renderHiddenPage, render404 } from './lib/render.mjs';

const args = new Set(process.argv.slice(2));
const unknown = [...args].filter((a) => a !== '--validate');
if (unknown.length) {
  console.error(`Neznámý argument: ${unknown.join(' ')}\nPoužití: node scripts/build.mjs [--validate]`);
  process.exit(2);
}

const DIST = path.join(ROOT, 'dist');
const write = (rel, content) => {
  const file = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
};

let loaded;
try {
  loaded = loadAllEditions();
} catch (e) {
  console.error(`CHYBA    ${e.message}`);
  process.exit(1);
}
const { topics, editions } = loaded;

const pageProblems = checkHiddenPages(topics);
if (pageProblems.length) {
  for (const p of pageProblems) console.error(`CHYBA    ${p}`);
  console.error('\nBuild přerušen: skryté stránky nesedí s config/topics.json. dist/ nebyl změněn.');
  process.exit(1);
}

// Any invalid edition aborts the build before dist/ is touched, so the deployed site stays as it was.
if (!report(loaded)) {
  console.error('\nBuild přerušen: vydání jsou neplatná (viz výše). dist/ nebyl změněn.');
  process.exit(1);
}
if (args.has('--validate')) process.exit(0);

const today = todayPrague();
const dates = editions.map((e) => e.date);
const ctx = { today, latestDate: dates[0], dates, topics };

fs.rmSync(DIST, { recursive: true, force: true });

// static assets (css, js, favicon)
fs.cpSync(path.join(ROOT, 'templates', 'assets'), path.join(DIST, 'assets'), { recursive: true });

write('index.html', renderEditionPage({ edition: editions[0], base: '', ctx }));
for (const ed of editions) write(`${ed.date}/index.html`, renderEditionPage({ edition: ed, base: '../', ctx }));
write('archiv/index.html', renderArchivePage({ ctx, editions }));
// Unlisted pages: each has its own daily archive (newest day, one page per day, list of days). A page with no day
// yet is one empty page without strip and archive.
for (const page of HIDDEN_PAGES) {
  const days = collectHiddenDays(page, editions, topics);
  write(`${page.slug}/index.html`, renderHiddenPage({ ctx, page, days, day: days[0] ?? null, root: true }));
  for (const day of days) write(`${page.slug}/${day.date}/index.html`, renderHiddenPage({ ctx, page, days, day, root: false }));
  if (days.length) write(`${page.slug}/archiv/index.html`, renderArchivePage({ ctx, editions: days, base: '../../', home: '../', page }));
}
write('404.html', render404({ ctx }));
write('CNAME', 'info4me.cz\n');
// latest.json is regenerated from the validated data, never copied from the untrusted input file
write('latest.json', JSON.stringify(publicEdition(editions[0]), null, 2) + '\n');

const label = editions[0].date < today ? `poslední dostupné vydání ${editions[0].date}, dnes je ${today}` : `vydání ${editions[0].date}`;
console.log(`Hotovo: ${editions.length} vydání, na titulní straně ${label}. Výstup: dist/`);
