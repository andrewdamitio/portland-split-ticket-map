#!/usr/bin/env node
// Check the 2026 data against the Oregon Secretary of State's certified abstract of votes
// (data/official_results_2026.csv, read from data/sources/oregon-sos-2026-general-official-results.pdf by
// scripts/extract_official_results_2026.js, which also checks the abstract's TOTALS rows).
//
//   node scripts/check_official_totals_2026.js
//
// 1. Every county figure we hold — the precinct files summed by county, and data/county_totals_2026.csv — for
//    US Senate, Governor, US House, State Senate and State House, candidate by candidate plus write-ins ("Misc."),
//    equals the abstract's. A count a county withheld ("<10", "suppressed") makes our sum a range. Differences that
//    are explained are listed in KNOWN and reported, not failed.
// 2. Every district total in data/legislative_2026_preliminary.csv equals the abstract's (the build takes them from
//    it). Where our county figures add up to something else, the difference is listed: that is what the map's
//    precinct and county shading leaves out or counts differently.
const fs = require('fs'), path = require('path');
const csv = require('./lib/csv');
const official = require('./lib/official_results_2026');
const { OFFICES, label } = official;

const ROOT = path.resolve(__dirname, '..');
const contests = official.load(path.join(ROOT, 'data/official_results_2026.csv'));
const lines = [];
let bad = 0;

// 1. our county figures
const P26 = fs.readdirSync(path.join(ROOT, 'data')).filter(f => /^full_vote_counts_2026.*\.csv$/.test(f)).map(f => path.join(ROOT, 'data', f));
const ours = {}; // office|district|county -> {cands: Map(name -> {lo, hi}), wi: {lo, hi}, src}
const add = (r, src) => {
  if (!Object.values(OFFICES).includes(r.office) || !['candidate', 'writein'].includes(r.type)) return;
  const k = [r.office, r.district, r.county].join('|');
  const o = ours[k] ||= { cands: new Map(), wi: { lo: 0, hi: 0 }, src };
  const v = r.type === 'writein' ? o.wi : (o.cands.has(r.candidate) ? o.cands.get(r.candidate) : o.cands.set(r.candidate, { lo: 0, hi: 0 }).get(r.candidate));
  // a Lane "<10" cell with a value that follows from its contest total counts as that value (as in the build)
  const n = r.votes === '<10' && r.votes_imputed !== '' ? +r.votes_imputed : r.votes;
  if (n === '<10') v.hi += 9; else if (n === 'suppressed') v.hi = Infinity; else { v.lo += +n; v.hi += +n; }
};
for (const f of P26) for (const r of csv.read(f)) add(r, path.basename(f));
const ctRows = csv.read(path.join(ROOT, 'data/county_totals_2026.csv'));
for (const r of ctRows) add(r, `county_totals_2026.csv (${r.status})`);
const ctKey = r => [r.office, r.district, r.county].join('|');
const ctNoWi = new Set([...new Set(ctRows.map(ctKey))].filter(k => !ctRows.some(r => ctKey(r) === k && r.type === 'writein')));

