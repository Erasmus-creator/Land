# Adding a map

Open **Official maps** on the site first. It lists each official map, who owns it and whether this site may show it.

**Being able to open a map is not permission to copy it.** Never put a file in this public repository until the owner has agreed in writing or its licence allows reuse. For your own research, load a map on your device instead. Nothing is uploaded.

## Look at a map privately

- **GeoJSON or KML:** Official maps, "Your own map layers".
- **Picture of a plan, north at the top:** Official maps, "Lay a map sheet over the map". Type the four edges. It disappears when you close the page.

## Line up a scanned plan properly with QGIS

QGIS is free. Get it from qgis.org.

1. Open QGIS. In the Browser panel, under XYZ Tiles, open OpenStreetMap.
2. Open **Layer, Georeferencer** and load the scan.
3. Add at least 10 control points spread over the whole sheet. Use road crossings, rail crossings and tank bund corners that have not moved. Click each on the scan, then choose **From Map Canvas** and click the same spot.
4. In Transformation Settings choose **Polynomial 2** for a paper scan or **Linear** for a clean digital map. Set the target to EPSG:3857.
5. Read the residuals. Delete and redo points that are far off. Write down the mean error in metres.
6. Keep 5 other crossings aside. After the run, measure how far off they are. That number is the honest accuracy.
7. Trace the zones you need as polygons. Give each one `name`, `zone`, `plan`, `sheet`, `date`, `source` and `error_m`.
8. Export as GeoJSON in EPSG:4326. Load it on the Official maps page.

A line that is 40 m out can put a plot on the wrong side of a buffer. A traced map helps you ask better questions. The planning authority's certificate decides.

## Publish a layer after permission arrives

1. Save the letter somewhere private. Do not commit it.
2. Put the GeoJSON in `data/`.
3. In `js/maps-data.js`, change that map's status and add the licence or letter reference, the date and the measured accuracy. The tests refuse a map marked as shown without a licence and date.
4. Load it in `js/map.js` beside the other layers.
5. Run `npm test`.
