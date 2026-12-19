# Oregon 2024: legislative Democrats vs. Harris, precinct by precinct

An interactive map (`index.html`) comparing how Oregon's State House and State Senate Democrats ran against
Kamala Harris in November 2024, in every precinct of all 36 counties. It is built on a complete precinct-level
dataset of the 2024 President, State Senate and State House results, extracted from each county's official
results report. Every candidate, write-in, overvote and undervote is included.

Open `index.html` in a browser. The **About this map** button explains the views and rules, and **Download data** offers the CSV files; `#about` in the address opens the About panel directly. Add `#split`, `#president`, `#dropoff`, `#leg26` or `#swing26` to the address to open a specific view; with no address the 2024 Legislature tab opens on the State House (`#leg24` also opens it). Before Dec 2026 the page opened on Legislature vs. President, so old links to it without an address now open Legislature; `#split` opens Legislature vs. President. Add `/senate` (`#split/senate`, `#dropoff/senate`, `#leg24/senate`, `#leg26/senate`) for the State Senate side of the four tabs that have one. Older links (`#senateSplit`, `#partisan`, `#senate`, `#undervote`, `#senUndervote`) still open the matching view; clicking a row in a ranking panel zooms to that district. It is a single self-contained page; the map tiles and Leaflet load from the web.

## The data

