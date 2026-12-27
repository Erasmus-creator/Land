# Architecture and plan

## Feasibility

| Part of the brief | Verdict |
| --- | --- |
| Maps, drawing, calculators, checklist, portals, law guide | Built, no running cost |
| Street and satellite basemaps | Built for self-hosted copies |
| Master plan, FTL and flood overlays | Permission needed. Register, letters and private overlay are built |
| Survey parcels and ownership | Manual lookup on state portals. No open API found |
| Registered sale prices | No bulk source found. Collect by hand from certified copies |
| Litigation search | Manual. eCourts uses a CAPTCHA, which must not be bypassed |
| Satellite change | Built. The browser reads yearly land cover and dated pictures directly |
| Document reading and AI answers | Feasible locally; needs a consent step and private storage |

## Now

A static site. The browser loads open data files and does all the arithmetic. Saved land stays on the device.

The brief suggested Next.js, FastAPI and Supabase. Phase 1 has no shared data, accounts or server work, so those would add upkeep and nothing a user could see. The calculation modules have no framework ties and can move into Next.js unchanged.

## When to add a server

Add PostGIS and FastAPI when you need one of: accounts across devices, private document upload, shared price records, or scheduled data jobs. `db/schema.sql` is ready for that step.

## Geospatial data

- Storage and exchange: GeoJSON, WGS 84 (EPSG:4326). Area: spherical polygon formula. Lengths: haversine.
- `tools/build_geo.py` simplifies boundaries, orders road points and removes localities that fall outside their state, more than 20 km from their PIN's median, or outside their district.
- Later: vector tiles (PMTiles) for parcels and zoning; H3 cells for price and growth surfaces.

## Planned API (not built)

| Method and path | Returns |
| --- | --- |
| `GET /v1/places?q=&state=` | Matching localities |
| `GET /v1/projects?stage=&bbox=` | Projects with sources and history |
| `GET /v1/prices?bbox=&type=&from=` | Price observations, never mixed across types |
| `POST /v1/score` | Score, coverage, veto reasons for a point and weights |
| `GET /v1/layers/{name}/{z}/{x}/{y}` | Vector tiles |
| `GET, POST, PATCH, DELETE /v1/me/parcels` | Private parcels (signed in) |
| `POST /v1/me/parcels/{id}/documents` | Private upload |

Every record returns `source_url`, `published_on`, `retrieved_on`, `verification` and `licence`.

## Tests

- Alpha Radar runs in the browser: a hexagon grid picks one post office per area, so no server or database is needed. `db/schema.sql` has no radar tables yet; add them with the server phase.
- Investment Navigator also runs in the browser. Saved ads use the same private store as parcels, with an `ad` part, and never count as parcels until legal checks are started. Automated listing feeds need written permission or a licensed API first.
- `npm test`: units, area, link parsing, exports, IRR, tax, break-even, veto rules and content checks. It reproduces the 76.3 score and the rotation example in the brief.
- `python tests/e2e.py`: clicks every control in Chrome at three screen sizes.

## Next phases

1. **Evidence:** open each official portal, confirm addresses, replace press sources with gazette notices, add HMDA lake notifications by survey number.
2. **Layers:** zoning and FTL for one mandal as a pilot, with stated alignment error.
3. **Server:** accounts, documents, price records.
4. **Reach:** Hindi, Kannada, Tamil, Marathi and Malayalam; detailed roads and more projects outside Telangana.
