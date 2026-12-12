#!/usr/bin/env node
// Certified 2026 precinct results for the counties whose precinct results are in data/full_vote_counts_2026.csv
// (Benton, Lane, Marion and Yamhill so far), checked and turned into what the 2026 map views show by precinct.
//
//   node scripts/build_2026_precincts.js
//
// Input:  data/full_vote_counts_2026.csv — one row per candidate / write-in / total / overvote / undervote /
//         ballots-cast count, per precinct and contest (same layout as full_vote_counts_2024.csv, plus
//         nominated_by and votes_imputed).
//         index.html — the PRECINCTS line (2024 precinct results and House/Senate district per precinct) and
//         the LEG2026 line (only to know which Senate seats are up in 2026). Run this before scripts/build_2026.js,
//         which uses the checked file for the districts it covers entirely.
// Output: data/precincts_2026.csv   one row per precinct in the covered counties: 2026 House, Senate, Governor and
//                                    US Senate two-party margins, the 2024 margins they are compared with, and swing
//         the PREC2026 line in index.html
//
// Checks (the build stops if any fails):
//   * every vote count is a whole number or "<10"; an imputed count is 0-9 and only given for a "<10" cell
//   * candidates + write-ins = total votes in every contest (with "<10" cells: the known votes plus 0-9 each must
//     be able to reach the total)
//   * total votes + overvotes + undervotes = ballots cast
//   * every precinct is on the map, and every precinct on the map in a covered county has results
//   * one contest per office per precinct, in the House / Senate district the map puts the precinct in
//
// Rules (as in scripts/build_2026.js and scripts/build_map.js):
//   * Party by ballot line: the Democrat is the candidate nominated by the Democratic Party, the Republican the one
//     nominated by the Republican Party. A race is Democrat-vs-Republican only if different candidates hold the lines.
//   * Margin = (D - R) / (D + R), in points. Swing = 2026 margin - 2024 margin; positive = toward Democrats.
//   * House: each precinct is compared with its own 2024 House race. Senate: the 2026 seats were not on the 2024
//     ballot, so each precinct is compared with its 2024 House race (as the district view compares each seat with its
//     two House districts). Governor is compared with the 2024 presidential race.
//   * A swing is computed only when both races have at least MIN_TWO_PARTY two-party votes in the precinct.
const fs = require('fs'), path = require('path');
const csv = require('./lib/csv');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'data/full_vote_counts_2026.csv');
const HTML = path.join(ROOT, 'index.html');
const MIN_TWO_PARTY = 50;
const r1 = x => Math.round(x * 10) / 10;
const lastName = n => n.replace(/\s*\(.*?\)\s*/g, ' ').trim().split(/\s+/).filter(w => !/^(Jr|Sr|II|III)\.?$/i.test(w)).pop();
const OFFICES = { 'State House': 'h', 'State Senate': 's', 'Governor': 'g', 'US Senate': 'us' };

const errors = [], warn = [];
const fail = m => errors.push(m);

// ---- read and group into contests
const contests = new Map(); // county|precinct|office|district -> contest
for (const [i, r] of csv.read(SRC).entries()) {
  const at = `line ${i + 2} (${r.county} ${r.precinct}, ${r.office}${r.district ? ' ' + r.district : ''})`;
  let v;
  if (r.votes === '<10') {
    v = r.votes_imputed === '' ? null : +r.votes_imputed;
    if (v !== null && !(Number.isInteger(v) && v >= 0 && v <= 9)) fail(`${at}: imputed count "${r.votes_imputed}" is not 0-9`);
  } else {
    v = +r.votes;
    if (r.votes === '' || !Number.isInteger(v) || v < 0) fail(`${at}: vote count "${r.votes}" is not a whole number`);
    if (r.votes_imputed !== '') fail(`${at}: imputed count given for a reported count`);
  }
  const key = [r.county, r.precinct, r.office, r.district].join('|');
  if (!contests.has(key)) contests.set(key, { county: r.county, precinct: r.precinct, office: r.office, district: r.district, cands: [], writein: 0, writeinKnown: true });
  const c = contests.get(key);
  if (r.type === 'candidate') c.cands.push({ name: r.candidate, party: r.party, lines: r.nominated_by.split(',').map(s => s.trim()).filter(Boolean), v });
  else if (r.type === 'writein') { if (v === null) c.writeinKnown = false; else c.writein += v; }
  else if (['total_votes', 'overvotes', 'undervotes', 'ballots_cast', 'registered'].includes(r.type)) {
    if (c[r.type] !== undefined) fail(`${at}: ${r.type} listed twice`);
    c[r.type] = v;
  } else fail(`${at}: unknown row type "${r.type}"`);
}

