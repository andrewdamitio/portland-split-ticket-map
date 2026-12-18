#!/usr/bin/env node
// Certified 2026 precinct results for the counties whose precinct results are in data/full_vote_counts_2026*.csv
// (Benton, Lane, Marion and Yamhill in full_vote_counts_2026.csv; Clackamas, Multnomah and Washington in
// full_vote_counts_2026_metro.csv; Clatsop, Columbia and Tillamook in full_vote_counts_2026_coast.csv; Coos, Curry,
// Jackson and Josephine in full_vote_counts_2026_southwest.csv; Deschutes, Hood River and Linn in
// full_vote_counts_2026_central.csv; Klamath in full_vote_counts_2026_klamath.csv; Polk in full_vote_counts_2026_polk.csv;
// Jefferson in full_vote_counts_2026_jefferson.csv; Wasco in full_vote_counts_2026_wasco.csv; Sherman in full_vote_counts_2026_sherman.csv; Umatilla in full_vote_counts_2026_umatilla.csv; Union in full_vote_counts_2026_union.csv; Douglas in full_vote_counts_2026_douglas.csv; Harney in full_vote_counts_2026_harney.csv; Morrow in full_vote_counts_2026_morrow.csv; Grant in full_vote_counts_2026_grant.csv; Lake in full_vote_counts_2026_lake.csv; Wheeler in full_vote_counts_2026_wheeler.csv; Gilliam in full_vote_counts_2026_gilliam.csv; Wallowa in full_vote_counts_2026_wallowa.csv; Lincoln in full_vote_counts_2026_lincoln.csv; Crook in full_vote_counts_2026_crook.csv; Malheur in full_vote_counts_2026_malheur.csv), checked and turned into what the 2026 map views show by precinct.
//
//   node scripts/build_2026_precincts.js
//
// Input:  data/full_vote_counts_2026.csv, data/full_vote_counts_2026_metro.csv, data/full_vote_counts_2026_coast.csv,
//         data/full_vote_counts_2026_southwest.csv, data/full_vote_counts_2026_central.csv,
//         data/full_vote_counts_2026_klamath.csv, data/full_vote_counts_2026_polk.csv,
//         data/full_vote_counts_2026_jefferson.csv, data/full_vote_counts_2026_wasco.csv,
//         data/full_vote_counts_2026_sherman.csv, data/full_vote_counts_2026_umatilla.csv,
//         data/full_vote_counts_2026_union.csv, data/full_vote_counts_2026_douglas.csv,
//         data/full_vote_counts_2026_harney.csv, data/full_vote_counts_2026_morrow.csv,
//         data/full_vote_counts_2026_grant.csv, data/full_vote_counts_2026_lake.csv,
//         data/full_vote_counts_2026_wheeler.csv, data/full_vote_counts_2026_gilliam.csv,
//         data/full_vote_counts_2026_wallowa.csv, data/full_vote_counts_2026_lincoln.csv,
//         data/full_vote_counts_2026_crook.csv, data/full_vote_counts_2026_malheur.csv — one row per candidate / write-in /
//         total / overvote / undervote / ballots-cast count, per precinct and contest (same layout as
//         full_vote_counts_2024.csv, plus nominated_by and votes_imputed). A precinct the county reports in parts
//         (Clackamas "115/116") has one set of contests per part, told apart by precinct_label.
//         index.html — the PRECINCTS line (2024 precinct results and House/Senate district per precinct) and
//         the LEG2026 line (only to know which Senate seats are up in 2026). Run this before scripts/build_2026.js,
//         which uses the checked files for the districts they cover entirely.
// Output: data/precincts_2026.csv   one row per map precinct in the covered counties: 2026 State House and State
//                                    Senate two-party margins, and for the House the 2024 margin and the swing
//         (Governor and US Senate contests are checked, and their ballots give the ballots_cast column, but are not
//         otherwise used)
//         the PREC2026 line in index.html
//
// Checks (the build stops if any fails):
//   * every vote count is a whole number, "<10" (Lane) or "suppressed" (Clackamas: withheld in very small
//     contests); an imputed count is 0-9 and only given for a "<10" cell
//   * candidates + write-ins = total votes in every contest (with withheld cells: the known votes plus 0-9 for each
//     "<10" cell must be able to reach the total; a "suppressed" cell can be anything up to the total)
//   * total votes + overvotes + undervotes = ballots cast, where all four are reported
//   * every precinct on the map in a covered county has results (except precincts with no votes in 2024 either, and
//     the ones listed in data/config/withheld_precincts_2026.csv, whose county did not publish them);
//     precincts in the results but not on the 2024 map (new precincts) are listed, counted in district totals by
//     scripts/build_2026.js, and not drawn
//   * one contest per office per precinct part, in the House / Senate district the map puts the precinct in
//   * two precincts the county reported together (data/config/combined_precincts_2026.csv: Lake 5 with 18) have
//     their contests on one of them only; both are shaded with the joint figures and their popups say so
//
// Rules (as in scripts/build_2026.js and scripts/build_map.js):
//   * Party by ballot line: the Democrat is the candidate nominated by the Democratic Party, the Republican the one
//     nominated by the Republican Party. A race is Democrat-vs-Republican only if different candidates hold the lines.
//   * Margin = (D - R) / (D + R), in points. Swing = 2026 margin - 2024 margin; positive = toward Democrats.
//   * House: each precinct is compared with its own 2024 House race. Senate: no swing (the 2026 seats were not on
//     the 2024 ballot; Oregon senators serve staggered four-year terms).
//   * A swing is computed only when both races have at least MIN_TWO_PARTY two-party votes in the precinct.
//   * Split precincts: the map shows the part in the district the map puts the precinct in, and notes the other part.
//     A precinct reported in parts shows its largest part.
const fs = require('fs'), path = require('path');
const csv = require('./lib/csv');

