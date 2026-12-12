#!/usr/bin/env node
// Check the 2026 data against the Oregon Secretary of State's certified abstract of votes
// (data/sources/oregon-sos-2026-general-official-results.pdf), which gives every contest's votes by county.
//
//   node scripts/check_official_totals_2026.js
//
// 1. The abstract itself: each contest's TOTALS row equals the sum of its county rows.
// 2. Every county figure we hold — the precinct files summed by county, and data/county_totals_2026.csv — for
//    US Senate, Governor, US House, State Senate and State House, candidate by candidate plus write-ins ("Misc."),
//    equals the abstract's. A count a county withheld ("<10", "suppressed") makes our sum a range.
// 3. Every district marked certified in data/legislative_2026_preliminary.csv equals the abstract's district total.
// Differences that are explained are listed in KNOWN and reported, not failed.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const csv = require('./lib/csv');

const ROOT = path.resolve(__dirname, '..');
const pdf = path.join(ROOT, 'data/sources/oregon-sos-2026-general-official-results.pdf');
const txt = path.join(ROOT, 'data/.cache/text/oregon-sos-2026.raw.txt');
if (!fs.existsSync(txt) || fs.statSync(txt).mtimeMs < fs.statSync(pdf).mtimeMs) {
  fs.mkdirSync(path.dirname(txt), { recursive: true });
  execFileSync(process.env.PDFTOTEXT || 'pdftotext', ['-raw', pdf, txt]);
}

// ---- parse the abstract: office headers, "Nth District", a "County" header with the candidates ("**First" /
// "Last (P)" lines, ending "Misc."), then "County n n n" rows and a TOTALS row
const OFFICES = { 'US Senator': 'US Senate', 'US Representative': 'US House', 'Governor': 'Governor', 'State Senator': 'State Senate', 'State Representative': 'State House' };
const PARTY = '(?:D|R|I|L|PG|P|NAV|NL|WF)';
const contests = []; // {office, district, cands:[{name, party, elected}], rows: {county: [n..]}, totals}
let office = null, district = '', head = null, cur = null;
for (const raw of fs.readFileSync(txt, 'utf8').split(/\r?\n/)) {
  const s = raw.trim(); let m;
  if (!s || /^(November 3, 2026, General Election Abstract of Votes|\*\* Elected|Key \||\(R\) Republican \|)/.test(s)) continue;
  if (/^(Judge of the Circuit Court|District Attorney)$/.test(s)) { office = null; continue; }
  if (OFFICES[s]) { if (OFFICES[s] !== office) { office = OFFICES[s]; district = ''; cur = null; } continue; }
  if (!office) continue;
  if ((m = s.match(/^(\d+)(?:st|nd|rd|th) District$/))) { district = m[1]; cur = null; continue; }
  if (s === 'County') { head = []; continue; }
  if (head) {
    head.push(s);
    if (!/Misc\.$/.test(s)) continue;
    const names = head.join(' ').replace(/\s*Misc\.$/, '');
    const cands = [...names.matchAll(new RegExp(`\\s*(\\*\\*)?(.+?)\\s*\\((${PARTY})\\)`, 'g'))].map(x => ({ name: x[2].trim(), party: x[3], elected: !!x[1] }));
    if (cands.map(c => (c.elected ? '**' : '') + c.name + ' (' + c.party + ')').join(' ').replace(/\s+/g, '') !== names.replace(/\s+/g, ''))
      throw new Error(`cannot read the candidates of ${office} ${district}: "${names}"`);
    cur = { office, district, cands, rows: {}, totals: null }; contests.push(cur); head = null; continue;
  }
  if (cur && (m = s.match(/^([A-Z][A-Za-z]+(?: [A-Z][a-z]+)?) ([\d,]+(?: [\d,]+)*)$/))) {
    const n = m[2].split(' ').map(x => +x.replace(/,/g, ''));
    if (n.length !== cur.cands.length + 1) throw new Error(`${office} ${district} ${m[1]}: ${n.length} numbers for ${cur.cands.length} candidates + Misc.`);
    if (m[1] === 'TOTALS') cur.totals = n; else cur.rows[m[1]] = n;
    continue;
  }
  throw new Error(`unexpected line in ${office} ${district}: "${s}"`);
}
const label = c => `${c.office}${c.district ? ' ' + c.district : ''}`;
const lines = [];
let bad = 0;

// 1. the abstract's own sums (a contest in one county has no TOTALS row)
for (const c of contests) {
  const counties = Object.keys(c.rows);
  if (!counties.length) throw new Error(`${label(c)}: no county rows`);
  if (!c.totals) { if (counties.length > 1) throw new Error(`${label(c)}: no TOTALS row`); c.totals = c.rows[counties[0]]; continue; }
  c.totals.forEach((t, i) => { const sum = counties.reduce((a, k) => a + c.rows[k][i], 0);
    if (sum !== t) { bad++; lines.push(`XX abstract ${label(c)} ${i < c.cands.length ? c.cands[i].name : 'Misc.'}: counties sum to ${sum}, TOTALS ${t}`); } });
}

