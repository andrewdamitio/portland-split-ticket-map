#!/usr/bin/env node
// 2026 legislative results and the 2024 -> 2026 swing, by district.
//
//   node scripts/build_2026.js
//
// Input:  data/sources/oregon-sos-2026-general-legislative-preliminary.csv — the Secretary of State's results
//         download (district totals only, unofficial, as of the timestamp in the file).
//         data/full_vote_counts_2026*.csv (four-county, metro, coast, southwest, central, Klamath, Polk and Jefferson files) — certified 2026 precinct results for
//         some counties (checked by scripts/build_2026_precincts.js; run that first). A district that lies entirely
//         in those counties gets its totals from them instead of from the preliminary download (unless the official
//         results below have it); votes a county
//         withheld ("<10" with no imputed value, or "suppressed") are left out and their number recorded (the
//         contest total minus the reported counts). Every other district keeps the preliminary totals (it cannot
//         be part-replaced: the download has no county breakdown).
//         data/county_totals_2026.csv — county-wide totals (candidate rows required; write-in, total and ballot rows checked when given) (same layout, precinct blank, plus
//         status: "certified" or "unofficial YYYY-MM-DD") for counties whose precinct results are not in yet; certified ones count
//         toward a district's coverage and totals like the precinct files (unofficial ones never make a district certified),
//         and are shaded county-wide on the House tabs (see build_2026_precincts.js). Checked here: candidates + write-ins = total, total + over + under = ballots.
//         data/official_results_2026.csv — the Secretary of State's certified abstract of votes, by county (see
//         scripts/extract_official_results_2026.js). Every district in it takes its totals from it: the official
//         figures, which include the votes counties withheld or did not publish. The county results above still make
//         the map's precinct and county shading, and are compared with these totals in the log. The candidates must
//         match the download's; their ballot lines come from the download (the abstract gives one party letter).
//         data/config/withheld_precincts_2026.csv — precincts a county did not publish (privacy); a certified district
//         that contains one says so in its source note (their votes are not in its totals).
//         data/full_vote_counts_2024.csv — 2024 precinct results (summed to districts here; also tells which
//         counties each House district spans).
// Output: data/legislative_2026_preliminary.csv     one row per 2026 candidate
//         data/legislative_swing_2024_2026.csv      one row per House district: result, 2024 comparison, swing
//         the LEG2026 line in index.html             what the two 2026 map views show
//
// Rules:
//   * Party is by ballot line: the Democrat is the candidate nominated by the Democratic Party, the Republican the one
//     nominated by the Republican Party (in 2026 several candidates are cross-nominated, and the file does not list
//     their own party first consistently). A race is Democrat-vs-Republican only if different candidates hold the
//     two lines. 2024 candidates are classified by the party in data/config/candidates.csv.
//   * Two-party margin = (D - R) / (D + R). Swing = 2026 margin - 2024 margin, in points; positive = toward Democrats.
//   * House: each district is compared with its own 2024 race. Senate: no swing. Oregon senators serve staggered
//     four-year terms, so the seats up in 2026 were not on the 2024 ballot and there is no 2024 race to compare with.
const fs = require('fs'), path = require('path');
const csv = require('./lib/csv');
const official = require('./lib/official_results_2026');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'data/sources/oregon-sos-2026-general-legislative-preliminary.csv');
const HTML = path.join(ROOT, 'index.html');
const r1 = x => Math.round(x * 10) / 10;
const lastName = require('./lib/short_name');

// ---- 2026 results
const rows = csv.read(SRC);
const asof = rows[0].CurrentDateTime;
const races = {}; // "HD 2" -> {chamber, district, cands:[...], writein}
for (const r of rows) {
  const m = r.AreaNum.match(/^(HD|SD)\s*0*(\d+)$/); if (!m) throw new Error('unexpected area ' + r.AreaNum);
  const key = m[1] + ' ' + m[2];
  const race = races[key] = races[key] || { chamber: m[1] === 'HD' ? 'House' : 'Senate', district: m[2], cands: [], writein: 0 };
  const votes = +r.CandidateVotes;
  if (r.CandidateName === 'Write-in') { race.writein += votes; continue; }
  const lines = r.NominatingParty.split(',').map(s => s.trim()).filter(Boolean);
  race.cands.push({ name: r.CandidateName, lines, votes });
}
const out26 = [], swingRows = [], house = {}, senate = {};