const ROOT = path.resolve(__dirname, '..');
const SRCS = ['data/full_vote_counts_2026.csv', 'data/full_vote_counts_2026_metro.csv', 'data/full_vote_counts_2026_coast.csv', 'data/full_vote_counts_2026_southwest.csv', 'data/full_vote_counts_2026_central.csv', 'data/full_vote_counts_2026_klamath.csv', 'data/full_vote_counts_2026_polk.csv', 'data/full_vote_counts_2026_jefferson.csv', 'data/full_vote_counts_2026_wasco.csv', 'data/full_vote_counts_2026_sherman.csv', 'data/full_vote_counts_2026_umatilla.csv', 'data/full_vote_counts_2026_union.csv', 'data/full_vote_counts_2026_douglas.csv', 'data/full_vote_counts_2026_harney.csv', 'data/full_vote_counts_2026_morrow.csv', 'data/full_vote_counts_2026_grant.csv', 'data/full_vote_counts_2026_lake.csv', 'data/full_vote_counts_2026_wheeler.csv', 'data/full_vote_counts_2026_gilliam.csv', 'data/full_vote_counts_2026_wallowa.csv', 'data/full_vote_counts_2026_lincoln.csv', 'data/full_vote_counts_2026_crook.csv', 'data/full_vote_counts_2026_malheur.csv'].map(f => path.join(ROOT, f)).filter(f => fs.existsSync(f));
const HTML = path.join(ROOT, 'index.html');
const COMBINED = new Map(csv.read(path.join(ROOT, 'data/config/combined_precincts_2026.csv')).map(r => [r.county + '|' + r.precinct, r]));
const WITHHELD = new Map(csv.read(path.join(ROOT, 'data/config/withheld_precincts_2026.csv')).map(r => [r.county + '|' + r.precinct, r.reason]));
const MIN_TWO_PARTY = 50;
const r1 = x => Math.round(x * 10) / 10;
const lastName = require('./lib/short_name');
const OFFICES = { 'State House': 'h', 'State Senate': 's', 'Governor': 'g', 'US Senate': 'us' };

const errors = [], warn = [];
const fail = m => errors.push(m);

