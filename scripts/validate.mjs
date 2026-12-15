#!/usr/bin/env node
// Validates data files. Exit code 1 on any problem in what is being checked.
//   node scripts/validate.mjs        data/editions + config/topics.json (the CI check). data/ai is checked too and its
//                                    problems are printed, but they never change the exit code: the main site must build
//                                    whatever is in data/ai (build.mjs skips an invalid AI file).
//   node scripts/validate.mjs --ai   only data/ai, every error and warning is fatal (the Claude routine runs this before commit)
import { loadAllEditions, report } from './lib/editions.mjs';
import { loadAllAi, reportAi } from './lib/ai.mjs';

const args = process.argv.slice(2);
if (args.some((a) => a !== '--ai')) {
  console.error(`Neznámý argument: ${args.filter((a) => a !== '--ai').join(' ')}\nPoužití: node scripts/validate.mjs [--ai]`);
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
process.exit(ok ? 0 : 1);