| File | What it is |
|---|---|
| `data/full_vote_counts_2024.csv` | **The full results.** One row per precinct × contest × item (31,471 rows, 1,313 precincts). |
| `data/president_2024.csv`, `data/state_house_2024.csv`, `data/state_senate_2024.csv` | The same rows split by race (same columns), for when you only need one. |
| `data/split_ticket_data.csv` | The per-precinct figures the map shows: two-party shares and differences, drop-off, notes, and third-party votes for President, House and Senate. Third-party votes are given as a total (`*_other`) and by party, e.g. `pres_lib`, `house_pgp`, `sen_nav`, `*_writein`. |
| `data/legislative_2026_preliminary.csv` | 2026 State House and Senate results by district: every candidate, the parties that nominated them, and votes. Certified for all 75 districts: the Secretary of State's certified totals, from its abstract of votes (`data/official_results_2026.csv`, below). The file keeps its old name. |
| `data/legislative_swing_2024_2026.csv` | One row per House district (certified, with a `source` column): two-party margins in 2026 and 2024, the swing, and what each was compared with. There is no Senate swing (see below). |
| `data/full_vote_counts_2026.csv` | Certified 2026 precinct results for **Benton, Lane, Marion and Yamhill** counties: Governor, US Senate, US House, State Senate and State House. Same layout as the 2024 file, plus two columns (below). |
| `data/full_vote_counts_2026_metro.csv` | The same for **Clackamas, Multnomah and Washington** counties, same layout. |
| `data/full_vote_counts_2026_coast.csv` | The same for **Clatsop, Columbia and Tillamook** counties, same layout (precincts are named, as on the map). |
| `data/full_vote_counts_2026_southwest.csv` | The same for **Coos, Curry, Jackson and Josephine** counties, same layout. |
| `data/full_vote_counts_2026_central.csv` | The same for **Deschutes, Hood River and Linn** counties, same layout. |
| `data/full_vote_counts_2026_klamath.csv` | The same for **Klamath** County, same layout: Governor, US Senate, US House and State House (no Klamath Senate seat was up in 2026). Transcribed by hand from the county's report (below). |
| `data/full_vote_counts_2026_polk.csv` | The same for **Polk** County, same layout. Transcribed by hand from the county's scanned report (below). |
| `data/full_vote_counts_2026_jefferson.csv` | The same for **Jefferson** County, same layout: Governor, US Senate, US House and State House (no Jefferson Senate seat was up). Transcribed by hand from the county's scanned report (below). |
| `data/official_results_2026.csv` | The Oregon Secretary of State's certified 2026 abstract of votes, by county: one row per contest × county × candidate, plus a `Write-in` row (the abstract's "Misc."), for US Senate, Governor, US House, State Senate and State House. `party` is the abstract's letter, `elected` marks the winner. Read from `data/sources/oregon-sos-2026-general-official-results.pdf` by `npm run extract2026` (`scripts/extract_official_results_2026.js`), which stops unless every printed TOTALS row equals the sum of its counties. The 2026 district totals come from it. |
| `data/county_totals_2026.csv` | **County-wide** State House totals for the county without precinct results, same layout with the precinct blank plus a `status` column (`certified`, or `unofficial` and the report's date; all are certified now): HD 60 Baker. It comes from the county's own report. Certified ones count toward a district's certified totals; an unofficial one would never make a district certified. On the House tabs every precinct of the county in that district is shaded with the county-wide figure, and its popup says it is a county-wide total. |
| `data/full_vote_counts_2026_wasco.csv` | The same for **Wasco** County, same layout: Governor, US Senate, US House, SD 26, HD 52 and HD 57. Taken from the text of the county's certified Statement of Votes Cast (below). |
| `data/full_vote_counts_2026_sherman.csv` | The same for **Sherman** County, same layout: Governor, US Senate, US House and HD 57 (no Sherman Senate seat was up). Transcribed by hand from the county's scanned report (below). |
| `data/full_vote_counts_2026_umatilla.csv` | The same for **Umatilla** County, same layout: Governor, US Senate, US House, HD 57 and HD 58 (no Umatilla Senate seat was up). Taken from the text of the county's certified report (below). |
| `data/full_vote_counts_2026_union.csv` | The same for **Union** County, same layout: Governor, US Senate, US House and HD 58 (no Union Senate seat was up). Taken from the text of the county's certified report (below). |
| `data/full_vote_counts_2026_douglas.csv` | The same for **Douglas** County, same layout: Governor, US Senate, US House, HD 1, HD 2, HD 4 and HD 9 (no Douglas Senate seat was up). Taken from the text of the county's certified Abstract of Votes (below). |
| `data/full_vote_counts_2026_harney.csv` | The same for **Harney** County, same layout: Governor, US Senate, US House and HD 60 (no Harney Senate seat was up; no registered counts). Typed in by hand from the county's scanned certified abstract (below). |
| `data/full_vote_counts_2026_morrow.csv` | The same for **Morrow** County, same layout: Governor, US Senate, US House and HD 57 (no Morrow Senate seat was up; no registered counts). Typed in by hand from the county's scanned, signed precinct abstract (below). |
| `data/full_vote_counts_2026_grant.csv` | The same for **Grant** County, same layout: Governor, US Senate, US House and HD 60 (no Grant Senate seat was up; no registered counts). Typed in by hand from the county's scanned, certified precinct abstracts (below). |
| `data/full_vote_counts_2026_lake.csv` | The same for **Lake** County, same layout: Governor, US Senate, US House and HD 60 (no Lake Senate seat was up; no registered counts). Typed in by hand from the county's scanned, certified abstract of votes (below). North Warner and Valley Falls are reported together in three contests; see `data/config/combined_precincts_2026.csv`. |
| `data/full_vote_counts_2026_wheeler.csv` | The same for **Wheeler** County, same layout: Governor, US Senate, US House and HD 57 (no Wheeler Senate seat was up; no registered counts). Typed in by hand from the county's scanned, certified precinct report (below). |
| `data/full_vote_counts_2026_gilliam.csv` | The same for **Gilliam** County, same layout: Governor, US Senate, US House and HD 57 (no Gilliam Senate seat was up), with `registered`. Typed in by hand from the county's certified abstract by precinct (below). |
| `data/full_vote_counts_2026_wallowa.csv` | The same for **Wallowa** County, same layout: Governor, US Senate, US House and HD 58 (no Wallowa Senate seat was up; no registered counts). Typed in by hand from the county's certified precinct report (below). |
| `data/full_vote_counts_2026_lincoln.csv` | The same for **Lincoln** County, same layout: Governor, US Senate, US House (CD 4) and HD 10 (no Lincoln Senate seat was up; no registered counts). Typed in by hand from the county's scanned, sealed Final Official precinct report (below). |
| `data/full_vote_counts_2026_crook.csv` | The same for **Crook** County, same layout: Governor, US Senate, US House and HD 59 (no Crook Senate seat was up; no registered counts). Typed in by hand from the county's certified Statement of Votes Cast by precinct (below). |
| `data/full_vote_counts_2026_malheur.csv` | The same for **Malheur** County, same layout: Governor, US Senate, US House and HD 60 (no Malheur Senate seat was up; no registered counts). Typed in by hand from the county's signed precinct abstracts (below). |
| `data/precincts_2026.csv` | One row per map precinct in those thirty-five counties: 2026 State House and State Senate two-party margins, and for the House the 2024 margin and the swing. |
| `data/sources/` | The official county results files the numbers come from, plus the Secretary of State's certified totals. |
| `data/extracted/` | Each county's results as read from its report, before joining (`_log.txt` lists every check and correction). |

`full_vote_counts_2024.csv` columns:

- `county`, `precinct`: the precinct id used by the map; `precinct_label`: the precinct as printed in the county report
- `office` (`President`, `State Senate`, `State House`) and `district`
- `type`: `candidate`, `writein`, `total_votes` (candidates + write-ins), `overvotes`, `undervotes`,
  `ballots_cast` (ballots with that contest on them), `registered`
- `candidate` and `party` (DEM, REP, LIB, PGP, IND, NAV, CON, WTP, PRO) for candidate rows; `votes`

Lane County prints small counts as "<10", and those cells say `<10` here too. `registered` and `ballots_cast`
appear only where the county report prints them (or, for `ballots_cast`, where they follow from votes + over + under).

The four `full_vote_counts_2026*.csv` files have the same columns, with `office` also `Governor`, `US Senate` and `US House`, and:

- `nominated_by`: every party that nominated the candidate, as on the ballot (e.g. `Democrat, Working Families`);
  `party` is `DEM+REP` for a candidate nominated by both
- `votes_imputed`: for a Lane County `<10` cell whose value follows from the contest total (the only unknown in
  its contest), that value; blank otherwise. Of 227 `<10` cells, 8 (two each in four Lane US Senate contests) cannot be resolved.
- Clackamas County withholds the counts in contests with very few ballots; those cells say `suppressed` (51 cells,
  in 10 contests with 3–93 ballots). Its precinct `115/116` is reported in two parts, told apart by `precinct_label`.
- Lane, Multnomah and Josephine counties do not report `registered`. Tillamook reports only `total_votes` and `registered`
  (no overvotes, undervotes or `ballots_cast`), so its `ballots_cast` in `precincts_2026.csv` is blank. Klamath reports
  overvotes and undervotes but not `ballots_cast` or `registered` by precinct, so its `ballots_cast` is blank too.

## How the numbers were checked

Each county's report came in one of three forms, and each needed a different extraction method:

- **Text PDFs, CSV or XML (18 counties):** parsed directly. Clackamas, Clatsop, Columbia, Deschutes (the county's
  Clear Ballot XML export), Douglas, Hood River, Jackson, Josephine, Klamath, Lane, Linn, Marion, Multnomah (CSV),
  Tillamook, Umatilla, Union, Wasco and Yamhill.
- **Scans read with OCR (3):** Benton, Crook and Washington. The OCR text is in `data/ocr/`. Cells that OCR misread
  were corrected from the page image, from the printed percentage, or from the row arithmetic. Each correction is
  listed in `data/extracted/_log.txt`, and Washington's are in `data/config/washington.json`.
- **Scans transcribed by hand from the page images (15):** Baker, Coos, Curry, Gilliam, Grant, Harney, Jefferson,
  Lake, Lincoln, Malheur, Morrow, Polk, Sherman, Wallowa and Wheeler, in `data/manual/`. Wasco's first page (a signed
  scan) is also transcribed there.

