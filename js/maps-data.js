// The permission register for every official and open map. A layer is drawn only when `reuse` is true; tests enforce that.
// status: open = shown here; view = official viewer only; ask = permission needed; part = partly shown; none = nothing found; old = shown but dated
const D = '2026-12-27';
export const STATUS = { open: ['Shown here', 'good'], part: ['Partly shown', 'warn'], old: ['Shown, but dated', 'warn'], view: ['View on the official site', ''], ask: ['Permission needed', 'warn'], none: ['Nothing usable found', 'bad'] };
export const KINDS = [['zone', 'Master plans and zoning'], ['lake', 'Lakes, full tank level and buffers'], ['flood', 'Floods'], ['plot', 'Survey plots and boundaries'], ['env', 'Forest, coast and protected areas'], ['water', 'Water seen from space'], ['land', 'Ground height'], ['pic', 'Satellite pictures'], ['cover', 'Built-up land']];
const m = (id, kind, st, name, authority, url, status, o = {}) => ({ id, kind, st, name, authority, url, status, reuse: false, commercial: 'Not stated', licence: 'Not stated', crs: 'Not stated', date: '', precision: 'Not stated', note: '', checked: D, ...o });
const ALL = ['TG', 'AP', 'KA', 'TN', 'MH', 'KL', 'PY'];
export const MAPS = [
  m('hmda-mp', 'zone', ['TG'], 'HMDA Master Plan 2031', 'Hyderabad Metropolitan Development Authority', 'https://www.hmda.gov.in/master-planning-2031/', 'ask', { licence: 'All rights reserved by HMDA', commercial: 'No permission given', date: 'Notified 24 January 2013', note: 'About 30 sheets by mandal, plus older plans that still govern some areas. Zoning can differ between them, so ask HMDA which plan covers the plot.' }),
  m('ap-mp', 'zone', ['AP'], 'Capital region and town plans', 'APCRDA and local urban authorities', 'https://crda.ap.gov.in/', 'view', { note: 'Standard address, not opened by us.' }),
  m('bda-mp', 'zone', ['KA'], 'Bengaluru Revised Master Plan 2015', 'Bangalore Development Authority', 'https://bdabangalore.org/', 'view', { note: 'Still in force. The 2031 plan was cancelled in 2022, so ignore maps that show it. Standard address, not opened by us.' }),
  m('cmda-mp', 'zone', ['TN'], 'Chennai Second Master Plan', 'CMDA', 'https://www.cmdachennai.gov.in/', 'view', { date: '2006 to 2026', note: 'A third plan is expected in 2027. Ask which rules apply on the day you buy. Standard address, not opened by us.' }),
  m('mh-dp', 'zone', ['MH'], 'City development plans', 'Municipal corporations, PMRDA, MMRDA and CIDCO', 'https://dtp.maharashtra.gov.in/', 'view', { note: 'Each authority publishes its own plan. Standard address, not opened by us.' }),
  m('kl-tp', 'zone', ['KL'], 'Town planning maps', 'Kerala Town and Country Planning Department', 'https://gis.townplanning.kerala.gov.in/tcp/', 'view', { note: 'Indicative zoning only. Not opened by us.' }),
  m('py-tp', 'zone', ['PY'], 'Development plans', 'Puducherry Town and Country Planning', 'https://tcpd.py.gov.in/master-plans', 'view', { note: 'Not opened by us.' }),
  m('hmda-lake', 'lake', ['TG'], 'Lake notifications', 'HMDA Lake Protection Committee', 'https://www.hmda.gov.in/lake-protection-committee/', 'ask', { licence: 'All rights reserved by HMDA', commercial: 'No permission given', note: 'Separate PDF maps for each lake. Many are preliminary, so the line can still move.' }),
  m('go111', 'lake', ['TG'], 'Osman Sagar and Himayat Sagar limits (GO 111)', 'Telangana government', 'https://www.hmda.gov.in/', 'part', { reuse: true, licence: 'A public rule, drawn by us as a circle', commercial: 'Yes', precision: 'A 12 km circle, not the notified village list', note: 'Shown as a warning on six places, never as a boundary.' }),
  m('lake-other', 'lake', ['AP', 'KA', 'TN', 'MH', 'KL', 'PY'], 'Lake and river limits', 'Irrigation and revenue departments', '#portals', 'none', { note: 'No open map found. Ask the irrigation or revenue office for a written report on the survey number.' }),
  m('bhuvan-flood', 'flood', ['AP'], 'Flood hazard zones, 1998 to 2019', 'NRSC, ISRO Bhuvan', 'https://bhuvan-app1.nrsc.gov.in/disaster/usrtasks/flood_hz/flood_hz.php', 'view', { licence: 'NRSC terms: data stays its property, linking is allowed', commercial: 'Not granted', date: '1998 to 2019', note: 'Of our seven areas, only Andhra Pradesh is listed. The site says flash floods and small floods may be missing.' }),
  m('flood-other', 'flood', ['TG', 'KA', 'TN', 'MH', 'KL', 'PY'], 'Flood hazard zones', 'State disaster management authorities', 'https://bhuvan.nrsc.gov.in/', 'none', { note: 'The national flood hazard page does not list this state. Ask the revenue office and neighbours about 2018, 2020 and later floods.' }),
  m('tgrac', 'plot', ['TG'], 'Bhu Bharati survey layers', 'Telangana Remote Sensing Applications Centre', 'https://tgrac.telangana.gov.in/arcgis/rest/services/Bhubarathi_Folder/Bhubarathi/MapServer', 'ask', { note: 'The server did not answer when we tried on 27 December 2026. No reuse terms were found, so nothing is drawn. An open address is not permission.' }),
  m('meebhoomi', 'plot', ['AP'], 'Village maps', 'MeeBhoomi', 'https://meebhoomi.ap.gov.in/', 'view'), m('bhoomi', 'plot', ['KA'], 'Survey documents', 'Karnataka Bhoomi', 'https://landrecords.karnataka.gov.in/', 'view'), m('tn-fmb', 'plot', ['TN'], 'Field measurement sketches', 'Tamil Nadu e-services', 'https://eservices.tn.gov.in/', 'view'), m('mh-map', 'plot', ['MH'], 'Village and plot maps', 'Mahabhumi', 'https://bhulekh.mahabhumi.gov.in/', 'view'),
  m('kl-survey', 'plot', ['KL'], 'Digital survey maps', 'Ente Bhoomi', 'https://survey.entebhoomi.kerala.gov.in/portal/', 'view', { note: 'Only villages where the new survey is finished. Not opened by us.' }), m('py-survey', 'plot', ['PY'], 'Certified sketches and village maps', 'Directorate of Survey and Land Records', 'https://revenue.py.gov.in/dos.html', 'view', { note: 'Not opened by us.' }),
  m('env', 'env', ALL, 'Forest, coastal zone and protected area maps', 'State forest departments and coastal authorities', '#portals', 'none', { note: 'No map with clear reuse terms was found. Near the sea or a forest, ask for the official map before anything else.' }),
  m('jrc', 'water', ALL, 'Where water has been seen, 1984 to 2024', 'European Commission Joint Research Centre and Google', 'https://global-surface-water.appspot.com/download', 'open', { reuse: true, licence: 'Copernicus, free without restriction of use', commercial: 'Yes', crs: 'EPSG:3857', date: '1984 to 2024', precision: '30 m', note: 'It shows water, not the legal lake line. A dry patch can still lie inside a full tank level.' }),
  m('height', 'land', ALL, 'Ground height', 'Terrain Tiles on AWS: SRTM, GMTED and others', 'https://registry.opendata.aws/terrain-tiles/', 'open', { reuse: true, licence: 'Open data with credit', commercial: 'Yes', crs: 'EPSG:3857', date: 'Mostly 2000', precision: 'About 30 m across, several metres in height', note: 'Good for spotting low ground. Useless for a building plan.' }),
  m('landsat', 'pic', ALL, 'Landsat pictures, 1990 to 2015', 'U.S. Geological Survey', 'https://www.usgs.gov/landsat-missions/landsat-data-access', 'open', { reuse: true, licence: 'Public domain', commercial: 'Yes', crs: 'EPSG:3857', date: 'Each picture shows its own date', precision: '30 m' }),
  m('s2', 'pic', ALL, 'Sentinel-2 pictures, 2016 to now', 'European Union, Copernicus', 'https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice', 'open', { reuse: true, licence: 'Free for any use, with credit', commercial: 'Yes', crs: 'EPSG:3857', date: 'Each picture shows its own date', precision: '10 m' }),
  m('eox16', 'pic', ALL, 'Background satellite map, 2016', 'EOX, from Copernicus data', 'https://s2maps.eu/', 'old', { reuse: true, licence: 'CC BY 4.0', commercial: 'Yes', crs: 'EPSG:3857', date: '2016', precision: '10 m', note: 'The 2018 to 2025 editions are for non-commercial use only, so version 0.6 removed them.' }),
  m('lulc', 'cover', ALL, 'Yearly land cover, 2017 to 2025', 'Impact Observatory, Esri and Microsoft', 'https://registry.opendata.aws/io-lulc/', 'open', { reuse: true, licence: 'CC BY 4.0', commercial: 'Yes', crs: 'UTM', date: '2017 to 2025', precision: '10 m. Its makers report over 75% accuracy', note: 'A computer judged each dot. It can mistake bare soil or rock for buildings.' })
];
export const canDraw = id => { const x = MAPS.find(q => q.id === id); return !!x && x.reuse && ['open', 'part', 'old'].includes(x.status); };
export const problems = L => L.flatMap(x => [!STATUS[x.status] && `${x.id}: unknown status`, !KINDS.some(k => k[0] === x.kind) && `${x.id}: unknown kind`, ['open', 'part', 'old'].includes(x.status) && !x.reuse && `${x.id}: shown without permission`, x.reuse && /not stated/i.test(x.licence) && `${x.id}: no licence recorded`, !/^(https:|#)/.test(x.url) && `${x.id}: bad address`, !x.st.length && `${x.id}: no state`].filter(Boolean));
export const letter = (x, who, today) => `Date: ${today}

To
${x.authority}

Subject: Permission to reuse ${x.name}

Dear Sir or Madam,

I run Bhoomi Intelligence, a free website that helps people check land before they buy it. I would like to show your ${x.name.toLowerCase().startsWith('hmda') ? x.name : x.name.charAt(0).toLowerCase() + x.name.slice(1)} on it, so that buyers see your official record and not a copy from a broker.

Please tell me:
1. May I show this map on a public website, with your name and a link to your site?
2. May I convert it to a web map format without changing the lines?
3. Does the permission still hold if the website later earns money?
4. Which file is the current legal version, and what date and coordinate system does it use?
5. Is there a file such as Shapefile, KML or GeoTIFF, or a map service address?

I will show each map with its date, your name and a notice that only your certified copy is valid. I will remove it whenever you ask.

I would be grateful for a written reply.

Yours faithfully,
${who || '[Your name]'}
[Your address and phone number]
https://erasmus-creator.github.io/Land/`;