// Explained differences, by county. Each was checked against the county's own report: our sums equal its printed
// totals, so the difference is between the county's report and the Secretary of State's abstract. `ok` says which
// differences (abstract minus ours, per candidate) the explanation allows.
const KNOWN = {
  Jefferson: { ok: d => d > 0 && d <= 15, why: 'precincts Suttle Lake and Lyle Gap, which the county did not publish (data/config/withheld_precincts_2026.csv), are in the abstract' },
  Lane: { ok: d => d === 1, why: 'one ballot more in the abstract than in the county\'s precinct report, whose printed totals we match (US Senate: 187,696 votes; abstract 187,697)' },
  Marion: { ok: d => Math.abs(d) <= 2, why: 'the abstract differs by 1–2 votes from the county\'s Canvass Results Report of Dec 11, whose printed totals we match (US Senate: Smith 63,658, Merkley 71,746, Henry 3,048)' },
};
let exact = 0, ranged = 0, known = 0;
const missing = [], seen = new Set(), knownWhy = new Set();
const delta = {}; // office|district|candidate index -> abstract minus ours, summed over the counties where they differ
for (const c of contests) for (const [county, n] of Object.entries(c.rows)) {
  const k = [c.office, c.district, county].join('|'); seen.add(k);
  const o = ours[k];
  if (!o) {
    if (n.some(x => x)) { missing.push(`${label(c)} ${county}`); n.forEach((x, i) => { const dk = [c.office, c.district, i].join('|'); delta[dk] = (delta[dk] || 0) + x; }); }
    continue;
  }
  const names = [...o.cands.keys()];
  c.cands.forEach((cand, i) => {
    const mine = official.match(cand.name, names);
    compare(c, i, county, cand.name, mine ? o.cands.get(mine) : null, n[i], o.src);
  });
  if (ctNoWi.has(k)) lines.push(`.  ${label(c)} ${county} Misc.: abstract ${n[n.length - 1]}, not in our county total`);
  else compare(c, c.cands.length, county, 'Misc.', o.wi, n[n.length - 1], o.src);
  for (const x of names) if (!official.match(x, c.cands.map(cand => cand.name))) { bad++; lines.push(`XX ${label(c)} ${county}: our candidate ${x} is not in the abstract`); }
}
function compare(c, i, county, name, v, off, src) {
  const at = `${label(c)} ${county} ${name}`.padEnd(48);
  if (!v) { bad++; lines.push(`XX ${at} abstract ${off}, not in our data (${src})`); return; }
  if (v.lo === off && v.hi === off) { exact++; return; }
  const dk = [c.office, c.district, i].join('|');
  delta[dk] = (delta[dk] || 0) + off - v.lo;
  if (v.lo <= off && off <= v.hi) { ranged++; lines.push(`~  ${at} abstract ${off}, ours ${v.lo}..${v.hi === Infinity ? '' : v.hi} (counts withheld by the county)`); return; }
  const kn = KNOWN[county];
  if (kn && kn.ok(off - v.lo)) { known++; knownWhy.add(county); lines.push(`!  ${at} abstract ${off}, ours ${v.lo} (${county}: see below)`); return; }
  bad++; lines.push(`XX ${at} abstract ${off}, ours ${v.lo === v.hi ? v.lo : v.lo + '..' + v.hi} (${src})`);
}
for (const k of Object.keys(ours)) if (!seen.has(k)) { bad++; lines.push(`XX ${k.replace(/\|/g, ' ')}: in our data but not in the abstract`); }

// 2. the district totals the build wrote
let dOk = 0;
const shading = [];
for (const r of csv.read(path.join(ROOT, 'data/legislative_2026_preliminary.csv'))) {
  const c = contests.find(x => x.office === 'State ' + r.chamber && x.district === r.district);
  if (!c) { bad++; lines.push(`XX ${r.chamber} ${r.district}: not in the abstract`); continue; }
  const i = r.candidate === 'Write-in' ? c.cands.length : c.cands.findIndex(x => official.match(r.candidate, [x.name]));
  if (i < 0) { bad++; lines.push(`XX ${r.chamber} ${r.district}: ${r.candidate} not in the abstract`); continue; }
  if (+r.votes !== c.totals[i]) { bad++; lines.push(`XX ${`district ${label(c)} ${r.candidate}`.padEnd(48)} abstract ${c.totals[i]}, ours ${r.votes} (${r.source})`); continue; }
  dOk++;
  const d = delta[[c.office, c.district, i].join('|')];
  if (d) shading.push(`${label(c)} ${r.candidate} ${d > 0 ? '+' : ''}${d}`);
}

const n = o => contests.filter(c => c.office === o).length;
console.log(`abstract: ${contests.length} contests (US Senate ${n('US Senate')}, Governor ${n('Governor')}, US House ${n('US House')}, State Senate ${n('State Senate')}, State House ${n('State House')})`);
console.log(`county figures: ${exact} exact, ${ranged} within counts the county withheld, ${known} explained differences`);
console.log(`district totals: ${dOk} of ${dOk + lines.filter(l => l.startsWith('XX district')).length} equal the abstract`);
if (missing.length) console.log(`county contests in the abstract that we do not hold (${missing.length}): ${missing.join(', ')}`);
if (lines.length) console.log(lines.join('\n'));
for (const c of [...knownWhy].sort()) console.log(`${c}: ${KNOWN[c].why}`);
if (shading.length) console.log(`official district totals minus our county figures summed (what the map's shading leaves out or counts differently):\n  ${shading.join(', ')}`);
console.log(bad ? `${bad} unexplained differences` : 'no unexplained differences');
process.exitCode = bad ? 1 : 0;
