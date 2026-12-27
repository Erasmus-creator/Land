# Bhoomi Intelligence

Land research and due diligence for Telangana, Andhra Pradesh, Karnataka, Tamil Nadu, Maharashtra, Kerala and Puducherry. In English, with menus, buttons and checks in Telugu. Version 0.6.

## Run it

```
npm start          # serves http://localhost:8080 (needs Python 3)
npm test           # unit tests, no packages to install
```

There is no build step, server, database, API key or paid service. Any static host works.

## Put it online for free

**GitHub Pages:** push this folder to a public repository. In Settings, Pages, set the source to "GitHub Actions". The included workflow tests and publishes on every push to `main`.

**Cloudflare Pages:** connect the repository, leave the build command empty and set the output folder to `/`.

Your own copy also gets street maps, satellite pictures and the water and height checks. The preview on claude.ai cannot load outside files.

**If you start charging people:** GitHub Pages is not meant for running a commercial business site. Cloudflare Pages has a free plan that takes the same folder. Read its current terms first.

## What works

| Area | Included |
| --- | --- |
| Map | State picker; search 45,000 localities, PIN codes, coordinates and long Google Maps links; pins, boundaries, area, distance, layers, share links, GeoJSON and KML |
| Home | Growth and price matrix, places to research first, dated events, auctions, watchlist, your land and warnings. Panels can be hidden |
| Auctions | Reported HMDA and BDA rounds, with starting prices and results kept apart |
| Then and now | Dated satellite pictures side by side, 1990 to the newest clear one. Counts how much land was built up in 2017, 2021 and 2025 |
| Water and height | Where satellites have seen water since 1984, and whether a spot is lower than the land around it. Not a legal limit |
| Official maps | 26 maps with owner, licence and status. Writes a permission letter. Loads your own maps privately |
| Historical lab | Tests the score against later building growth. Takes registered sale prices from a CSV file |
| Data updates | What changed in the records, and what the weekly check found |
| Data status | Freshness, coverage by state, every source, automatic record checks |
| Alpha Radar | Ranks 131 locations or scans every village within 200 km; growth map, project impact zones, scenarios with a chance simulation, price ceiling, budget finder, hold or rotate, history cases, fixed-question analyst, reports |
| Investment Navigator | Works back from money, target and years to the growth needed; matches places by budget; links to listing sites; checks ads you paste in for cost, price, gaps and risks; compares up to ten; tests splitting or re-investing the money; saves searches and exports a report |
| Infrastructure | 50 projects in six states and Puducherry, with stage, status, caution, date and sources |
| Prices | 12 reported government prices (none yet for Andhra Pradesh or Tamil Nadu), asking and government values side by side, sales you collect with middle value and trend, unit converter |
| Score | 8 weighted factors, evidence coverage, legal veto |
| Calculators | Hold or rotate, IRR and XIRR, stamp duty for each state |
| My land | 20-point checklist with steps for each state, court cases, ratings, printable report, backup |
| Law guide | 29 answers with sources, "Can I buy it?" check |
| Portals | Official sites for each state |

## Known limits, and where each stands

| Limit | Status |
| --- | --- |
| Zoning, lake limits, flood zones and survey plots are not drawn | **Waiting on permission.** No official map found here allows reuse. The Official maps page has the letters. See `docs/MAPS.md` |
| Scores have no price test | **Needs data.** Registered sale prices must be collected by hand. The lab needs at least 20 places |
| Scores against building growth | **Tested, weak.** Over 101 places the roads and rail score had a rank link of 0.15 (2017 to 2021) and 0.28 (2021 to 2024). Being near many people did better. No weight was changed |
| Satellite pictures with a non-commercial licence | **Fixed.** Replaced by Landsat and Sentinel-2 |
| Picture service slows after about 60 pictures in a few minutes | **Remains.** Wait and try again |
| Kerala and Puducherry | **Partly done.** Places, projects, law and duty. No government values or auctions |
| Mahe and Yanam outlines | **Remains.** Missing from the open data, so matched by distance |
| Telugu | **Partly done.** Menus, buttons, checks and labels. Legal answers, project notes and reports stay in English. A native speaker should review the wording |
| Prices, status and law | Mostly press and industry sources. Each is labelled. Nothing is updated without a person |
| Roads outside Hyderabad | Generalised, and many are missing. Scores cannot be compared across states |
| RRR and Ratan Tata Road | Lines join named towns. They are not alignments |
| Places in the search | Post offices, so some villages are missing or misplaced |
| GO 111 | Flagged by mandal and distance, not by the official village list |
| Not built | Accounts, document reading, live news, automatic listing or auction feeds |

## Keeping it current

Edit `js/content.js`. Every project, price, portal and answer carries its source there. Change `CHECKED` only after re-reading the sources. Rebuild map data with `tools/build_geo.py`.

## Layout

```
index.html  css/  js/        the app
  js/geo.js finance.js score.js   tested calculation modules
  js/content.js                   sourced records
  js/radar.js                     tested Alpha Radar engine
  js/radar-data.js                its evidence: government values, history, dates
  js/radar-ui.js                  its pages
  js/desk.js, desk-data.js, desk-ui.js   home, auctions, satellite, prices, portfolio, data checks
  js/nav.js                       tested Investment Navigator engine: goal, match, ad reader, deal, splits, cycles
  js/nav-data.js                  asking prices with sources, site links, seller questions
  js/nav-ui.js                    its pages
  js/sat.js                       satellite pictures, land cover, water and height
  js/lab.js, lab-ui.js            backtest, CSV import, and the lab, maps, satellite and updates pages
  js/maps-data.js                 the map permission register
  js/i18n.js, te.js               Telugu
  js/store.js                     saved land and downloads
data/                        map layers and localities
db/schema.sql                PostGIS schema for the later server version
docs/                        architecture, data licences, adding maps
tools/                       weekly check and map-data builder
tests/                       unit tests and a browser test
```

Not legal, financial or valuation advice.

## Weekly check

Free on GitHub. Each Monday it tests every record, opens each source page and notes which ones carry new wording. Then it opens an issue listing the pages to read. **It never changes a price, a project or a law answer.** You read the page and decide.

It skips pages that ask robots to stay out, and pages that need a login.

Set it up once. Folders that start with a dot are skipped by drag and drop, so add this file by hand:

1. Choose **Add file**, then **Create new file**.
2. Name it `.github/workflows/weekly-check.yml`.
3. Paste in the contents of that file from the download, then commit.
4. Open **Settings, Actions, General**. Under Workflow permissions choose **Read and write**.
5. Open **Actions, Weekly source check, Run workflow** to try it. The first run only records what each page says now. Changes show from the second run.

**If a run goes wrong:** the script stops before saving when a record is broken or most pages fail. To undo a saved run, open its commit and press **Revert**.