// ---- arithmetic checks
for (const c of contests.values()) {
  const at = `${c.county} ${c.precinct}, ${c.office}${c.district ? ' ' + c.district : ''}`;
  const known = c.cands.reduce((a, x) => a + (x.v ?? 0), 0) + c.writein;
  const unknown = c.cands.filter(x => x.v === null).length + (c.writeinKnown ? 0 : 1);
  if (c.total_votes == null) fail(`${at}: no total_votes`);
  else if (!unknown && known !== c.total_votes) fail(`${at}: candidates + write-ins = ${known}, total_votes = ${c.total_votes}`);
  else if (unknown && !(c.total_votes >= known && c.total_votes <= known + 9 * unknown)) fail(`${at}: total_votes ${c.total_votes} cannot be reached from ${known} plus ${unknown} counts under 10`);
  if ([c.total_votes, c.overvotes, c.undervotes, c.ballots_cast].some(x => x == null)) warn.push(`${at}: total/over/under/ballots not all reported`);
  else if (c.total_votes + c.overvotes + c.undervotes !== c.ballots_cast) fail(`${at}: total ${c.total_votes} + over ${c.overvotes} + under ${c.undervotes} != ballots cast ${c.ballots_cast}`);
}

// ---- map precincts (2024 properties) and 2026 district totals
const lines = fs.readFileSync(HTML, 'utf8').split('\n');
const lineOf = name => lines.findIndex(l => l.startsWith(`const ${name} = `));
const constOf = name => JSON.parse(lines[lineOf(name)].replace(/^const \w+ = /, '').replace(/;\s*\r?$/, ''));
const PRECINCTS = constOf('PRECINCTS'), LEG2026 = constOf('LEG2026');
const counties = [...new Set([...contests.values()].map(c => c.county))].sort();
const map = new Map(PRECINCTS.features.filter(f => counties.includes(f.properties.county)).map(f => [f.properties.county + '|' + f.properties.precinct, f.properties]));
const byPrecinct = new Map();
for (const c of contests.values()) {
  const k = c.county + '|' + c.precinct;
  if (!map.has(k)) { fail(`${c.county} ${c.precinct}: in the 2026 results but not on the map`); continue; }
  if (!byPrecinct.has(k)) byPrecinct.set(k, {});
  const o = OFFICES[c.office]; if (!o) continue; // US House is checked but not mapped
  (byPrecinct.get(k)[o] ||= []).push(c);
}
// a precinct split between districts has one contest per part: keep the part in the district the map puts the
// precinct in (as the 2024 build does; it is the larger part in every case so far) and note the other part
const splits = [];
for (const [k, p] of byPrecinct) {
  const P = map.get(k);
  for (const [o, list] of Object.entries(p)) {
    if (list.length === 1) { p[o] = list[0]; continue; }
    if (o === 'g' || o === 'us') { fail(`${k.replace('|', ' ')}: ${list.length} ${list[0].office} contests`); continue; }
    const want = o === 'h' ? P.hd : P.sd;
    const main = list.find(c => c.district === want) || list.reduce((a, b) => (b.ballots_cast > a.ballots_cast ? b : a));
    p[o] = main;
    main.others = list.filter(c => c !== main).map(c => ({ district: c.district, ballots: c.ballots_cast }));
    splits.push(`${k.replace('|', ' ')} ${list[0].office}: ${[main, ...list.filter(c => c !== main)].map(c => `${c.district} (${c.ballots_cast} ballots)`).join(' + ')}`);
  }
}
for (const [k, P] of map) {
  const p = byPrecinct.get(k);
  if (!p) { fail(`${k.replace('|', ' ')}: on the map but not in the 2026 results`); continue; }
  if (!p.h) fail(`${k.replace('|', ' ')}: no State House contest`);
  else if (P.hd && p.h.district !== P.hd) fail(`${k.replace('|', ' ')}: map HD ${P.hd}, 2026 results HD ${p.h.district}`);
  if (p.s && P.sd && p.s.district !== P.sd) fail(`${k.replace('|', ' ')}: map SD ${P.sd}, 2026 results SD ${p.s.district}`);
  if (!p.s && P.sd && LEG2026.senate[P.sd]) fail(`${k.replace('|', ' ')}: SD ${P.sd} is up in 2026 but has no Senate contest here`);
  if (!p.g || !p.us) fail(`${k.replace('|', ' ')}: missing Governor or US Senate contest`);
}
if (errors.length) { console.error(`${errors.length} problem(s) in ${path.relative(ROOT, SRC)}:\n  ` + errors.slice(0, 40).join('\n  ')); process.exit(1); }