Every precinct row is checked against the arithmetic the reports themselves satisfy:

- candidates + write-ins = total votes
- total votes + overvotes + undervotes = ballots cast

Every column is also checked against the county's printed totals row, wherever the report has one.

As a final check, the per-precinct numbers are summed statewide and compared with the Secretary of State's
certified totals (`npm run check`):

- **203 of 219 candidate totals match exactly**, including Harris and Trump.
- **13 are consistent once Lane's "<10" cells are allowed for.**
- **3 differ, and in each case our sums equal the counties' own certified reports:**
  - SD 5 Anderson: the counties total 42,336; the Secretary of State prints 42,335.
  - HD 20 Chambers: Marion + Polk = 14,938; the Secretary of State prints 14,398 (two digits transposed).
  - HD 25 Bowman: Washington County, which covers the whole district, prints 24,096; the Secretary of State prints 24,798.

The 2026 data is checked the same way against the Secretary of State's certified abstract of votes
(`data/sources/oregon-sos-2026-general-official-results.pdf`, read into `data/official_results_2026.csv`; `npm run check2026`, `scripts/check_official_totals_2026.js`),
which gives every contest's votes by county. The extraction confirms the abstract's TOTALS rows add up; the check then
compares every county figure we hold (US Senate, Governor, US House, State Senate, State House; candidates and
write-ins) and every district total:

- **852 county figures match exactly**, including every county typed in by hand.
- **25 are consistent with counts the county withheld** (Clackamas's suppressed cells, Lane's unresolved "<10" cells).
- **32 differ, each explained:**
  - Jefferson (abstract higher by 1–13): the two precincts the county did not publish (Suttle Lake, Lyle Gap) are in the abstract.
  - Lane (abstract higher by 1, Republican candidates in US Senate, US House 4, Governor, SD 6 and HD 12): one ballot
    more than in the county's precinct report, whose printed totals our data matches (US Senate: 187,696 votes; the abstract's add up to 187,697).
  - Marion (1–2 votes either way, in nine contests): our data matches the county's own Canvass Results Report of Dec 11
    (US Senate: Smith 63,658, Merkley 71,746, Henry 3,048; the abstract prints 63,657, 71,745, 3,047).
- **All 221 district figures** (candidates and write-ins) equal the abstract's, since the build takes them from it. The
  check also lists how the county figures, summed, fall short of or exceed them: in HD 12, 18, 19, 22, 38, 39, 59 and
  SD 6, 10, 11, 19, 24, by exactly the county differences above. That is what the precinct shading leaves out or
  counts differently.

## What the map shows (definitions)

- **Two-party share** means Democrat ÷ (Democrat + Republican). Third-party candidates and write-ins are left out
  of the share, and each tooltip shows how many such votes there were ("Other").
- A candidate's party is their own party (`data/config/candidates.csv`), so a Republican also nominated by the
  Democrats counts as the Republican.
- A House or Senate race is compared with President only if it had **both a Democrat and a Republican**. That
  excludes, for example, HD 16 (a Democrat vs. a Pacific Green), HD 11 (a Republican vs. a nonaffiliated
  candidate) and SD 14 (a Democrat vs. a Libertarian), as well as unopposed races.
- A precinct is colored on the "vs. President" views only if the race and the presidential vote each have
  **at least 50 two-party votes**. Smaller precincts are gray and have a note.
- **District rankings** are vote-weighted over all of a district's precincts. Districts with no Democrat-vs-Republican
  race are listed last in each panel, under a divider, with who ran (unopposed, held both nominations, or the
  third-party opponent) and no figure.
- A precinct's district comes from the official results. The results are split between two districts in 20
  precincts: the precinct is shown with its larger part, and both parts count toward their districts' totals.
- **Drop-off** is the share of presidential two-party voters who did not cast a two-party vote in the
  legislative race (skipped it, or voted third-party or write-in). It uses the same 50-vote minimum. It can be negative where the
  legislative race drew more Democrat+Republican votes than Harris+Trump did.

## 2026 results

The 2026 **Legislature** and **House swing since 2024** tabs use:

- **District totals: the Oregon Secretary of State's certified abstract of votes**
  (`data/sources/oregon-sos-2026-general-official-results.pdf`, read into `data/official_results_2026.csv`). Every
  district's candidate and write-in votes are its official totals, which include the few votes counties withheld or did
  not publish. The candidates must be the same as in the download below; their ballot lines come from it (the
  abstract gives one party letter). Where the county results summed differ (HD 12, 18, 19, 22, 38, 39, 59; SD 6, 10,
  11, 19, 24, by 1–66 votes), the build log lists the change.