// ---- 2024 district totals from the precinct data (by own party)
const y24 = {}; // "House 18" -> {d, r, dName, rName}
const hdCounties = {}; // "18" -> Set of counties with a 2024 HD 18 contest (split-precinct parts included)
const dist24 = {}; // "Jefferson|Lyle Gap" -> {House: '59', Senate: '30'}
for (const r of csv.read(path.join(ROOT, 'data/full_vote_counts_2024.csv'))) {
  if (r.office === 'State House' || r.office === 'State Senate') (dist24[r.county + '|' + r.precinct] ||= {})[r.office.slice(6)] = r.district;
  if (r.office === 'State House') (hdCounties[r.district] = hdCounties[r.district] || new Set()).add(r.county);
  if (r.type !== 'candidate' || r.office === 'President' || r.votes === '<10') continue;
  const k = (r.office === 'State House' ? 'House ' : 'Senate ') + r.district;
  const a = y24[k] = y24[k] || { d: 0, r: 0, dName: null, rName: null };
  if (r.party === 'DEM') { a.d += +r.votes; a.dName = lastName(r.candidate); }
  if (r.party === 'REP') { a.r += +r.votes; a.rName = lastName(r.candidate); }
}
const margin = (d, r) => (d + r) ? (d - r) / (d + r) * 100 : null;

