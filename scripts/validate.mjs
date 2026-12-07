#!/usr/bin/env node
// Validates every file in data/editions and config/topics.json. Exit code 1 on any invalid edition.
import { loadAllEditions, report } from './lib/editions.mjs';

try {
  const { results } = loadAllEditions();
  process.exit(report(results) ? 0 : 1);
} catch (e) {
  console.error(`CHYBA    ${e.message}`);
  process.exit(1);
}