// ---- per-precinct figures
const margin = (d, r) => (d + r) ? (d - r) / (d + r) * 100 : null;
function race(c, m24, n24) {
  if (!c) return null;
  const dC = c.cands.filter(x => x.lines.includes('Democrat')), rC = c.cands.filter(x => x.lines.includes('Republican'));
  const d = dC.length === 1 ? dC[0] : null, r = rC.length === 1 ? rC[0] : null;
  const o = { c: c.cands.map(x => [x.name, x.lines.join(', '), x.v]), wi: c.writeinKnown ? c.writein : null, ballots: c.ballots_cast };
  if (c.others) o.split = c.others.map(x => [x.district, x.ballots]);
  if (!d || !r || d === r) {
    o.note = !d && !r ? 'No Democratic or Republican nominee' : d && d === r ? `${d.name} held both the Democratic and Republican nominations`
      : !d ? 'No Democratic nominee' : 'No Republican nominee';
    return o;
  }
  o.dem = lastName(d.name); o.rep = lastName(r.name); o._dn = d.name; o._rn = r.name; // (full names go only to the CSV)
  if (d.v === null || r.v === null) { o.note = 'The county reported the Democratic or Republican count only as "under 10"'; return o; }
  o.dv = d.v; o.rv = r.v;
  if (d.v + r.v === 0) { o.note = 'No votes cast'; return o; }
  o.m = r1(margin(d.v, r.v));
  if (m24 !== null && m24 !== undefined) {
    o.m24 = r1(m24);
    if (d.v + r.v >= MIN_TWO_PARTY && n24 >= MIN_TWO_PARTY) o.sw = r1(margin(d.v, r.v) - m24);
    else o.few = `Too few votes to compare: ${d.v + r.v} two-party votes in 2026, ${n24} in 2024 (at least ${MIN_TWO_PARTY} of each needed)`;
  }
  return o;
}
const PREC = {}, out = [];
const num = x => x ?? '';
for (const [k, P] of [...map].sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }))) {
  const p = byPrecinct.get(k);
  const h24 = P.house_margin ?? null, h24n = (P.house_dem ?? 0) + (P.house_rep ?? 0);
  const p24 = P.pres_margin ?? null, p24n = (P.pres_harris ?? 0) + (P.pres_trump ?? 0);
  const rec = { h: race(p.h, h24, h24n), s: race(p.s, h24, h24n), g: race(p.g, p24, p24n), us: race(p.us, null) };
  if (rec.s) rec.sd = p.s.district;
  if (h24 === null && rec.h && rec.h.m !== undefined) rec.h.n24 = P.note ? "In 2024: " + P.note : 'No Democrat-vs-Republican House race here in 2024';
  if (h24 === null && rec.s && rec.s.m !== undefined) rec.s.n24 = 'No Democrat-vs-Republican House race here in 2024 to compare with';
  for (const o of Object.keys(rec)) if (rec[o] === null) delete rec[o];
  PREC[k] = rec;
  const row = o => o ? [o._dn || '', o._rn || '', num(o.dv), num(o.rv), num(o.m), num(o.m24), num(o.sw),
    [o.note || o.few || o.n24, o.split && `split precinct: the ${o.split.map(([d, b]) => `${b} ballots in district ${d}`).join(' and ')} are left out`].filter(Boolean).join('; ')] :['', '', '', '', '', '', '', ''];
  out.push([P.county, P.precinct, P.hd || '', rec.sd || '', Math.max(p.g ? p.g.ballots_cast : 0, p.us ? p.us.ballots_cast : 0), ...row(rec.h), ...row(rec.s), ...row(rec.g), ...row(rec.us).slice(0, 5)]);
}

// ---- write
csv.write(path.join(ROOT, 'data/precincts_2026.csv'), ['county', 'precinct', 'hd', 'sd_2026', 'ballots_cast',
  ...['house', 'senate', 'governor'].flatMap(x => [`${x}_dem`, `${x}_rep`, `${x}_dem_votes`, `${x}_rep_votes`, `${x}_dem_margin_2026`,
    { house: 'house_dem_margin_2024', senate: 'compared_with_house_dem_margin_2024', governor: 'pres_dem_margin_2024' }[x], `${x}_swing_toward_dem`, `${x}_note`]),
  'us_senate_dem', 'us_senate_rep', 'us_senate_dem_votes', 'us_senate_rep_votes', 'us_senate_dem_margin_2026'], out);
const PREC2026 = { counties, p: PREC };
const line = `const PREC2026 = ${JSON.stringify(PREC2026, (k, v) => k.startsWith('_') ? undefined : v)};`;
const i = lineOf('PREC2026');
if (i >= 0) lines[i] = line; else lines.splice(lineOf('LEG2026') + 1, 0, line);
fs.writeFileSync(HTML, lines.join('\n'));

const cnt = (o, f) => Object.values(PREC).filter(p => p[o] && p[o][f] !== undefined).length;
console.log(`${contests.size} contests checked in ${counties.join(', ')}: candidates + write-ins match totals, totals + over + under match ballots cast`);
if (splits.length) console.log(`${splits.length} split contests (the first part listed is mapped):\n  ` + splits.join('\n  '));
if (warn.length) console.log(`${warn.length} contest(s) without a full set of over/under/ballots counts`);
console.log(`${out.length} precincts: House margin in ${cnt('h', 'm')} (swing ${cnt('h', 'sw')}), Senate margin in ${cnt('s', 'm')} (swing ${cnt('s', 'sw')}), Governor margin in ${cnt('g', 'm')}`);