// ---- certified county precinct results replace the preliminary totals of the districts they cover entirely.
// Summed by contest, so the minor part of a split precinct counts in its own district.
const P26 = ['data/full_vote_counts_2026.csv', 'data/full_vote_counts_2026_metro.csv', 'data/full_vote_counts_2026_coast.csv', 'data/full_vote_counts_2026_southwest.csv', 'data/full_vote_counts_2026_central.csv', 'data/full_vote_counts_2026_klamath.csv', 'data/full_vote_counts_2026_polk.csv', 'data/full_vote_counts_2026_jefferson.csv', 'data/full_vote_counts_2026_wasco.csv', 'data/full_vote_counts_2026_sherman.csv', 'data/full_vote_counts_2026_umatilla.csv', 'data/full_vote_counts_2026_union.csv', 'data/full_vote_counts_2026_douglas.csv', 'data/full_vote_counts_2026_harney.csv', 'data/full_vote_counts_2026_morrow.csv', 'data/full_vote_counts_2026_grant.csv', 'data/full_vote_counts_2026_lake.csv', 'data/full_vote_counts_2026_wheeler.csv', 'data/full_vote_counts_2026_gilliam.csv', 'data/full_vote_counts_2026_wallowa.csv', 'data/full_vote_counts_2026_lincoln.csv', 'data/full_vote_counts_2026_crook.csv', 'data/full_vote_counts_2026_malheur.csv'].map(f => path.join(ROOT, f)).filter(f => fs.existsSync(f));
const COUNTY26 = path.join(ROOT, 'data/county_totals_2026.csv');
const WITHHELD_P = new Map(csv.read(path.join(ROOT, 'data/config/withheld_precincts_2026.csv')).map(r => [r.county + '|' + r.precinct, r.reason]));
let certCounties = [], totalCounties = [], unofficialCounties = [];
const replaced = [], withheld = {};
if (P26.length) {
  const p26 = P26.flatMap(f => csv.read(f));
  certCounties = [...new Set(p26.map(r => r.county))].sort();
  // county-wide totals: check each contest, and never count a county twice
  const ctAll = fs.existsSync(COUNTY26) ? csv.read(COUNTY26) : [];
  for (const r of ctAll) if (!/^(certified|unofficial \d{4}-\d{2}-\d{2})$/.test(r.status)) throw new Error(`county_totals_2026.csv: ${r.county} status "${r.status}"`);
  for (const c of new Set(ctAll.map(r => r.county))) if (new Set(ctAll.filter(r => r.county === c).map(r => r.status)).size > 1) throw new Error(`county_totals_2026.csv: ${c} has rows of two statuses`);
  const ctRows = ctAll.filter(r => r.status === 'certified');
  unofficialCounties = [...new Set(ctAll.filter(r => r.status !== 'certified').map(r => r.county))].sort();
  for (const c of unofficialCounties) if (certCounties.includes(c)) throw new Error(`${c} is in both the precinct files and county_totals_2026.csv`);
  totalCounties = [...new Set(ctRows.map(r => r.county))].sort();
  for (const c of totalCounties) if (certCounties.includes(c)) throw new Error(`${c} is in both the precinct files and county_totals_2026.csv`);
  const byContest = {};
  for (const r of ctAll) (byContest[[r.county, r.office, r.district].join(' ')] ||= []).push(r);
  // a county total may give only the candidates' votes (as Lincoln's HD 10 total once did): each check runs on the counts that are given,
  // and a contest with no write-in count is recorded so the district's write-ins are labelled as leaving it out
  const noWritein = {};  // 'HD 10' -> ['Lincoln']
  for (const [at, rs] of Object.entries(byContest)) {
    const has = t => rs.some(r => r.type === t), n = t => rs.filter(r => r.type === t).reduce((a, r) => a + +r.votes, 0);
    if (!has('candidate')) throw new Error(`${at}: no candidate counts`);
    if (has('total_votes') && n('candidate') + n('writein') !== n('total_votes')) throw new Error(`${at}: candidates + write-ins != total`);
    if (['total_votes', 'overvotes', 'undervotes', 'ballots_cast'].every(has) && n('total_votes') + n('overvotes') + n('undervotes') !== n('ballots_cast')) throw new Error(`${at}: total + over + under != ballots cast`);
    if (!has('writein')) (noWritein[(rs[0].office === 'State House' ? 'HD ' : 'SD ') + rs[0].district] ||= []).push(rs[0].county);
  }
  p26.push(...ctRows);
  const covered = [...certCounties, ...totalCounties];
  const inside = hd => !!hdCounties[hd] && [...hdCounties[hd]].every(c => covered.includes(c));
  const sums = {}, contest = {}; // contest: county|precinct|part|office|district -> {total, known, where}
  for (const r of p26) {
    if (!['State House', 'State Senate'].includes(r.office)) continue;
    const key = (r.office === 'State House' ? 'HD ' : 'SD ') + r.district;
    const ck = [r.county, r.precinct, r.precinct_label, key].join('|');
    const ct = contest[ck] ||= { key, total: 0, known: 0, where: `${r.county} ${r.precinct}${r.precinct_label && r.precinct_label !== r.precinct ? ' part ' + r.precinct_label : ''}` };
    if (r.type === 'total_votes') { ct.total = +r.votes; continue; }
    if (!['candidate', 'writein'].includes(r.type)) continue;
    const v = r.votes === '<10' ? (r.votes_imputed === '' ? NaN : +r.votes_imputed) : r.votes === 'suppressed' ? NaN : +r.votes;
    if (!Number.isInteger(v)) {
      if (r.votes !== '<10' && r.votes !== 'suppressed') throw new Error(`${r.county} ${r.precinct}, ${key}: count "${r.votes}" cannot be used`);
      ct.withheld = true; continue;
    }
    ct.known += v;
    const s = sums[key] = sums[key] || { cands: new Map(), writein: 0, totals: new Set() };
    if (!r.precinct) s.totals.add(r.county);  // a county-wide total
    if (r.type === 'writein') { s.writein += v; continue; }
    if (!s.cands.has(r.candidate)) s.cands.set(r.candidate, { name: r.candidate, lines: r.nominated_by.split(',').map(x => x.trim()).filter(Boolean), votes: 0 });
    s.cands.get(r.candidate).votes += v;
  }
  for (const ct of Object.values(contest)) if (ct.withheld) {
    const w = withheld[ct.key] ||= { votes: 0, where: [] };
    w.votes += ct.total - ct.known; w.where.push(ct.where);
  }
  for (const [key, s] of Object.entries(sums)) {
    const [lab, d] = key.split(' ');
    if (!(lab === 'HD' ? inside(d) : inside(String(2 * d - 1)) && inside(String(2 * d)))) continue;
    const old = races[key];
    if (!old) throw new Error(`${key} is in ${path.basename(P26)} but not in the Secretary of State download`);
    const names = m => [...m].map(c => c.name + ' / ' + c.lines.join(', ')).sort().join('; ');
    if (names(old.cands) !== names(s.cands.values())) throw new Error(`${key}: candidates differ between the two sources:\n  ${names(old.cands)}\n  ${names(s.cands.values())}`);
    races[key] = { ...old, cands: [...s.cands.values()], writein: s.writein, cert: true };
    if (s.totals.size) races[key].countyTotals = [...s.totals].sort();
    if (noWritein[key]) races[key].writeinNotReported = noWritein[key].sort();
    if (withheld[key]) races[key].withheld = withheld[key].votes;
    const wp = [...WITHHELD_P.keys()].filter(k => (dist24[k] || {})[lab === 'HD' ? 'House' : 'Senate'] === d).map(k => k.replace('|', ' '));
    if (wp.length) races[key].withheldPrecincts = wp;
    replaced.push(`${key}: ` + races[key].cands.map(c => `${lastName(c.name)} ${old.cands.find(o => o.name === c.name).votes.toLocaleString()} -> ${c.votes.toLocaleString()}`).join(', ') +
      (withheld[key] ? ` (${withheld[key].votes} votes withheld by the county in ${withheld[key].where.join(', ')}, not included)` : ''));
  }
}
// ---- official district totals: the Secretary of State's certified abstract replaces both of the above
const OFFICIAL = path.join(ROOT, 'data/official_results_2026.csv'), offDiff = [];
let offCount = 0;
if (fs.existsSync(OFFICIAL)) for (const c of official.load(OFFICIAL)) {
  if (c.office !== 'State House' && c.office !== 'State Senate') continue;
  const key = (c.office === 'State House' ? 'HD ' : 'SD ') + c.district, race = races[key];
  if (!race) throw new Error(`${key} is in the official results but not in the Secretary of State download`);
  const names = race.cands.map(x => x.name), idx = race.cands.map(x => c.cands.findIndex(a => official.match(a.name, [x.name])));
  if (idx.includes(-1) || new Set(idx).size !== c.cands.length || c.cands.length !== names.length)
    throw new Error(`${key}: candidates differ between the download and the official results:\n  ${names.join('; ')}\n  ${c.cands.map(a => a.name).join('; ')}`);
  const cands = race.cands.map((x, i) => ({ ...x, votes: c.totals[idx[i]] })), writein = c.totals[c.cands.length];
  // what the county results (or, where there are none, the preliminary download) had
  const was = race.cands.map((x, i) => x.votes !== cands[i].votes ? `${lastName(x.name)} ${x.votes.toLocaleString()} -> ${cands[i].votes.toLocaleString()}` : null).filter(Boolean);
  if (race.writein !== writein) was.push(`write-ins ${race.writein.toLocaleString()} -> ${writein.toLocaleString()}`);
  if (was.length) offDiff.push(`${key} (${race.cert ? 'county results' : 'preliminary'}): ${was.join(', ')}`);
  races[key] = { chamber: race.chamber, district: race.district, cands, writein, cert: true, official: true };
  offCount++;
}

