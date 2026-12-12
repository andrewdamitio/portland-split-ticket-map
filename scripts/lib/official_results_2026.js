// The Oregon Secretary of State's certified 2026 abstract of votes
// (data/sources/oregon-sos-2026-general-official-results.pdf): every contest's votes by county.
// Parsed from the PDF by scripts/extract_official_results_2026.js into data/official_results_2026.csv, which the
// builds and checks read with load().
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const csv = require('./csv');

const OFFICES = { 'US Senator': 'US Senate', 'US Representative': 'US House', 'Governor': 'Governor', 'State Senator': 'State Senate', 'State Representative': 'State House' };
const PARTY = '(?:D|R|I|L|PG|P|NAV|NL|WF)';
const HEADER = ['office', 'district', 'county', 'candidate', 'party', 'elected', 'votes'];
const WRITEIN = 'Write-in';  // the abstract's "Misc." column

// Parse the PDF's text (pdftotext -raw): office headers, "Nth District", a "County" header with the candidates
// ("**First" / "Last (P)" lines, ending "Misc."), then "County n n n" rows and a TOTALS row. Returns
// [{office, district, cands: [{name, party, elected}], rows: {county: [votes per candidate..., misc]}, totals}].
// Throws unless every contest's TOTALS row equals the sum of its county rows.
function parsePdf(pdf, cacheTxt) {
  if (!fs.existsSync(cacheTxt) || fs.statSync(cacheTxt).mtimeMs < fs.statSync(pdf).mtimeMs) {
    fs.mkdirSync(path.dirname(cacheTxt), { recursive: true });
    execFileSync(process.env.PDFTOTEXT || 'pdftotext', ['-raw', pdf, cacheTxt]);
  }
  const contests = [];
  let office = null, district = '', head = null, cur = null;
  for (const raw of fs.readFileSync(cacheTxt, 'utf8').split(/\r?\n/)) {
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
  for (const c of contests) {
    const counties = Object.keys(c.rows), sums = sumRows(c);
    if (!counties.length) throw new Error(`${label(c)}: no county rows`);
    if (!c.totals) { if (counties.length > 1) throw new Error(`${label(c)}: no TOTALS row`); c.totals = sums; continue; }
    sums.forEach((s, i) => { if (s !== c.totals[i]) throw new Error(`${label(c)} ${i < c.cands.length ? c.cands[i].name : 'Misc.'}: counties sum to ${s}, TOTALS ${c.totals[i]}`); });
  }
  return contests;
}

const sumRows = c => Object.values(c.rows).reduce((a, n) => a.map((x, i) => x + n[i]), Array(c.cands.length + 1).fill(0));
const label = c => `${c.office}${c.district ? ' ' + c.district : ''}`;

function write(file, contests) {
  const out = [];
  for (const c of contests) for (const [county, n] of Object.entries(c.rows)) {
    c.cands.forEach((k, i) => out.push([c.office, c.district, county, k.name, k.party, k.elected ? 'yes' : '', n[i]]));
    out.push([c.office, c.district, county, WRITEIN, '', '', n[c.cands.length]]);
  }
  csv.write(file, HEADER, out);
}

// The CSV back into contests (same shape as parsePdf; totals = the sums of the county rows).
function load(file) {
  const byKey = new Map();
  for (const r of csv.read(file)) {
    const k = r.office + '|' + r.district;
    const c = byKey.get(k) || byKey.set(k, { office: r.office, district: r.district, cands: [], rows: {} }).get(k);
    if (r.candidate !== WRITEIN && !c.cands.some(x => x.name === r.candidate)) c.cands.push({ name: r.candidate, party: r.party, elected: r.elected === 'yes' });
    const row = c.rows[r.county] ||= [];
    row[r.candidate === WRITEIN ? 'wi' : c.cands.findIndex(x => x.name === r.candidate)] = +r.votes;
  }
  for (const c of byKey.values()) {
    for (const county of Object.keys(c.rows)) { const r = c.rows[county]; c.rows[county] = [...c.cands.map((_, i) => r[i]), r.wi]; }
    c.totals = sumRows(c);
  }
  return [...byKey.values()];
}

// Match a name from another source to one of the abstract's candidates: the same name (ignoring nicknames in
// parentheses, punctuation and case), else the same last name.
const norm = s => s.toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
const last = s => norm(s).split(' ').pop();
const sameName = (a, b) => norm(a) === norm(b);
const match = (name, names) => names.find(x => sameName(x, name)) || names.find(x => last(x) === last(name));

module.exports = { parsePdf, write, load, match, sameName, label, WRITEIN, OFFICES };
