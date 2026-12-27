# Bhoomi Intelligence

Land research and due diligence for Telangana, Andhra Pradesh, Karnataka, Tamil Nadu and Maharashtra. This is Phase 1 of the project brief, with location scoring, comparison, the rotation calculator and reports brought forward from Phase 2.

## Run it

```
npm start          # serves http://localhost:8080 (needs Python 3)
npm test           # 43 unit tests, no packages to install
```

There is no build step, server, database, API key or paid service. Any static host works.

## Put it online for free

**GitHub Pages:** push this folder to a public repository. In Settings, Pages, set the source to "GitHub Actions". The included workflow tests and publishes on every push to `main`.

**Cloudflare Pages:** connect the repository, leave the build command empty and set the output folder to `/`.

Your own copy also gets the street and satellite basemaps. The preview hosted on claude.ai cannot load outside map tiles.

## What works

| Area | Included |
| --- | --- |
| Map | State picker; search 45,000 localities, PIN codes, coordinates and long Google Maps links; pins, boundaries, area, distance, layers, share links, GeoJSON and KML |
| Home | Growth and price matrix, places to research first, dated events, auctions, watchlist, your land and warnings. Panels can be hidden |
| Auctions | Reported HMDA and BDA rounds, with starting prices and results kept apart |
| Then and now | Two satellite years side by side, 2016 to 2025 |
| Data status | Freshness, coverage by state, every source, automatic record checks |
| Alpha Radar | Ranks 109 locations or scans every village within 200 km; growth map, project impact zones, scenarios with a chance simulation, price ceiling, budget finder, hold or rotate, history cases, fixed-question analyst, reports |
| Investment Navigator | Works back from money, target and years to the growth needed; matches places by budget; links to listing sites; checks ads you paste in for cost, price, gaps and risks; compares up to ten; tests splitting or re-investing the money; saves searches and exports a report |
| Infrastructure | 40 projects in five states, with stage, status, caution, date and sources |
| Prices | 12 reported government prices (none yet for Andhra Pradesh or Tamil Nadu), asking and government values side by side, sales you collect with middle value and trend, unit converter |
| Score | 8 weighted factors, evidence coverage, legal veto |
| Calculators | Hold or rotate, IRR and XIRR, stamp duty for each state |
| My land | 20-point checklist with steps for each state, court cases, ratings, printable report, backup |
| Law guide | 25 answers with sources, "Can I buy it?" check |
| Portals | 27 official sites |

## Known limits

- Status and price records come mostly from press and industry sites. Each is labelled.
- Five portal addresses came from the brief, and four RERA addresses are standard ones. None of these were opened and checked.
- Outside the Hyderabad region, main roads come from Natural Earth. They are generalised and many are missing, so scores there are rougher and cannot be compared across states.
- Many project pins outside Hyderabad mark the nearest town. The app says so.
- ORR and highway lines are simplified and can be off by a kilometre or more on curves.
- The RRR and Ratan Tata Road lines join named towns. They are not alignments.
- Locality points are post offices, so some villages are missing or misplaced.
- Score weights are untested, in both the main score and Alpha Radar. No backtest is possible without registered sale prices.
- Alpha Radar uses government values for 33 places near Hyderabad only. It has no satellite, sales-count or live news data.
- Investment Navigator bundles no advertisements and fetches none, because listing sites publish no reuse permission. Asking prices cover 37 places and are not sale prices. No live monitoring.
- GO 111 is flagged by mandal and by distance to the two lakes, not by the official village list.
- Not built: survey parcels, zoning, FTL and flood layers, metro distances, satellite change detection, document reading, accounts, news, auctions feed, Indian languages.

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
  js/store.js                     saved land and downloads
data/                        map layers and localities
db/schema.sql                PostGIS schema for the later server version
docs/                        architecture, API, data sources and licences
tests/                       unit tests and a browser test
```

Not legal, financial or valuation advice.

## Optional: weekly source check

Free on GitHub. It tests every record and source link each Monday and writes `data/status.json`, which the Data status page shows. It does not change prices or project records.

Folders that start with a dot are skipped by drag and drop, so add it by hand once:

1. In the repository choose **Add file**, then **Create new file**.
2. Name it `.github/workflows/weekly-check.yml`.
3. Paste in the contents of `.github/workflows/weekly-check.yml` from the download, then commit.
4. If the push step fails, open **Settings, Actions, General** and allow workflows to read and write.

Satellite pictures from 2018 onward are CC BY-NC-SA 4.0. Remove them, or buy a licence from EOX, before charging for this site.