const SRC_PRELIM = `Secretary of State preliminary, ${asof}`, SRC_CERT = 'certified county precinct results', SRC_OFFICIAL = 'Secretary of State certified abstract of votes';
const srcOf = race => race.official ? SRC_OFFICIAL : !race.cert ? SRC_PRELIM : (race.countyTotals ? `${SRC_CERT} (${race.countyTotals.join(', ')}: county-wide total)` : SRC_CERT) +
  (race.withheld ? ` (${race.withheld} votes withheld by the county not included)` : '') +
  (race.withheldPrecincts ? ` (precincts ${race.withheldPrecincts.join(', ')} not published by the county, not included)` : '') +
  (race.writeinNotReported ? ` (${race.writeinNotReported.join(', ')} write-ins not reported, not included)` : '');

for (const [key, race] of Object.entries(races).sort((a, b) => a[1].chamber.localeCompare(b[1].chamber) || a[1].district - b[1].district)) {
  const total = race.cands.reduce((a, c) => a + c.votes, 0) + race.writein;
  const dC = race.cands.filter(c => c.lines.includes('Democrat')), rC = race.cands.filter(c => c.lines.includes('Republican'));
  for (const c of race.cands) out26.push([race.chamber, race.district, c.name, c.lines.join(', '),
    c.lines.includes('Democrat') && c.lines.includes('Republican') ? 'DEM+REP' : c.lines.includes('Democrat') ? 'DEM' : c.lines.includes('Republican') ? 'REP' : 'OTHER', c.votes, r1(c.votes / total * 100), srcOf(race)]);
  out26.push([race.chamber, race.district, 'Write-in', '', 'WRITEIN', race.writein, r1(race.writein / total * 100), srcOf(race)]);

  const d = dC.length === 1 ? dC[0] : null, r = rC.length === 1 ? rC[0] : null;
  const rec = {
    cands: race.cands.map(c => ({ n: c.name, p: c.lines.join(', '), v: c.votes })), wi: race.writein,
    dem: d && d !== r ? lastName(d.name) : null, rep: r && r !== d ? lastName(r.name) : null,
  };
  if (race.cert) rec.cert = true;
  if (race.withheld) rec.withheld = race.withheld;
  if (race.countyTotals) rec.countyTotals = race.countyTotals;
  if (race.withheldPrecincts) rec.withheldPrecincts = race.withheldPrecincts;
  if (race.writeinNotReported) rec.wiNotReported = race.writeinNotReported;
  let note = null;
  if (!d && !r) note = 'No Democratic or Republican nominee';
  else if (d && r && d === r) note = `${d.name} held both the Democratic and Republican nominations`;
  else if (!d) note = `No Democratic nominee`;
  else if (!r) note = `No Republican nominee`;
  // nominees whose first-listed party is not the line they hold (e.g. an Independent with the Democratic nomination)
  const flag = [d, r].filter(Boolean).filter(c => c !== (d && r && d === r ? null : undefined) && !/^(Democrat|Republican)$/.test(c.lines[0]))
    .map(c => `${c.name} was nominated by ${c.lines.join(', ')}`);
  if (!note) {
    rec.dv = d.votes; rec.rv = r.votes; rec.m = r1(margin(d.votes, r.votes)); rec.d2p = r1(d.votes / (d.votes + r.votes) * 100);
  }
  // 2024 comparison
  let basis = null, m24 = null;
  if (race.chamber === 'House') {
    const a = y24['House ' + race.district];
    if (a && a.d && a.r) { m24 = margin(a.d, a.r); basis = `2024 HD ${race.district} race (${a.dName} vs. ${a.rName})`; }
    else rec.n24 = `HD ${race.district} had no Democrat-vs-Republican race in 2024`;
  }
  if (m24 !== null) { rec.m24 = r1(m24); rec.basis = basis; }
  if (rec.m !== undefined && m24 !== null) rec.swing = r1(rec.m - m24);
  if (note) rec.note = note;
  if (flag.length && !note) rec.flag = flag.join('; ');
  (race.chamber === 'House' ? house : senate)[race.district] = rec;
  if (race.chamber === 'House') swingRows.push([race.chamber, race.district, rec.dem || '', rec.rep || '', rec.dv ?? '', rec.rv ?? '',
    total - (rec.dv || 0) - (rec.rv || 0), rec.d2p ?? '', rec.m ?? '', rec.basis || '', rec.m24 ?? '', rec.swing ?? '', [note, rec.n24, rec.flag].filter(Boolean).join('; '), srcOf(race)]);
}

