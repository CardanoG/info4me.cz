#!/usr/bin/env node
// Static site generator: data/editions/*.json + config/topics.json -> dist/
// Usage: node scripts/build.mjs [--no-fetch] [--validate]
//   --no-fetch  do not download og:image (cache only, offline build)
//   --validate  only validate, do not build

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadAllEditions, report } from './lib/editions.mjs';
import { todayPrague } from './lib/format.mjs';
import { resolveImages } from './lib/images.mjs';
import { placeholderSvg } from './lib/placeholders.mjs';
import { renderEditionPage, renderArchivePage, render404 } from './lib/render.mjs';

const args = new Set(process.argv.slice(2));
const unknown = [...args].filter((a) => !['--no-fetch', '--validate'].includes(a));
if (unknown.length) {
  console.error(`Neznámý argument: ${unknown.join(' ')}\nPoužití: node scripts/build.mjs [--no-fetch] [--validate]`);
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
const { topics, results, editions } = loaded;

// Any invalid edition aborts the build before dist/ is touched, so the deployed site stays as it was.
if (!report(results)) {
  console.error('\nBuild přerušen: vydání jsou neplatná (viz výše). dist/ nebyl změněn.');
  process.exit(1);
}
if (args.has('--validate')) process.exit(0);

const stats = await resolveImages(editions, { fetchEnabled: !args.has('--no-fetch') });
console.log(`Obrázky: ${stats.assigned} z cache/stažení přiřazeno, staženo ${stats.fetched} stránek (nalezeno ${stats.found}).`);

const today = todayPrague();
const dates = editions.map((e) => e.date);
const ctx = { today, latestDate: dates[0], dates, topics };

fs.rmSync(DIST, { recursive: true, force: true });

// static assets (css, js, favicon) + generated per-topic placeholders
fs.cpSync(path.join(ROOT, 'templates', 'assets'), path.join(DIST, 'assets'), { recursive: true });
for (const t of topics) write(`assets/ph/${t.id}.svg`, placeholderSvg(t.id));

write('index.html', renderEditionPage({ edition: editions[0], base: '', ctx }));
for (const ed of editions) write(`${ed.date}/index.html`, renderEditionPage({ edition: ed, base: '../', ctx }));
write('archiv/index.html', renderArchivePage({ ctx, editions }));
write('404.html', render404({ ctx }));
write('CNAME', 'info4me.cz\n');
fs.copyFileSync(path.join(ROOT, 'data', 'editions', `${editions[0].date}.json`), path.join(DIST, 'latest.json'));

const label = editions[0].date < today ? `poslední dostupné vydání ${editions[0].date}, dnes je ${today}` : `vydání ${editions[0].date}`;
console.log(`Hotovo: ${editions.length} vydání, na titulní straně ${label}. Výstup: dist/`);
