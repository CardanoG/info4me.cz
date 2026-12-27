#!/usr/bin/env node
// Static site generator: data/editions/*.json + config/topics.json -> dist/
// Usage: node scripts/build.mjs [--validate]
//   --validate  only validate, do not build

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadAllEditions, publicEdition, report } from './lib/editions.mjs';
import { HIDDEN_PAGES, checkHiddenPages, collectHiddenDays } from './lib/hidden-pages.mjs';
import { todayPrague } from './lib/format.mjs';
import { loadAllAi, collectAiWeeks, reportAi } from './lib/ai.mjs';
import { loadAllHistorie, reportHistorie } from './lib/historie.mjs';
import { renderEditionPage, renderArchivePage, renderHiddenPage, renderAiWeekPage, renderAiArchivePage, renderHistoriePage, renderHistorieArchivePage, render404 } from './lib/render.mjs';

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
// standalone pages copied as they are (static/cryptodeck -> /cryptodeck/)
fs.cpSync(path.join(ROOT, 'static'), DIST, { recursive: true });

write('index.html', renderEditionPage({ edition: editions[0], base: '', ctx }));
for (const ed of editions) write(`${ed.date}/index.html`, renderEditionPage({ edition: ed, base: '../', ctx }));
write('archiv/index.html', renderArchivePage({ ctx, editions }));
// Unlisted pages: each has its own daily archive (newest day, one page per day, list of days). A page with no day
// yet is an empty page with the archive section (just the "Celý archiv" link) and an empty archive page.
for (const page of HIDDEN_PAGES) {
  const days = collectHiddenDays(page, editions, topics);
  write(`${page.slug}/index.html`, renderHiddenPage({ ctx, page, days, day: days[0] ?? null, root: true }));
  for (const day of days) write(`${page.slug}/${day.date}/index.html`, renderHiddenPage({ ctx, page, days, day, root: false }));
  write(`${page.slug}/archiv/index.html`, renderArchivePage({ ctx, editions: days, base: '../../', home: '../', page }));
}
// Unlisted /ai/ (own data source data/ai, see lib/ai.mjs): newest week, one page per week, list of weeks. Whatever is wrong
// with its data or rendering must never stop the main site, so nothing here can fail the build: invalid files are skipped
// with a warning, pages are rendered completely before the first one is written, any exception only drops /ai/.
let aiLabel = 'stránka /ai/ nevznikla';
try {
  const ai = loadAllAi();
  reportAi(ai, { strict: false, log: console.warn });
  const weeks = collectAiWeeks(ai.days);
  const pages = new Map([['ai/index.html', renderAiWeekPage({ ctx, weeks, week: weeks[0] ?? null, root: true })]]);
  for (const week of weeks) pages.set(`ai/${week.id}/index.html`, renderAiWeekPage({ ctx, weeks, week, root: false }));
  pages.set('ai/archiv/index.html', renderAiArchivePage({ ctx, weeks }));
  for (const [rel, html] of pages) write(rel, html);
  aiLabel = `AI: týdnů ${weeks.length}, zpráv ${weeks.reduce((n, w) => n + w.count, 0)}`;
} catch (e) {
  console.warn(`VAROVÁNÍ AI: stránky /ai/ se nepodařilo sestavit (${e.message}), hlavní web je hotový bez nich.`);
}
// Unlisted /historie/ (own data source data/historie, see lib/historie.mjs): newest article, one page per day, archive.
// Same isolation as /ai/: invalid files are skipped with a warning, pages are rendered before any is written, any
// exception only drops /historie/. An empty directory is a valid empty section.
let historieLabel = 'stránka /historie/ nevznikla';
try {
  const historie = loadAllHistorie();
  reportHistorie(historie, { strict: false, log: console.warn });
  const articles = historie.articles;
  const pages = new Map([['historie/index.html', renderHistoriePage({ ctx, articles, article: articles[0] ?? null, root: true })]]);
  for (const article of articles) pages.set(`historie/${article.date}/index.html`, renderHistoriePage({ ctx, articles, article, root: false }));
  pages.set('historie/archiv/index.html', renderHistorieArchivePage({ ctx, articles }));
  for (const [rel, html] of pages) write(rel, html);
  historieLabel = `Historie: článků ${articles.length}`;
} catch (e) {
  console.warn(`VAROVÁNÍ Historie: stránky /historie/ se nepodařilo sestavit (${e.message}), hlavní web je hotový bez nich.`);
}
write('404.html', render404({ ctx }));
write('CNAME', 'info4me.cz\n');
// latest.json is regenerated from the validated data, never copied from the untrusted input file
write('latest.json', JSON.stringify(publicEdition(editions[0]), null, 2) + '\n');

const label = editions[0].date < today ? `poslední dostupné vydání ${editions[0].date}, dnes je ${today}` : `vydání ${editions[0].date}`;
console.log(`Hotovo: ${editions.length} vydání, na titulní straně ${label}; ${aiLabel}; ${historieLabel}. Výstup: dist/`);