// ---- Senate district shapes for the 2026 seats: SD n = HD 2n-1 + HD 2n. Outline = both House outlines minus the
// border they share (segments whose two ends are vertices of the other district).
const lines = fs.readFileSync(HTML, 'utf8').split('\n');
const lineOf = name => lines.findIndex(l => l.startsWith(`const ${name} = `));
const DISTRICTS = JSON.parse(lines[lineOf('DISTRICTS')].replace(/^const \w+ = /, '').replace(/;\s*\r?$/, ''));
const HD_LABELS = JSON.parse(lines[lineOf('DISTRICT_LABELS')].replace(/^const \w+ = /, '').replace(/;\s*\r?$/, ''));
const rings = f => f.geometry.type === 'Polygon' ? f.geometry.coordinates : f.geometry.coordinates.flat();
const k5 = p => p[0].toFixed(5) + ',' + p[1].toFixed(5);
const round = p => [Math.round(p[1] * 1e5) / 1e5, Math.round(p[0] * 1e5) / 1e5]; // [lat, lng]
function sdShape(sd) {
  const fa = DISTRICTS.features.find(f => f.properties.hd === String(2 * sd - 1)), fb = DISTRICTS.features.find(f => f.properties.hd === String(2 * sd));
  if (!fa || !fb) throw new Error('missing House shape for SD ' + sd);
  const polylines = [];
  // a point is on the shared border if it lies within ~150 m of the other district's boundary (the two shapes do not
  // always share exact vertices); the other boundary's segments are bucketed in a grid for speed
  const EPS = 0.0015, CELL = 0.01;
  const near = (other, eps = EPS) => {
    const grid = new Map(), cell = (x, y) => Math.floor(x / CELL) + ',' + Math.floor(y / CELL);
    for (const ring of rings(other)) for (let i = 0; i < ring.length - 1; i++) {
      const [a, b] = [ring[i], ring[i + 1]];
      for (let x = Math.floor((Math.min(a[0], b[0]) - EPS) / CELL); x <= Math.floor((Math.max(a[0], b[0]) + EPS) / CELL); x++)
        for (let y = Math.floor((Math.min(a[1], b[1]) - EPS) / CELL); y <= Math.floor((Math.max(a[1], b[1]) + EPS) / CELL); y++) {
          const k = x + ',' + y; if (!grid.has(k)) grid.set(k, []); grid.get(k).push([a, b]); }
    }
    return p => (grid.get(cell(p[0], p[1])) || []).some(([a, b]) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
      const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
      const ex = a[0] + t * dx - p[0], ey = a[1] + t * dy - p[1]; return ex * ex + ey * ey < eps * eps; });
  };
  for (const [f, other] of [[fa, fb], [fb, fa]]) {
    const onOther = near(other), roughlyOnOther = near(other, 0.004);
    const start = polylines.length;
    for (const ring of rings(f)) {
      let cur = [];
      for (let i = 0; i < ring.length - 1; i++) {
        const shared = onOther(ring[i]) && onOther(ring[i + 1]);
        if (shared) { if (cur.length > 1) polylines.push(cur); cur = []; }
        else { if (!cur.length) cur.push(round(ring[i])); cur.push(round(ring[i + 1])); }
      }
      if (cur.length > 1) polylines.push(cur);
    }
    // leftover slivers of the shared border (where the two shapes are misaligned): drop them
    for (let i = polylines.length - 1; i >= start; i--) if (polylines[i].every(p => roughlyOnOther([p[1], p[0]]))) polylines.splice(i, 1);
  }
  // thin the outline: drop vertices within ~30 m of the last kept one (invisible at district zoom, keeps the page small)
  for (let i = 0; i < polylines.length; i++) {
    const pl = polylines[i], kept = [pl[0]];
    for (let j = 1; j < pl.length - 1; j++) { const a = kept[kept.length - 1]; if (Math.abs(pl[j][0] - a[0]) + Math.abs(pl[j][1] - a[1]) > 0.0004) kept.push(pl[j]); }
    kept.push(pl[pl.length - 1]); polylines[i] = kept;
  }
  const area = f => { const b = rings(f)[0]; let a = 0; for (let i = 0; i < b.length - 1; i++) a += b[i][0] * b[i + 1][1] - b[i + 1][0] * b[i][1]; return Math.abs(a); };
  const big = area(fa) >= area(fb) ? fa : fb, lbl = HD_LABELS.find(l => l.hd === big.properties.hd);
  return { hds: [String(2 * sd - 1), String(2 * sd)], outline: polylines, label: [lbl.lat, lbl.lng] };
}
const sdShapes = {};
for (const sd of Object.keys(senate)) { sdShapes[sd] = sdShape(sd); senate[sd].hds = sdShapes[sd].hds; }
// 2024 Senate seats that have no shape in the page's SENATE_DISTRICTS (SD 21 and 23, both uncontested): the same
// outline and label, so the 2024 Senate views can draw them and their panel rows can highlight and zoom
const SD24_HAVE = new Set(JSON.parse(lines[lineOf('SENATE_DISTRICTS')].replace(/^const \w+ = /, '').replace(/;\s*\r?$/, '')).features.map(f => f.properties.sd));
const sd24Shapes = {};
for (const sd of [...new Set(csv.read(path.join(ROOT, 'data/state_senate_2024.csv')).map(r => r.district))].sort((a, b) => a - b))
  if (!SD24_HAVE.has(sd)) sd24Shapes[sd] = sdShape(sd);
