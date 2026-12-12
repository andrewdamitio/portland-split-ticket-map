// The surname shown on the map for a candidate: the short_name given in data/config/candidates.csv (2024),
// else one of the compound surnames below, else the last word of the name (dropping nicknames and suffixes).
const path = require('path');
const csv = require('./csv');

const COMPOUND = {
  'Sue R Rieke Smith': 'Rieke Smith',
  'Sara Gelser Blouin': 'Gelser Blouin',
  'Valerie Draper Woldeit': 'Draper Woldeit',
  'Courtney Neron Misslin': 'Neron Misslin',
};
const SHORT = new Map(csv.read(path.join(__dirname, '../../data/config/candidates.csv'))
  .filter(r => r.short_name).map(r => [r.candidate, r.short_name]));

module.exports = n => COMPOUND[n] || SHORT.get(n) ||
  n.replace(/\s*\(.*?\)\s*/g, ' ').trim().split(/\s+/).filter(w => !/^(Jr|Sr|II|III)\.?$/i.test(w)).pop();