// ---- read and group into contests
const contests = new Map(); // county|precinct|label|office|district -> contest
for (const SRC of SRCS) for (const [i, r] of csv.read(SRC).entries()) {
  const at = `${path.basename(SRC)} line ${i + 2} (${r.county} ${r.precinct}${r.precinct_label !== r.precinct ? ' part ' + r.precinct_label : ''}, ${r.office}${r.district ? ' ' + r.district : ''})`;
  let v, w = null; // w: why a count is withheld ('lt10' | 'sup')
  if (r.votes === '<10') {
    v = r.votes_imputed === '' ? null : +r.votes_imputed; if (v === null) w = 'lt10';
    if (v !== null && !(Number.isInteger(v) && v >= 0 && v <= 9)) fail(`${at}: imputed count "${r.votes_imputed}" is not 0-9`);
  } else if (r.votes === 'suppressed') {
    v = null; w = 'sup';
    if (r.votes_imputed !== '') fail(`${at}: imputed count given for a suppressed count`);
  } else {
    v = +r.votes;
    if (r.votes === '' || !Number.isInteger(v) || v < 0) fail(`${at}: vote count "${r.votes}" is not a whole number`);
    if (r.votes_imputed !== '') fail(`${at}: imputed count given for a reported count`);
  }
  const label = r.precinct_label || r.precinct;
  const key = [r.county, r.precinct, label, r.office, r.district].join('|');
  if (!contests.has(key)) contests.set(key, { county: r.county, precinct: r.precinct, label, office: r.office, district: r.district, cands: [], writein: 0, writeinKnown: true, lt10: 0, sup: 0 });
  const c = contests.get(key);
  if (w && (r.type === 'candidate' || r.type === 'writein')) c[w]++;
  if (r.type === 'candidate') c.cands.push({ name: r.candidate, party: r.party, lines: r.nominated_by.split(',').map(s => s.trim()).filter(Boolean), v });
  else if (r.type === 'writein') { if (v === null) c.writeinKnown = false; else c.writein += v; }
  else if (['total_votes', 'overvotes', 'undervotes', 'ballots_cast', 'registered'].includes(r.type)) {
    if (c[r.type] !== undefined) fail(`${at}: ${r.type} listed twice`);
    c[r.type] = v;
  } else fail(`${at}: unknown row type "${r.type}"`);
}