- **Certified county precinct results** for Benton, Lane, Marion and Yamhill (`data/full_vote_counts_2026.csv`),
  Clackamas, Multnomah and Washington (`data/full_vote_counts_2026_metro.csv`), Clatsop, Columbia and Tillamook
  (`data/full_vote_counts_2026_coast.csv`), Coos, Curry, Jackson and Josephine
  (`data/full_vote_counts_2026_southwest.csv`), Deschutes, Hood River and Linn
  (`data/full_vote_counts_2026_central.csv`), Klamath (`data/full_vote_counts_2026_klamath.csv`), Polk
  (`data/full_vote_counts_2026_polk.csv`), Jefferson (`data/full_vote_counts_2026_jefferson.csv`), Wasco
  (`data/full_vote_counts_2026_wasco.csv`), Sherman (`data/full_vote_counts_2026_sherman.csv`), Umatilla
  (`data/full_vote_counts_2026_umatilla.csv`), Union (`data/full_vote_counts_2026_union.csv`), Douglas
  (`data/full_vote_counts_2026_douglas.csv`) Harney (`data/full_vote_counts_2026_harney.csv`), Morrow
  (`data/full_vote_counts_2026_morrow.csv`), Grant (`data/full_vote_counts_2026_grant.csv`), Lake
  (`data/full_vote_counts_2026_lake.csv`), Wheeler (`data/full_vote_counts_2026_wheeler.csv`), Gilliam (`data/full_vote_counts_2026_gilliam.csv`), Wallowa
  (`data/full_vote_counts_2026_wallowa.csv`), Lincoln (`data/full_vote_counts_2026_lincoln.csv`), Crook
  (`data/full_vote_counts_2026_crook.csv`) and Malheur (`data/full_vote_counts_2026_malheur.csv`), plus Baker County's county-wide State House total (`data/county_totals_2026.csv`). These shade the map: the precinct counties precinct by precinct,
  Baker with its county-wide figure. The build also sums them by district and contest (so the small part of a
  split precinct, and precincts not on the 2024 map, count in their own district); all 75 districts (HD 1–60; SD 3, 4,
  6, 7, 8, 10, 11, 13, 15, 16, 17, 19, 20, 24, 26) lie entirely inside these counties, and the sums are compared with
  the official totals. Clackamas withheld the counts of a few tiny precincts, so the county sums leave out HD 38, 66
  votes (Clackamas 134, 320 and part 116 of 115/116); HD 39, 50 (Clackamas 100); SD 19, 3 (part 116); SD 24, 9
  (Clackamas 104). The official totals include them.
- **The Oregon Secretary of State's unofficial results download** (`data/sources/oregon-sos-2026-general-legislative-preliminary.csv`,
  as of Nov 7, 2026, 4:34 AM), which gave the totals of districts not yet covered by county results (it has district
  totals only, so a district partly covered could not be part-replaced). Every district is now covered, so it is used
  only to check the candidates and ballot lines.

`npm run build2026` runs `scripts/build_2026_precincts.js` (checks the precinct file and builds the precinct figures)
and then `scripts/build_2026.js` (district totals, swing, and the Senate seat outlines). In the map, a district on the
preliminary totals would carry a "Preliminary" tag in its popup; none does now.

- **Party by ballot line:** the Democrat is the candidate holding the Democratic nomination, the Republican the one
  holding the Republican nomination (several 2026 candidates were cross-nominated, e.g. Roy Kaufmann in HD 18 by the
  Independent, Working Families and Democratic parties). A race counts only if different candidates hold the two lines.
- **Names:** the map shows candidates by surname, as on the 2024 views: the `short_name` in `data/config/candidates.csv`
  for candidates who ran in 2024 (e.g. Jones Isadore, Boshart Davis), the compound surnames listed in
  `scripts/lib/short_name.js` (e.g. Gelser Blouin, Neron Misslin), else the last word of the name.
- **Swing** = 2026 two-party margin minus 2024 two-party margin, in points; positive means toward Democrats.
- **House:** each district is compared with its own 2024 race (38 of 60 districts had Democrat-vs-Republican races both years).
- **Senate:** no swing. Oregon senators serve staggered four-year terms, so none of the 15 seats up in 2026 was on
  the 2024 ballot, and there is no 2024 race to compare them with. The House swing since 2024 tab shows the House only; the
  2026 Legislature tab still shows Senate results and margins.
- Senate seat outlines are drawn from the two House district shapes, with their shared border removed.

### Precinct detail: thirty-five counties

The twenty-three `data/full_vote_counts_2026*.csv` files have precinct results for thirty-five counties (1,293
map precincts). On the two 2026 tabs,
their precincts are shaded one by one over the district fills, with each precinct's State House or State Senate
candidates, margin and (House only) swing in its popup (the Governor and US Senate races in the files are not used). `scripts/build_2026_precincts.js` builds them into
`data/precincts_2026.csv` and the `PREC2026` line in `index.html`.

The county-wide totals in `data/county_totals_2026.csv` (Baker, above) go into `PREC2026.ct`:
on the House tabs all of that county's precincts in the district are shaded with the county figure and highlight
together on hover, and the popup names it a county-wide total (2024 comparison: the same precincts' 2024 House
result, summed). They are not written to `data/precincts_2026.csv`. The build stops if a county has both precinct
results and a county-wide total, or county-wide totals for two districts of one chamber. An unofficial total keeps its
date (`PREC2026.ct.<county>.uo`), and its popup and the legend say it is unofficial.

- **Checks** (the build stops if any fails): candidates + write-ins = total votes in every contest (for `<10` cells,
  the total must be reachable with 0–9 each; a `suppressed` cell can be anything up to the total); total +
  overvotes + undervotes = ballots cast, where all four are reported; every map precinct in those counties has
  results, and each is in the House and Senate district the map puts it in. All 5,328 contests pass.
- **Precinct swing** (House only) compares each precinct with its own 2024 House race. It needs at least 50
  two-party votes in both years, as on the 2024 views.