// 2. our county figures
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
const norm = s => s.toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
const last = s => norm(s).split(' ').pop();
let exact = 0, ranged = 0, known = 0;
const missing = [], seen = new Set(), knownWhy = new Set();
const delta = {}; // office|district|candidate index -> abstract minus ours, summed over the counties where they differ
for (const c of contests) for (const [county, n] of Object.entries(c.rows)) {
  const k = [c.office, c.district, county].join('|'); seen.add(k);
  const o = ours[k];
  if (!o) { if (n.some(x => x)) missing.push(`${label(c)} ${county}`); continue; }
  const names = [...o.cands.keys()];
  c.cands.forEach((cand, i) => {
    const mine = names.find(x => norm(x) === norm(cand.name)) || names.find(x => last(x) === last(cand.name));
    compare(c, i, county, cand.name, mine ? o.cands.get(mine) : null, n[i], o.src);
  });
  if (ctNoWi.has(k)) lines.push(`.  ${label(c)} ${county} Misc.: abstract ${n[n.length - 1]}, not in our county total`);
  else compare(c, c.cands.length, county, 'Misc.', o.wi, n[n.length - 1], o.src);
  for (const x of names) if (!c.cands.some(cand => norm(x) === norm(cand.name) || last(x) === last(cand.name))) { bad++; lines.push(`XX ${label(c)} ${county}: our candidate ${x} is not in the abstract`); }
}
function compare(c, i, county, name, v, official, src) {
  const at = `${label(c)} ${county} ${name}`.padEnd(48);
  if (!v) { bad++; lines.push(`XX ${at} abstract ${official}, not in our data (${src})`); return; }
  if (v.lo === official && v.hi === official) { exact++; return; }
  const dk = [c.office, c.district, i].join('|');
  delta[dk] = (delta[dk] || 0) + official - v.lo;
  if (v.lo <= official && official <= v.hi) { ranged++; lines.push(`~  ${at} abstract ${official}, ours ${v.lo}..${v.hi === Infinity ? '' : v.hi} (counts withheld by the county)`); return; }
  const kn = KNOWN[county];
  if (kn && kn.ok(official - v.lo)) { known++; knownWhy.add(county); lines.push(`!  ${at} abstract ${official}, ours ${v.lo} (${county}: see below)`); return; }
  bad++; lines.push(`XX ${at} abstract ${official}, ours ${v.lo === v.hi ? v.lo : v.lo + '..' + v.hi} (${src})`);
}
for (const k of Object.keys(ours)) if (!seen.has(k)) { bad++; lines.push(`XX ${k.replace(/\|/g, ' ')}: in our data but not in the abstract`); }

// 3. the certified district totals the build wrote: equal to the abstract, or different by exactly the county
// differences listed above
let dOk = 0, dExplained = 0;
for (const r of csv.read(path.join(ROOT, 'data/legislative_2026_preliminary.csv'))) {
  if (!r.source.startsWith('certified')) continue;
  const c = contests.find(x => x.office === 'State ' + r.chamber && x.district === r.district);
  if (!c) { bad++; lines.push(`XX ${r.chamber} ${r.district}: not in the abstract`); continue; }
  const i = r.candidate === 'Write-in' ? c.cands.length : c.cands.findIndex(x => norm(x.name) === norm(r.candidate) || last(x.name) === last(r.candidate));
  if (i < 0) { bad++; lines.push(`XX ${r.chamber} ${r.district}: ${r.candidate} not in the abstract`); continue; }
  const d = c.totals[i] - +r.votes;
  if (!d) { dOk++; continue; }
  const at = `district ${label(c)} ${r.candidate}`.padEnd(48);
  if (d === (delta[[c.office, c.district, i].join('|')] || 0)) { dExplained++; lines.push(`!  ${at} abstract ${c.totals[i]}, ours ${r.votes} (the county differences above)`); continue; }
  bad++; lines.push(`XX ${at} abstract ${c.totals[i]}, ours ${r.votes} (${r.source})`);
}

const n = o => contests.filter(c => c.office === o).length;
console.log(`abstract: ${contests.length} contests (US Senate ${n('US Senate')}, Governor ${n('Governor')}, US House ${n('US House')}, State Senate ${n('State Senate')}, State House ${n('State House')}); its TOTALS rows add up`);
console.log(`county figures: ${exact} exact, ${ranged} within counts the county withheld, ${known} explained differences`);
console.log(`certified district totals: ${dOk} exact, ${dExplained} different by exactly the county differences`);
if (missing.length) console.log(`county contests in the abstract that we do not hold (${missing.length}): ${missing.join(', ')}`);
if (lines.length) console.log(lines.join('\n'));
for (const c of [...knownWhy].sort()) console.log(`${c}: ${KNOWN[c].why}`);
console.log(bad ? `${bad} unexplained differences` : 'no unexplained differences');
process.exitCode = bad ? 1 : 0;