console.log(`2024 Senate seats drawn from their House districts (no shape in SENATE_DISTRICTS): ${Object.keys(sd24Shapes).map(s => 'SD ' + s).join(', ') || 'none'}`);

// ---- write
csv.write(path.join(ROOT, 'data/legislative_2026_preliminary.csv'), ['chamber', 'district', 'candidate', 'nominated_by', 'ballot_line', 'votes', 'pct_of_votes', 'source'], out26);
csv.write(path.join(ROOT, 'data/legislative_swing_2024_2026.csv'), ['chamber', 'district', 'dem_2026', 'rep_2026', 'dem_votes_2026', 'rep_votes_2026', 'other_votes_2026',
  'dem_2party_pct_2026', 'dem_margin_2026', 'compared_with', 'dem_margin_2024', 'swing_toward_dem', 'note', 'source'], swingRows);
const LEG2026 = { asof, certCounties, totalCounties, house, senate, sdShapes, sd24Shapes };
const line = `const LEG2026 = ${JSON.stringify(LEG2026)};`;
const i = lineOf('LEG2026');
if (i >= 0) lines[i] = line; else lines.splice(lineOf('SEN_REP_NAMES') + 1, 0, line);
fs.writeFileSync(HTML, lines.join('\n'));
const cnt = o => Object.values(o).filter(x => x.swing !== undefined).length;
console.log(`2026 results as of ${asof}: ${Object.keys(house).length} House, ${Object.keys(senate).length} Senate districts`);
if (totalCounties.length) console.log(`county-wide certified totals (shaded county-wide on the House tabs): ${totalCounties.join(', ')}`);
if (unofficialCounties.length) console.log(`county-wide unofficial totals (shaded and labelled unofficial; not counted toward certification): ${unofficialCounties.join(', ')}`);
if (offCount) console.log(`${offCount} districts take their totals from the Secretary of State's certified abstract (data/official_results_2026.csv)` +
  (offDiff.length ? `; where the abstract differs from what they had before it:\n  ${offDiff.join('\n  ')}` : ''));
if (replaced.length) console.log(`${replaced.length} districts lie entirely in ${[...certCounties, ...totalCounties].sort().join(', ')} ; their county results summed (preliminary -> county results):\n  ` + replaced.join('\n  '));
console.log(`swing computed for ${cnt(house)} House districts (none for the Senate: its 2026 seats were not on the 2024 ballot)`);