- **Split precincts:** five Lane precincts (741, 743, 1560, 1784, 1894) and ten Umatilla precincts (103, 106R, 108R,
  115, 120, 123, 124R, 125R, 131, 132) vote in two House districts. As in 2024, the part in the precinct's main
  district (the larger part in every case) is mapped and the other part is left out and noted: 20–143 ballots in Lane,
  3–339 in Umatilla (120's HD 58 part, 339 of its 872 House ballots, is the largest). Both parts count in their
  districts' totals.
- **Klamath** (`data/sources/klamath-2026-general.pdf`) is a printed copy of the county's certified Statement of Votes
  Cast, with no text layer. Its last page notes that the copy "was transcribed by AI and may contain mistakes" (an
  accessibility service's rendering of the county's report), so treat it as less direct than the other counties' files. The
  45 precincts' US Senate, US House, Governor, HD 55 and HD 56 results were typed in from the page images. Every row
  adds up (candidates + write-ins = total votes), every column sums to the report's Total row, and each precinct's
  ballots (total + over + under) agree between US Senate and US House, and between Governor and its State House
  contest; US Senate ballots sum to the county's 29,622 ballots cast. (Governor and State House come to 31 fewer, in 16
  precincts, as printed.) The report does not name parties, so `party` and `nominated_by` come from the same
  candidates in the Deschutes and Jackson files.