// ---- arithmetic checks
for (const c of contests.values()) {
  const at = `${c.county} ${c.precinct}${c.label !== c.precinct ? ' part ' + c.label : ''}, ${c.office}${c.district ? ' ' + c.district : ''}`;
  const known = c.cands.reduce((a, x) => a + (x.v ?? 0), 0) + c.writein;
  const max = c.sup ? Infinity : known + 9 * c.lt10;
  if (c.total_votes == null) fail(`${at}: no total_votes`);
  else if (!c.lt10 && !c.sup && known !== c.total_votes) fail(`${at}: candidates + write-ins = ${known}, total_votes = ${c.total_votes}`);
  else if (!(c.total_votes >= known && c.total_votes <= max)) fail(`${at}: total_votes ${c.total_votes} cannot be reached from ${known} plus ${c.lt10} counts under 10`);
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
const byPrecinct = new Map(), unmapped = new Map();
for (const c of contests.values()) {
  const k = c.county + '|' + c.precinct;
  if (!map.has(k)) { if (c.office === 'Governor') unmapped.set(k, `${c.county} ${c.precinct} (${c.ballots_cast} ballots)`); continue; }
  if (!byPrecinct.has(k)) byPrecinct.set(k, {});
  const o = OFFICES[c.office]; if (!o) continue; // US House is checked but not mapped
  (byPrecinct.get(k)[o] ||= []).push(c);
}
// a precinct split between districts has one contest per part: keep the part in the district the map puts the
// precinct in (as the 2024 build does; it is the larger part in every case so far) and note the other part.
// A precinct reported in parts (precinct_label) is shown by its largest part; the other parts are noted.
const splits = [];
// a part is named only when the county reports the precinct under more than one label (Clackamas 115/116)
const desc = (c, parts) => `${parts ? 'part ' + c.label + ' ' : ''}${c.district ? (c.office === 'State House' ? 'HD ' : 'SD ') + c.district + ' ' : ''}(${c.ballots_cast ?? '?'} ballots)`;
for (const [k, p] of byPrecinct) {
  const P = map.get(k);
  const all = Object.values(p).flat(), labels = [...new Set(all.map(c => c.label))];
  const parts = labels.length > 1;
  const mainLabel = !parts ? labels[0] : labels.map(l => [l, Math.max(...all.filter(c => c.label === l).map(c => c.ballots_cast ?? 0))]).sort((a, b) => b[1] - a[1])[0][0];
  for (const [o, list] of Object.entries(p)) {
    const want = o === 'h' ? P.hd : o === 's' ? P.sd : '';
    const inMain = list.filter(c => c.label === mainLabel);
    if (list.length === 1 && inMain.length === 1) { p[o] = list[0]; continue; }
    if ((o === 'g' || o === 'us') && inMain.length > 1) { fail(`${k.replace('|', ' ')}: ${inMain.length} ${list[0].office} contests`); continue; }
    // the main part votes on this office: keep its contest (in the map's district if it has two); else (only a minor
    // part votes on it) the office is not shown for this precinct
    const main = inMain.find(c => c.district === want) || inMain.reduce((a, b) => (!a || b.ballots_cast > a.ballots_cast ? b : a), null);
    const others = list.filter(c => c !== main);
    if (main) { p[o] = main; main.others = others.filter(c => c.ballots_cast !== 0).map(c => ({ district: c.district, ballots: c.ballots_cast, part: parts ? c.label : undefined })); }
    else delete p[o];
    splits.push(`${k.replace('|', ' ')} ${list[0].office}: ${main ? desc(main, parts) + ' shown' : 'not shown'}; left out ${others.map(c => desc(c, parts)).join(' + ')}`);
  }
}
// Two precincts reported together: the joint contests are on the 'with' precinct; the other gets the same contests
// (its own may be only the ones the county reported apart, e.g. US House), and both are marked. Their votes are in the
// results files once, so district totals count them once.
const together = new Map();  // county|precinct -> the precinct it was reported with
for (const [k, c] of COMBINED) {
  const w = c.county + '|' + c.with, p = byPrecinct.get(k) || {}, q = byPrecinct.get(w);
  if (!map.has(k) || !map.has(w)) { fail(`${k.replace('|', ' ')} with ${c.with}: not both on the map`); continue; }
  if (!q) { fail(`${k.replace('|', ' ')} is reported with ${c.with}, which has no results`); continue; }
  if (map.get(k).house_margin != null || map.get(w).house_margin != null) fail(`${k.replace('|', ' ')} with ${c.with}: a 2024 House margin to compare is not supported for combined precincts`);
  for (const o of ['g', 'us', 'h', 's']) { if (p[o] && q[o]) fail(`${k.replace('|', ' ')}: has its own ${o} contest but is reported with ${c.with}`); if (q[o] && !p[o]) p[o] = q[o]; }
  byPrecinct.set(k, p); together.set(k, c.with); together.set(w, c.precinct);
}
// A precinct whose 2026 House contest is in a different district than the map's was redrawn (districts have not
// changed since 2021): its 2024 shape does not fit, so it is not drawn (its votes still count in district totals).
const redrawn = [], withheldP = [];
for (const [k, P] of map) {
  const p = byPrecinct.get(k);
  if (p && p.h && P.hd && p.h.district !== P.hd) {
    redrawn.push(`${k.replace('|', ' ')}: HD ${P.hd} on the 2024 map (${(P.pres_harris ?? 0) + (P.pres_trump ?? 0) + (P.pres_other ?? 0)} presidential votes), HD ${p.h.district} in 2026 (${p.g ? p.g.ballots_cast : '?'} ballots)`);
    byPrecinct.delete(k); continue;
  }
  if (!p && WITHHELD.has(k)) { withheldP.push(`${k.replace('|', ' ')} (HD ${P.hd}): ${WITHHELD.get(k)}`); continue; }
  if (!p) { if (P.hd) fail(`${k.replace('|', ' ')}: on the map but not in the 2026 results`); continue; } // no-vote 2024 precincts may be gone
  if (!p.h) fail(`${k.replace('|', ' ')}: no State House contest`);
  else if (P.hd && p.h.district !== P.hd) fail(`${k.replace('|', ' ')}: map HD ${P.hd}, 2026 results HD ${p.h.district}`);
  if (p.s && P.sd && p.s.district !== P.sd) fail(`${k.replace('|', ' ')}: map SD ${P.sd}, 2026 results SD ${p.s.district}`);
  if (!p.s && P.sd && LEG2026.senate[P.sd]) fail(`${k.replace('|', ' ')}: SD ${P.sd} is up in 2026 but has no Senate contest here`);
  if (!p.g || !p.us) fail(`${k.replace('|', ' ')}: missing Governor or US Senate contest`);
}
if (errors.length) { console.error(`${errors.length} problem(s) in ${SRCS.map(f => path.relative(ROOT, f)).join(', ')}:\n  ` + errors.slice(0, 40).join('\n  ')); process.exit(1); }

// ---- per-precinct figures
const margin = (d, r) => (d + r) ? (d - r) / (d + r) * 100 : null;
function race(c, m24, n24) {
  if (!c) return null;
  const dC = c.cands.filter(x => x.lines.includes('Democrat')), rC = c.cands.filter(x => x.lines.includes('Republican'));
  const d = dC.length === 1 ? dC[0] : null, r = rC.length === 1 ? rC[0] : null;
  const o = { c: c.cands.map(x => [x.name, x.lines.join(', '), x.v]), wi: c.writeinKnown ? c.writein : null, ballots: c.ballots_cast };
  if (c.sup) o.sup = 1; // withheld counts here are "suppressed" (Clackamas), not "under 10" (Lane)
  if (c.others && c.others.length) o.split = c.others.map(x => x.part ? [x.district, x.ballots, x.part] : [x.district, x.ballots]);
  if (!d || !r || d === r) {
    o.note = !d && !r ? 'No Democratic or Republican nominee' : d && d === r ? `${d.name} held both the Democratic and Republican nominations`
      : !d ? 'No Democratic nominee' : 'No Republican nominee';
    return o;
  }
  o.dem = lastName(d.name); o.rep = lastName(r.name); o._dn = d.name; o._rn = r.name; // (full names go only to the CSV)
  if (d.v === null || r.v === null) { o.note = c.sup ? 'The county withheld the Democratic and Republican counts (too few ballots to report)' : 'The county reported the Democratic or Republican count only as "under 10"'; return o; }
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
  if (!p) continue; // a precinct with no votes in 2024 and no 2026 results
  const h24 = P.house_margin ?? null, h24n = (P.house_dem ?? 0) + (P.house_rep ?? 0);
  const rec = { h: race(p.h, h24, h24n), s: race(p.s, null, 0) };
  if (rec.s) rec.sd = p.s.district;
  if (h24 === null && rec.h && rec.h.m !== undefined) rec.h.n24 = P.note ? "In 2024: " + P.note : 'No Democrat-vs-Republican House race here in 2024';
  for (const o of Object.keys(rec)) if (rec[o] === null) delete rec[o];
  if (together.has(k)) for (const o of ['h', 's']) if (rec[o]) rec[o].cb = together.get(k);
  PREC[k] = rec;
  const row = (o, sw = true) => o ? [o._dn || '', o._rn || '', num(o.dv), num(o.rv), num(o.m), ...(sw ? [num(o.m24), num(o.sw)] : []),
    [o.note || o.few || o.n24, o.cb && `reported together with precinct ${o.cb} by the county; the figures are for both`, o.split && `split precinct: the ${o.split.map(([d, b, part]) => `${b ?? '?'} ballots ${part ? `in precinct part ${part}${d ? ` (district ${d})` : ''}` : `in district ${d}`}`).join(' and ')} are left out`].filter(Boolean).join('; ')] : Array(sw ? 8 : 6).fill('');
  out.push([P.county, P.precinct, P.hd || '', rec.sd || '', (x => x.length ? Math.max(...x) : '')([p.g, p.us].map(c => c && c.ballots_cast).filter(x => x != null)), ...row(rec.h), ...row(rec.s, false)]);
}

// ---- county-wide certified totals (data/county_totals_2026.csv) for counties with no precinct results: every map
// precinct of the county in that district is shaded with the county figure, and its popup says so. The swing compares
// the county with its own 2024 House race, summed over the same precincts.
const CT = {};
const COUNTY26 = path.join(ROOT, 'data/county_totals_2026.csv');
for (const r of fs.existsSync(COUNTY26) ? csv.read(COUNTY26) : []) {
  const o = OFFICES[r.office]; if (o !== 'h' && o !== 's') continue;
  if (counties.includes(r.county)) fail(`${r.county} has both precinct results and a county-wide total`);
  const t = (CT[r.county] ||= {})[o] ||= { county: r.county, office: r.office, district: r.district, status: r.status, cands: [], writein: 0, writeinKnown: false };
  if (t.status !== r.status) fail(`${r.county} ${r.office}: county totals of two statuses`);
  if (t.district !== r.district) fail(`${r.county} ${r.office}: county totals for two districts`);
  if (r.type === 'candidate') t.cands.push({ name: r.candidate, party: r.party, lines: r.nominated_by.split(',').map(s => s.trim()).filter(Boolean), v: +r.votes });
  else if (r.type === 'writein') { t.writein += +r.votes; t.writeinKnown = true; }
  else t[r.type] = +r.votes;
}
const ctOut = {}, ctLog = [];
for (const [county, offs] of Object.entries(CT)) {
  const ps = PRECINCTS.features.map(f => f.properties).filter(p => p.county === county);
  const rec = {};
  for (const [o, t] of Object.entries(offs)) {
    const inD = ps.filter(p => (o === 'h' ? p.hd : p.sd) === t.district);
    if (!inD.length) { fail(`${county}: no map precincts in ${t.office} ${t.district}`); continue; }
    let m24 = null, n24 = 0;
    if (o === 'h' && inD.every(p => p.house_margin != null)) {
      const d = inD.reduce((a, p) => a + p.house_dem, 0), r = inD.reduce((a, p) => a + p.house_rep, 0);
      m24 = margin(d, r); n24 = d + r;
    }
    const x = race(t, m24, n24);
    if (o === 'h' && m24 === null && x.m !== undefined) {
      const notes = [...new Set(inD.map(p => p.note).filter(Boolean))];
      x.n24 = notes.length === 1 ? 'In 2024: ' + notes[0] : 'No Democrat-vs-Republican House race here in 2024';
    }
    if (!t.writeinKnown) x.wiNR = 1;
    x.n = inD.length;
    rec[o] = x; rec[o + 'd'] = t.district;
    const uo = (t.status || '').match(/^unofficial (\d{4}-\d{2}-\d{2})$/);
    if (uo) rec.uo = uo[1]; else if (t.status !== 'certified') fail(`${county}: county-total status "${t.status}"`);
    ctLog.push(`${county} ${t.office} ${t.district}${uo ? ' [unofficial ' + uo[1] + ']' : ''} (${inD.length} precincts): ${x.m !== undefined ? `margin ${x.m}${x.sw !== undefined ? `, swing ${x.sw}` : ''}` : x.note}`);
  }
  ctOut[county] = rec;
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

// ---- write
csv.write(path.join(ROOT, 'data/precincts_2026.csv'), ['county', 'precinct', 'hd', 'sd_2026', 'ballots_cast',
  'house_dem', 'house_rep', 'house_dem_votes', 'house_rep_votes', 'house_dem_margin_2026', 'house_dem_margin_2024', 'house_swing_toward_dem', 'house_note',
  'senate_dem', 'senate_rep', 'senate_dem_votes', 'senate_rep_votes', 'senate_dem_margin_2026', 'senate_note'], out);
const PREC2026 = { counties, p: PREC, ct: ctOut };
const line = `const PREC2026 = ${JSON.stringify(PREC2026, (k, v) => k.startsWith('_') ? undefined : v)};`;
const i = lineOf('PREC2026');
if (i >= 0) lines[i] = line; else lines.splice(lineOf('LEG2026') + 1, 0, line);
fs.writeFileSync(HTML, lines.join('\n'));

const cnt = (o, f) => Object.values(PREC).filter(p => p[o] && p[o][f] !== undefined).length;
console.log(`${contests.size} contests checked in ${counties.join(', ')}: candidates + write-ins match totals, totals + over + under match ballots cast`);
if (splits.length) console.log(`${splits.length} split contests:\n  ` + splits.join('\n  '));
if (redrawn.length) console.log(`${redrawn.length} precinct(s) redrawn since 2024 (2026 results in another House district than the 2024 shape), not drawn:\n  ` + redrawn.join('\n  '));
if (unmapped.size) console.log(`${unmapped.size} precinct(s) in the 2026 results but not on the 2024 map (new precincts; in district totals, not drawn):\n  ` + [...unmapped.values()].join('\n  '));
if (withheldP.length) console.log(`${withheldP.length} map precinct(s) with no published results, not drawn:\n  ` + withheldP.join('\n  '));
if (ctLog.length) console.log(`county-wide totals shaded over their precincts:\n  ` + ctLog.join("\n  "));
if (warn.length) console.log(`${warn.length} contest(s) without a full set of over/under/ballots counts`);
console.log(`${out.length} precincts: House margin in ${cnt('h', 'm')} (swing ${cnt('h', 'sw')}), Senate margin in ${cnt('s', 'm')}`);
