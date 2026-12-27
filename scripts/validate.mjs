#!/usr/bin/env node
// Validates data files. Exit code 1 on any problem in what is being checked.
//   node scripts/validate.mjs              data/editions + config/topics.json (the CI check). data/ai and data/historie
//                                          are checked too and their problems are printed, but they never change the
//                                          exit code: the main site must build whatever is in those directories.
//   node scripts/validate.mjs --ai         only data/ai, every error and warning is fatal
//   node scripts/validate.mjs --historie   only data/historie, every error and warning is fatal
import { loadAllEditions, report } from './lib/editions.mjs';
import { loadAllAi, reportAi } from './lib/ai.mjs';
import { loadAllHistorie, reportHistorie } from './lib/historie.mjs';

const args = process.argv.slice(2);
const allowed = new Set(['--ai', '--historie']);
if (args.some((a) => !allowed.has(a)) || args.length > 1) {
  console.error(`Neznámý argument: ${args.filter((a) => !allowed.has(a) || args.length > 1).join(' ')}\nPoužití: node scripts/validate.mjs [--ai | --historie]`);
  process.exit(2);
}

if (args.includes('--ai')) {
  try {
    process.exit(reportAi(loadAllAi(), { strict: true }) ? 0 : 1);
  } catch (e) {
    console.error(`CHYBA    AI: ${e.message}`);
    process.exit(1);
  }
}

if (args.includes('--historie')) {
  try {
    process.exit(reportHistorie(loadAllHistorie(), { strict: true }) ? 0 : 1);
  } catch (e) {
    console.error(`CHYBA    Historie: ${e.message}`);
    process.exit(1);
  }
}

let ok;
try {
  ok = report(loadAllEditions());
} catch (e) {
  console.error(`CHYBA    ${e.message}`);
  process.exit(1);
}
try {
  reportAi(loadAllAi(), { strict: false });
} catch (e) {
  console.warn(`VAROVÁNÍ AI: kontrola data/ai selhala (${e.message}), nemá vliv na výsledek`);
}
try {
  reportHistorie(loadAllHistorie(), { strict: false });
} catch (e) {
  console.warn(`VAROVÁNÍ Historie: kontrola data/historie selhala (${e.message}), nemá vliv na výsledek`);
}
process.exit(ok ? 0 : 1);