- **Polk** (`data/sources/polk-2026-general.pdf`, the county clerk's certified copy) is a scan with no text layer, so the
  16 precincts' US Senate, US House, Governor, SD 10, HD 20, HD 23 and HD 24 results were typed in from the page images,
  with `ballots_cast` from each contest's "Contest Total" and `registered` from the Statistics page. Every row adds up,
  every column sums to the report's Totals row, US Senate and US House contest totals equal each precinct's ballots cast,
  and the legislative contests' totals equal the Governor's (a few ballots fewer than the federal contests, as printed).
  Ballot lines (`nominated_by`) come from the same candidates in the other counties' files; the report's own party
  codes agree.
- **Crook** (`data/sources/crook-2026-general.pdf`, the county's "Statement of Votes Cast by Geography", Official
  Results of Nov 25, 2026, with a signed certification and seal on the last page) covers its 17 precincts, 01–17 (the
  map's 130001–130017), all in HD 59. US Senate, US House, Governor and HD 59 were typed in. Checks: in every contest,
  candidates + write-ins + over- and undervotes equal the contest's ballots cast (federal contests 14,403 in all, state
  contests 14,394: a few voters in precincts 04, 07, 09, 10, 15 and 17 had federal-only ballots), the precincts sum to
  the report's county totals, and they equal the Secretary of State's certified Crook figures in all four contests (HD 59:
  Breese-Iverson 11,022, Jones 3,054, write-ins 24). They replace the county-wide HD 59 row used before (from
  `data/sources/crook-2026-general-hd59.png`). Ballot lines come from the same candidates in the Deschutes file.
- **Lincoln** (`data/sources/lincoln-2026-general.pdf`, the county's "Precinct Summary Results Report", Final
  Official Results of Nov 30, 2026, with the clerk's seal on each precinct; a scan) covers its 32 precincts, 01 Waldport
  to 32 South Toledo (the map's 01–32), all in HD 10. US Senate, US House (CD 4), Governor and HD 10 were typed in from
  the page images. Checks: in every contest, candidates + write-ins + over- and undervotes equal the precinct's ballots
  cast (26,439 in all, the report's total), and the precincts sum to the Secretary of State's certified Lincoln figures
  in all four contests (HD 10: David Gomberg 19,362, write-ins 564). They replace the county-wide HD 10 row used
  before. With Benton and Lane, HD 10 is certified: Gomberg 26,532. He held the Democratic, Republican and Independent
  nominations, so HD 10 has no margin and Lincoln's precincts are gray. His ballot lines come from the Benton file.
- **Baker** (`data/sources/baker-2026-general.pdf`, the county's certified "Summary Results Report", a scan with no
  text layer): only county-wide totals, no precinct results. Its HD 60 contest was typed in from the page image (Spell
  1,827, Owens 6,295, write-ins 15; 8,137 votes + 1 overvote + 245 undervotes = 8,383 ballots, the county's ballots
  cast) into `data/county_totals_2026.csv`. HD 60 also spans Deschutes, Grant, Harney, Lake and
  Malheur. The report's US Senate, US House and Governor totals are not used. Ballot lines come from the
  Secretary of State's download (Spell: Democrat; Owens: Republican).
- **Malheur** (`data/sources/malheur-2026-general.pdf`, the county's precinct abstracts on form SER 900, signed and
  certified by the county clerk on Nov 25, 2026; a scan) covers its 24 precincts, 1 Ontario to 24 Annex/Huntington/Farewell
  Bend (named as on the map), all in HD 60. US Senate, US House, Governor and HD 60 were typed in from the page images.
  The abstracts print no ballots-cast line, so each contest's ballots are its candidates + write-ins + over- and
  undervotes; US Senate and US House agree in every precinct (9,214 in all), as do Governor and HD 60 (9,208: six
  federal-only ballots in precincts 1, 2, 8 and 9). The precincts sum to the Secretary of State's certified Malheur
  figures in all four contests (HD 60: Spell 2,416, Owens 6,563, write-ins 11). They replace the county-wide HD 60 row
  used before (from `data/sources/malheur-2026-general-hd60.png`). Ballot lines as for Baker.
- **Wheeler** (`data/sources/wheeler-2026-general-precincts.pdf`, the county's "Detail Results By Precinct", printed
  Nov 24, 2026, the county's certified result; a scan) covers its three precincts, FOS, MIT and SPR (the map's 1, 3 and 4).
  US Senate, US House, Governor and HD 57 were typed in from the page images. Checks: in every contest, candidates +
  write-ins + over- and undervotes equal the precinct's ballots cast (336, 192, 264; 792 in all, as in the county's
  unofficial report of Nov 12, `data/sources/wheeler-2026-general-unofficial-20261112.pdf`), and the precincts sum to
  the Secretary of State's certified Wheeler figures in all four contests (HD 57: Greg Smith 577, Josiah Dean 161,
  write-ins 5). They replace the county-wide HD 57 row taken from the Nov 12 report. HD 57 had no Democrat, so
  Wheeler's precincts are gray.
- **Gilliam** (`data/sources/gilliam-2026-general-precincts.pdf`, the county's "Detail Results By Precinct", printed
  Nov 24, 2026, with the clerk's signed and sealed Official Abstract of Nov 25, a scan with no text layer) covers its
  three precincts, 1 Arl/Olex, 6 East Condon and 7 West Condon (the map's #1, #6 and #7), with registered voters
  (618, 377, 453). US Senate, US House, Governor and HD 57 were typed in from the page images. Checks: in every
  contest, candidates + write-ins + over- and undervotes equal the precinct's ballots cast (381, 284, 353; 1,018 in
  all), and the precincts sum to the Secretary of State's certified Gilliam figures in all four contests (HD 57: Greg
  Smith 689, Josiah Dean 230, write-ins 9). They replace the county-wide HD 57 row taken from the abstract. HD 57 had
  no Democrat, so Gilliam's precincts are gray.
- **Wallowa** (`data/sources/wallowa-2026-general.pdf`, the county's "Detail Results By Precinct", printed
  Nov 30, 2026, the county's certified result) covers its twelve precincts,
  Enterprise #1–#4, Joseph #5 and #6, Wallowa #7 and #8, Lostine #9, Imnaha #10, Flora #11 and Troy #12 (the map's 1–12).
  US Senate, US House, Governor and HD 58 were typed in by hand. Checks: in every contest, candidates + write-ins +
  over- and undervotes equal the precinct's ballots cast (4,660 in all), and the precincts sum to the Secretary of
  State's certified Wallowa figures in all four contests (HD 58: Brian Campbell 1,328, Bobby Levy 3,204, write-ins 3).
  They replace the county-wide HD 58 row first taken from the abstract (Morrow, Grant and Gilliam were first added the
  same way). Every district is certified; HD 57 (Smith 15,157, Dean 6,113), HD 58 (Levy 21,959, Campbell 8,935) and
  HD 60 (Owens 21,934, Spell 6,049) equal the abstract's district totals. Ballot lines as in the other counties' files.
- **Jefferson** (`data/sources/jefferson-2026-general.pdf`, the county's certified "Detail Results By Precinct") is a
  scan, so its 15 published precincts' US Senate, US House, Governor and State House (HD 59 or HD 57) results were typed
  in from the page images. In every contest candidates + write-ins + over + under = the contest's ballots, and in every
  precinct the US Senate and US House ballots match, as do the Governor and State House ones (East Madras, Camp Sherman,
  Agency Plains and Central count one or two ballots fewer on the state contests, as printed). The report gives no county totals to
  check against. The county did not publish **Suttle Lake** and **Lyle Gap** (ORS 254.400, voter privacy; 15 and 19
  ballots in 2024), so they are not drawn (their votes are in HD 59's official totals); they are listed in
  `data/config/withheld_precincts_2026.csv`. HD 57's ballot
  lines (Greg Smith, Republican; Josiah Dean, Pacific Green) come from the Secretary of State file, the others from the
  same candidates in the other counties' files.
- **Wasco** (`data/sources/wasco-2026-general.pdf`, the county's certified "Statement of Votes Cast, Official Certified
  with Precincts") has a text layer, so its 12 precincts' US Senate, US House, Governor, SD 26, HD 52 and HD 57 results
  were read from the text. Every contest adds up (candidates + write-ins = total; total + over + under = ballots, and
  the over/undervotes match each contest's ballot line), and all 51 precinct sums match the report's "All Precincts"
  totals. HD 57 had no Democrat (Greg Smith, Republican; Josiah Dean, Pacific Green), so precincts 07–12 have no House
  margin. Ballot lines come from the same candidates in the other counties' files.
- **Sherman** (`data/sources/sherman-2026-general.pdf`, the county clerk's certified "Detail Results By Precinct") is a
  scan whose text layer is unusable OCR, so its 5 precincts' (Rufus, Wasco, Moro, Grass Valley, Kent) US Senate, US House,
  Governor and HD 57 results were typed in from the page images. In every contest candidates + write-ins + over + under
  = the contest's Total, which equals the precinct's ballots cast (1,052 in all). The report gives no county totals or
  registration. HD 57 had no Democrat, so Sherman's precincts have no House margin. Ballot lines come from the same
  candidates in the other counties' files.
- **Umatilla** (`data/sources/umatilla-2026-general.pdf`, the county's "Final Official Results" Custom Table Report)
  has a text layer, so its 45 precincts' US Senate, US House, Governor, HD 57 and HD 58 results were read from the
  text, with `ballots_cast` from each contest's "Contest Total" and `registered` from the Statistics page (a split
  precinct's two House contests both carry the whole precinct's registration). The report's "Write-in: Not
  Assigned" column repeats "Write-in Totals" in every row and is not used. Every row adds up (candidates + write-ins =
  total votes; total + over + under = contest total) and every column sums to the report's Totals row (385 checks).
  Governor has 11 fewer ballots than the federal contests county-wide (26,458 vs 26,469), as printed. HD 57 had no
  Democrat, so its precincts have no House margin; HD 58's Bobby Levy ran unopposed in 2024, so its precincts have a
  margin but no swing. Party codes are the report's (its LBT is written LIB, as in the other files); ballot lines come
  from the same candidates in the other counties' files, and for HD 58 from the Secretary of State's download.
- **Union** (`data/sources/union-2026-general.pdf`, the county's "Official Final Results" Precinct Results Report) has
  a text layer, one section per precinct, so its 19 precincts' US Senate, US House, Governor and HD 58 results were
  read from the text, with `registered` from each precinct's Statistics block. Every contest adds up (candidates +
  write-ins = total votes; total + over + under = contest total), the US Senate and US House contest totals equal each
  precinct's ballots cast (12,706 in all), and Governor and HD 58 have the same contest totals in every precinct (19
  fewer ballots county-wide, as printed). The report has no county-wide totals page to check the sums against.
  Precinct ids drop the report's leading zero (`01 LG City` is precinct 1), as in 2024. Party codes and ballot lines
  are as for Umatilla.
- **Douglas** (`data/sources/douglas-2026-general.pdf`, the county's certified "Abstract of Votes") has a text layer,
  one section per precinct (`Precinct 01` to `Precinct 29`, ids as on the map) and an "All Precincts" section. US Senate,
  US House 2 and 4, Governor and HD 1, 2, 4 and 9 were read from the text, `registered` as printed for each contest.
  Every contest adds up (candidates + write-ins = total; total + over + under = ballots), every precinct's contests sum
  to the All Precincts figures, and each precinct's House parts add up to its Governor ballots. Two precincts are split:
  16 (HD 4, 2,621 ballots; HD 1, 2) and 19 (HD 1, 2,043; HD 2, 1). Ballot lines come from the Secretary of State's
  download (Virgle J Osborne, HD 2: Republican and Democrat) and the other counties' files.
- **Harney** (`data/sources/harney-2026-general.pdf`, the county's certified "Official Abstract of Votes", a scan) has one
  page per contest with columns for its three precincts (Pct. 21, 25, 26) and a total. US Senate, US House, Governor and
  HD 60 were typed in from the page images. Checks: every row's precincts add up to its printed TOTAL,
  each precinct has the same ballots in all four contests (1,168, 780 and 1,848), those sum to the 3,796 tallied
  ballots on the county's SEL 904 ballot count report, and Governor's votes equal the printed 3,769. The report gives
  no registered voters by precinct, so there are no `registered` rows. The abstract spells Drazan "Drazen"; the file
  uses Drazan, as everywhere else. HD 60's Mark Owens was unopposed in 2024 (also the Democratic nominee), so Harney's
  precincts have a margin but no swing.
- **Morrow** (`data/sources/morrow-2026-general.pdf`, the county's precinct abstract, signed and certified by the
  County Clerk on Nov 25, 2026, a scan) has one abstract per precinct: 1 Boardman, 2 Irrigon, 3 Lexington, 4 Ione and
  5 Heppner (the map's Heppner/Hardman). US Senate, US House, Governor and HD 57 were typed in from the page images.
  Checks: in every contest, candidates + write-ins + over- and undervotes equal the precinct's printed ballots
  (1,145, 1,280, 341, 352, 971), and the precincts sum to the abstract's Morrow figures in all four contests (HD 57:
  Smith 2,736, Dean 1,059, write-ins 43). HD 57 had no Democrat, so its precincts are gray.
- **Grant** (`data/sources/grant-2026-general.pdf`, the county's "Detail Results By Precinct", each precinct certified by
  the County Clerk on Nov 30, 2026, a scan with a rough OCR layer) covers precincts John Day Valley, Union, North Fork,
  South Fork and Long Creek Valley (the map's John Day and Long Creek for the first and last). US Senate, US House,
  Governor and HD 60 were typed in from the page images. Checks: in every contest, candidates + write-ins + over- and
  undervotes equal the precinct's ballots cast (2,509, 642, 218, 191, 215), and the precincts sum to the abstract's
  Grant figures in all four contests (HD 60: Spell 654, Owens 3,024, write-ins 12). As in Harney, the precincts have
  an HD 60 margin but no swing.
- **Lake** (`data/sources/lake-2026-general-precincts.pdf`, the county's precinct Abstract of Votes, signed and certified
  by the County Clerk on Dec 8, 2026, a scan) covers all 19 map precincts, P-1 to P-21. US Senate, US House, Governor
  and HD 60 were typed in from the page images. The county reported North Warner (P-5) and Valley Falls (P-18) together
  for US Senate, Governor and HD 60, to protect voters' privacy, and apart for US House. The joint contests are filed
  under precinct 18 (`precinct_label` says so), and `data/config/combined_precincts_2026.csv` tells the build to shade
  both precincts with them; their popups say the figures are for both, and the votes count once in the totals.
  Checks: every contest's precincts add up to its printed TOTAL, every precinct has the same ballots in all four
  contests, the joint 84 ballots equal P-5's 47 plus P-18's 37 in the US House, and the county's 3,641 ballots match
  the county-wide figures used before. The precincts sum to the abstract's Lake figures in all four contests (HD 60:
  Spell 529, Owens 3,019, write-ins 5). They replace the county-wide HD 60 row from the county's earlier Detail Results
  (`data/sources/lake-2026-general.pdf`). As in Harney and Grant, the precincts have an HD 60 margin but no swing.
- **Jackson 27** also lists a 0-ballot HD 2 contest next to its HD 56 contest; only HD 56 is shown.
- **Clackamas 115/116** is reported in two parts: part 115 (238 ballots, HD 41) is mapped; part 116 (3 ballots, HD 38 /
  SD 19, counts suppressed) is left out and noted.
- **Not drawn:** Multnomah 4106, 4107 and 4209 are new since 2024 and have no shape on the map. Washington 445 and 454
  were redrawn: 445 had 1 voter in HD 29 in 2024 and has 1,419 ballots in HD 36 in 2026; 454's 2026 results are a
  15-ballot HD 26 piece of what was an HD 30 precinct. Their 2024 shapes do not fit, so they are not shaded. All five
  still count in their district totals.
- Washington 323 (no voters in 2024) is not in the 2026 file.
- Marion 313, 325, 694, 699, 716, 982 and 983 and Clackamas 109, 112, 355 and 374 have no ballots in the files and are gray.
- In the Washington County rows, precincts 381 and 382 have no US House contest, while 384 and 385 each have an
  extra CD 1 contest whose ballot counts match 381 and 382. These look like mislabeled rows. US House is not used
  by the map, so they are left as supplied.
- The source files were supplied as compiled CSVs; the county reports they came from are not in `data/sources/`.

## Map shapes

The precinct and district shapes are stored only inside `index.html` (the `PRECINCTS`, `DISTRICTS` and
`SENATE_DISTRICTS` lines). The boundary files they were originally built from were not kept, so the shapes cannot
be rebuilt from this repo. `SENATE_DISTRICTS` has no shapes for SD 21 and SD 23 (both on the 2024 ballot, both
uncontested), so `scripts/build_2026.js` outlines them from their two House districts as it does the 2026 seats
(`LEG2026.sd24Shapes`), and the 2024 Senate views draw those outlines. Yamhill precinct 11 (Gaston Area) was missing and was added
from the county precinct file in `data/geo/` by `scripts/add_geometry.js`.

The HD 57 and HD 58 outlines were redrawn in Umatilla County: the original outline put all of Umatilla in HD 58,
but 16 of its precincts (101–105, 108C, 108R, 119, 120, 126–131, 133: Hermiston, Umatilla, Helix and part of
Milton-Freewater) vote in HD 57 in both 2024 and 2026. The area of those precincts was moved from the HD 58 outline to
HD 57 (a one-off polygon union and difference on the precinct shapes; slivers under about 0.15 km² dropped, and a 6 m-wide leftover of the old border along the
Morrow–Umatilla county line cut out). The new
border follows precinct lines, so the ten precincts split between the two districts (103, 108R, 120, 131 in HD 57;
106R, 115, 123, 124R, 125R, 132 in HD 58) sit wholly on the side of their larger part. A detached piece of precinct
131 inside precinct 123 is a small HD 57 island.

## Known gaps

- Washington 323 and Marion 716 are precincts on the map with no voters; no county report lists them.
- Washington 451's ballots had no State House contest in the county's report, so the precinct has no House figure.
- HD 32's 2024–26 swing compares parties, not people: Cyrus Javadi was the Republican nominee in 2024 and is the
  Democratic nominee in 2026, so the district's (and its precincts') swing toward Democrats partly reflects his switch.
- Lane County's "<10" cells make its third-party and write-in totals minimums ("at least …").
- 2026 precinct results cover only Benton, Clackamas, Clatsop, Columbia, Coos, Crook, Curry, Deschutes, Douglas, Gilliam, Grant, Harney, Hood River, Jackson,
  Jefferson, Josephine, Klamath, Lake, Lane, Lincoln, Linn, Malheur, Marion, Morrow, Multnomah, Polk, Sherman, Tillamook, Umatilla, Union, Wallowa, Wasco, Washington,
  Wheeler and Yamhill counties; Baker has one county-wide House total, shown on all its precincts. The precinct
  shading leaves out the 3–66 votes per district Clackamas withheld (HD 38, 39; SD 19, 24) and Jefferson County's two
  unpublished precincts (Suttle Lake, Lyle Gap), and follows Lane's and Marion's own reports, which differ from the
  Secretary of State's abstract by one or two votes in a few contests (see the check above). District totals are the
  abstract's and include all of these.

## Corrections to the previous version of the data

Rebuilding everything from the county reports fixed these errors in the earlier hand-assembled data:

- **HD 21:** the Democrat is Virginia **Stapleton**; the old data said "Appleton".
- **Washington 317:** Harris had 77 votes; the old data said 1.
- **Washington 443:** the HD 31 counts were Gutierrez 0, Edwards 11.
- **Klamath, HD 55:** the old House numbers were copies of the Senate race. They are now the real certified
  counts, which change 22 precincts.
- **Third-party votes:** the old "Republican" House figures in three-way races (HD 31, HD 33) included
  Libertarian votes. They are now split into Republican and other.
- **SD 14:** Katy Brumbelow was shown as the Republican but ran as a Libertarian.
- **Washington 444–456:** 13 precincts that had no presidential data before now have it.
- **Umatilla:** 16 precincts are now assigned to HD 57, as in the official results, instead of HD 58.

## Rebuilding

Requires Node.js 18+ (no npm packages) and Poppler's `pdftotext` for the text PDFs. If `pdftotext` is not on your
PATH, set `PDFTOTEXT` to its full path.

```
npm run all        # extract -> combine -> check against the certified totals -> build the map
npm run extract    # scripts/extract_all.js: every county report -> data/extracted/<county>.csv
npm run combine    # scripts/combine.js: -> data/full_vote_counts_2024.csv
npm run check      # scripts/check_official_totals.js: compare statewide sums with the Secretary of State
npm run build      # scripts/build_map.js: -> data/split_ticket_data.csv and the data inside index.html
npm run build2026 # scripts/build_2026_precincts.js, then scripts/build_2026.js: the 2026 files and map data
```

OCR is not needed to rebuild: its output is committed. `scripts/ocr.sh` shows how it was made (Poppler + Tesseract 5).

Code layout: `scripts/extract/` has one parser per report format; `scripts/lib/` has CSV helpers, the candidate
table lookup and precinct-id matching; `data/config/` has the candidate table, precinct aliases and the per-page
layouts of the OCR'd reports.

## Sources

- Clackamas, Marion, Yamhill, Lane, Multnomah, Benton, Polk and Washington: official results downloaded from
  each county.
- The other 28 counties: the counties' own results documents as archived by OpenElections
  (github.com/openelections/openelections-sources-or, `2024/general`). Deschutes is its Clear Ballot XML export.
- Statewide certified totals: Oregon Secretary of State, *2024 General Election* abstract (Oregon Blue Book).
- 2026: the counties' certified reports (listed above), and the Oregon Secretary of State's *November 3, 2026, General
  Election Abstract of Votes* (`data/sources/oregon-sos-2026-general-official-results.pdf`) for the check.
