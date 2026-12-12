#!/usr/bin/env node
// Read the Oregon Secretary of State's certified 2026 abstract of votes
// (data/sources/oregon-sos-2026-general-official-results.pdf, which has a text layer) into
// data/official_results_2026.csv: one row per contest x county x candidate, plus a "Write-in" row (the abstract's
// "Misc."), for US Senate, Governor, US House, State Senate and State House. Stops unless every contest's printed
// TOTALS row equals the sum of its counties. Needs pdftotext (Poppler).
//
//   node scripts/extract_official_results_2026.js
const path = require('path');
const official = require('./lib/official_results_2026');

const ROOT = path.resolve(__dirname, '..');
const contests = official.parsePdf(path.join(ROOT, 'data/sources/oregon-sos-2026-general-official-results.pdf'),
  path.join(ROOT, 'data/.cache/text/oregon-sos-2026.raw.txt'));
official.write(path.join(ROOT, 'data/official_results_2026.csv'), contests);
const n = o => contests.filter(c => c.office === o).length;
console.log(`data/official_results_2026.csv: ${contests.length} contests (US Senate ${n('US Senate')}, Governor ${n('Governor')}, US House ${n('US House')}, ` +
  `State Senate ${n('State Senate')}, State House ${n('State House')}); every TOTALS row equals the sum of its counties`);
