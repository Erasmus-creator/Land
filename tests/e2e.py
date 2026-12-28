"""Browser test. Needs: pip install playwright, and the app on http://localhost:8123"""
import json,os,re,sys
from playwright.sync_api import sync_playwright
U='http://localhost:8123/'; shots=sys.argv[1] if len(sys.argv)>1 else None; errs=[]; n=0
def ok(c,m):
    global n; n+=1
    if not c: errs.append(m); print('FAIL',m)
with sync_playwright() as p:
    exe=os.environ.get('CHROME'); b=p.chromium.launch(executable_path=exe) if exe else p.chromium.launch()
    c=b.new_context(viewport={'width':1360,'height':860},accept_downloads=True); pg=c.new_page()
    pg.on('pageerror',lambda e:errs.append('page error '+str(e)))
    nav=lambda t:(pg.click('#nav >> text='+t),pg.wait_for_timeout(120))
    snap=lambda k: shots and pg.screenshot(path=f'{shots}/{k}.png')
    pg.goto(U+'#map'); pg.wait_for_selector('.states button'); ok(pg.locator('.states button').count()==7,'seven areas'); snap('overview'); pg.click('.states >> text=Telangana'); pg.wait_for_selector('.rank li'); ok(pg.locator('.rank li').count()==41,'41 Telangana locations'); snap('map')
    pg.wait_for_timeout(700)
    # search: locality, PIN, coordinates, Google link, short link
    def find(q): pg.fill('#q',q); pg.wait_for_timeout(80); return pg.locator('#hits').inner_text()
    ok('Mokila' in find('mokila'),'search name'); pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); ok('Mokila' in pg.inner_text('#panel h2'),'enter selects'); snap('panel')
    ok('501203' in find('501203'),'search PIN'); ok('coordinates' in find('https://maps.app.goo.gl/x'),'short link message'); ok('No match' in find('zzzzqq'),'no match')
    find('https://www.google.com/maps/@17.10,78.30,14z'); pg.keyboard.press('Enter'); ok('17.10000, 78.30000' in pg.inner_text('#panel'),'google link'); ok('Ranga Reddy' in pg.inner_text('#panel'),'district found')
    find('Vikarabad'); pg.keyboard.press('Enter')
    find('28.61, 77.21'); pg.keyboard.press('Enter'); ok('Outside the covered' in pg.inner_text('#panel'),'outside coverage')
    find('Mahabalipuram'); pg.keyboard.press('Enter'); ok('Tamil Nadu' in pg.inner_text('#panel'),'coast point placed')
    find('Baramati'); pg.keyboard.press('Enter'); ok('Maharashtra' in pg.inner_text('#panel') and 'NaN' not in pg.inner_text('#panel'),'any village in Maharashtra')
    find('17.4367, 78.1745'); pg.keyboard.press('Enter')
    # map click, pin, measure, polygon
    bx=pg.locator('#canvas').bounding_box(); at=lambda x,y:(pg.mouse.click(bx['x']+x,bx['y']+y),pg.wait_for_timeout(60))
    at(300,500); ok('Selected point' in pg.inner_text('#panel h2'),'map click')
    pg.click('#tools >> text=Drop pin'); at(320,480); ok('New pin' in pg.inner_text('#panel h2'),'pin')
    pg.click('#tools >> text=Measure'); at(300,300); at(400,300); ok('km' in pg.inner_text('#drawout') or ' m' in pg.inner_text('#drawout'),'measure'); pg.click('#draw >> text=Cancel')
    pg.click('#tools >> text=Draw boundary'); at(300,300); at(420,300); at(300,400); at(420,400); ok('cross' in pg.inner_text('#drawout'),'crossing warned'); pg.click('#draw >> text=Undo point'); pg.click('#draw >> text=Undo point'); at(420,400); at(300,400); ok('acres' in pg.inner_text('#drawout'),'area shown'); snap('draw')
    pg.click('#draw >> text=Finish'); ok('acres' in pg.inner_text('#panel'),'area in panel'); pg.click('#panel >> text=Save to My land'); ok('(1)' in pg.inner_text('#nav'),'nav count')
    # layers
    pg.click('#layers summary'); k=pg.locator('#layerlist input[type=checkbox]').count(); ok(k==13,f'layers {k}')
    for i in range(k): 
        pg.click(f'#ly{i}'); pg.click(f'#ly{i}')
    pg.check('#ly7'); snap('layers'); pg.uncheck('#ly7'); pg.click('#layers summary')
    # my land
    pg.click('#panel >> text=Open due diligence'); pg.wait_for_selector('#f-name'); 
    pg.fill('#f-name','Test <b>plot</b>'); pg.keyboard.press('Tab'); ok('Test <b>plot</b>' in pg.locator('#f-name').input_value(),'name escaped')
    pg.fill('#f-survey','123/A'); pg.keyboard.press('Tab'); pg.fill('#f-price','25000000'); pg.keyboard.press('Tab')
    e=pg.input_value('#f-extent'); pg.fill('#f-extent','1'); pg.keyboard.press('Tab'); ok('Extent mismatch' in pg.inner_text('#view'),'mismatch flagged'); pg.fill('#f-extent',e); pg.keyboard.press('Tab')
    pg.select_option('#c-deed','verified'); ok('1 of 20' in pg.inner_text('#view .big'),'progress'); pg.select_option('#c-court','litigation'); ok('Vetoed' in pg.inner_text('#view .verdict'),'veto'); pg.fill('#n-deed','Doc 12/2020'); pg.keyboard.press('Tab')
    pg.fill('#k-court','Ranga Reddy'); pg.fill('#k-no','OS 1/2024'); pg.click('text=Add case'); ok('No evidence yet' in pg.inner_text('#view'),'case'); snap('land')
    for t,x in [('Download report','.html'),('GeoJSON','.geojson'),('KML','.kml'),('Back up all','.json')]:
        with pg.expect_download() as d: pg.click(f'#view >> text="{t}"')
        ok(d.value.suggested_filename.endswith(x),t); d.value.save_as('/tmp/dl'+x)
    r=open('/tmp/dl.html').read(); ok('123/A' in r and 'Doc 12/2020' in r and '<b>plot' not in r and 'undefined' not in r and 'NaN' not in r,'report content')
    ok(json.load(open('/tmp/dl.geojson'))['features'][0]['geometry']['type']=='Polygon','geojson polygon')
    pg.fill('#r-jobs','70'); pg.keyboard.press('Tab'); ok(pg.input_value('#r-jobs')=='70','rating')
    pg.reload(); pg.wait_for_selector('#f-name'); ok(pg.input_value('#f-survey')=='123/A','persists after reload')
    pg.click('#view >> text=Delete >> nth=0'); pg.click('text=Press again to delete'); ok('Nothing saved' in pg.inner_text('#view'),'delete')
    with pg.expect_file_chooser() as fc: pg.click('text=Restore a backup')
    fc.value.set_files('/tmp/dl.json'); pg.wait_for_selector('#f-name'); ok(pg.input_value('#f-survey')=='123/A','restore')
    # compare
    nav('Compare'); ok(pg.locator('.cmp thead th').count()==4,'3 defaults'); pg.select_option('#addcmp',label='Kokapet'); ok(pg.locator('.cmp thead th').count()==5,'add compare'); snap('compare')
    for f in ['jobs','value','momentum','exit','env']: pg.fill(f'[data-rate={f}] >> nth=0','90'); pg.keyboard.press('Tab')
    ok('Held at watchlist' in pg.inner_text('.cmp') or 'Watchlist' in pg.inner_text('.cmp'),'held without legal checks')
    pg.fill('#w-infra','50'); pg.keyboard.press('Tab'); pg.click('text=Reset weights'); ok(pg.input_value('#w-infra')=='20','reset weights'); pg.click('.cmp >> text=Remove >> nth=0'); ok(pg.locator('.cmp thead th').count()==4,'remove')
    with pg.expect_download() as d: pg.click('text=Download CSV')
    # infrastructure, prices
    nav('Infrastructure'); ok(pg.locator('.item').count()==17,f"projects {pg.locator('.item').count()}"); snap('infra'); pg.select_option('#pf','Airport'); ok(pg.locator('.item').count()==3,'filter'); pg.select_option('#pf',''); pg.click('.item >> text=Show on map >> nth=0'); ok(pg.is_visible('#canvas'),'show on map')
    nav('Prices'); ok('1,000' not in '' and '4,840' in pg.inner_text('#cu-out'),'converter'); pg.fill('#cu-v','2'); ok('9,680' in pg.inner_text('#cu-out'),'converter live'); snap('prices')
    # calculators
    nav('Calculators'); 
    for k,v in dict(ltcg=0).items(): pg.fill(f'#rotation-{k}',str(v))
    ok('₹63,04,312' in pg.inner_text('#cout') and '₹79,29,293' in pg.inner_text('#cout'),'brief figures'); pg.fill('#rotation-ltcg','12.5'); snap('calc'); pg.fill('#rotation-years1','0'); ok('above zero' in pg.inner_text('#cout'),'guard')
    pg.click('text=Investment return'); ok('IRR' in pg.inner_text('#cout') and 'NaN' not in pg.inner_text('#cout'),'returns'); snap('returns'); pg.click('text=Reset figures'); pg.click('[role=tab] >> text=Stamp duty'); ok('₹3,75,000' in pg.inner_text('#cout'),'duty'); pg.select_option('#duty-area','gp'); ok('2%' in pg.inner_text('#cout'),'gp'); pg.select_option('#duty-st','TN'); ok('₹5,50,000' in pg.inner_text('#cout'),'TN duty'); pg.select_option('#duty-st','MH'); ok('₹3,80,000' in pg.inner_text('#cout'),'MH duty'); snap('duty')
    # law
    nav('Law guide'); ok(pg.locator('details.q').count()==20,'20 Telangana answers'); pg.select_option('#who','nri'); ok('No.' in pg.inner_text('#buyout'),'nri farm'); pg.click('text=Read why'); ok(pg.locator('details.q[open]').count()==1,'read why'); snap('law'); pg.fill('#lawq','lake'); ok(0<pg.locator('details.q').count()<6,'law search')
    nav('Portals'); ok(pg.locator('#view td a').count()==13,'portals'); snap('portals'); nav('Method'); snap('method')
    want=dict(AP=(18,7),KA=(15,6),TN=(15,8),MH=(20,7),KL=(16,6),PY=(6,4))
    for st,(nl,np) in want.items():
        nav('Map'); pg.select_option('#st',st); pg.wait_for_timeout(300); ok(pg.locator('.rank li').count()==nl,f"{st} locations {pg.locator('.rank li').count()}"); ok('NaN' not in pg.inner_text('#panel') and 'undefined' not in pg.inner_text('#panel'),st+' panel'); snap('map-'+st)
        pg.click('.rank button >> nth=0'); pg.wait_for_timeout(100); t=pg.inner_text('#panel'); ok('Straight-line' in t and 'NaN' not in t and 'undefined' not in t,st+' location'); snap('loc-'+st)
        nav('Compare'); ok('NaN' not in pg.inner_text('#view'),st+' compare'); nav('Infrastructure'); ok(pg.locator('.item').count()==np,f"{st} projects {pg.locator('.item').count()}")
        nav('Prices'); ok('undefined' not in pg.inner_text('#view'),st+' prices'); snap('prices-'+st)
        nav('Law guide'); ok('Telangana' not in ' '.join(pg.locator('details.q summary').all_inner_texts()),st+' law filter'); snap('law-'+st)
        nav('Portals'); ok('Bhu Bharati' not in pg.inner_text('#view'),st+' portals')
    pg.select_option('#st','TG'); nav('Alpha Radar'); pg.wait_for_selector('.alpha li'); snap('radar'); bad=lambda: any(w in pg.inner_text('#view') for w in ('NaN','undefined','Infinity'))
    ok(pg.locator('.alpha li').count()==15,'15 shown'); pg.click('[data-act=rmore]'); ok(pg.locator('.alpha li').count()>15,'show more')
    for l in ('future','exec','cheap','early','jobs','demand'): pg.select_option('#rs-list',l); ok(pg.locator('.alpha li').count()>0 and not bad(),'list '+l)
    ok('Moinabad' not in pg.inner_text('#view') or 'LEGAL VERIFICATION REQUIRED' in pg.inner_text('#view'),'restriction gate'); pg.select_option('#rs-list','score'); pg.select_option('#rs-kind','scan'); pg.wait_for_selector('#rs-ref'); ok(int(pg.inner_text('.stats b >> nth=0'))>400,'scanner areas')
    for bd in ('25-50','150-200','0-200','0-100'): pg.select_option('#rs-band',bd); ok(not bad(),'band '+bd)
    pg.select_option('#rs-fresh','1'); ok(pg.locator('.alpha li').count()>5,'overlooked'); pg.click('[data-act=rcsv]'); pg.wait_for_timeout(150)
    pg.click('.alpha button >> nth=0'); pg.wait_for_selector('text=What would prove this wrong'); ok(not bad(),'report'); snap('report'); pg.fill('#rr-liquidity','60'); pg.keyboard.press('Tab'); pg.wait_for_timeout(150); ok('65%' in pg.inner_text('.stats'),'rating counts'); pg.click('[data-act=rprint]'); pg.click('[data-act=rback]')
    pg.click('[data-act=rmap]'); pg.wait_for_timeout(500); ok('Growth map' in pg.inner_text('#panel'),'growth map'); snap('growth'); pg.mouse.click(620,470); pg.wait_for_timeout(300); ok('Alpha Radar' in pg.inner_text('#panel'),'click area'); pg.click('[data-act=ropen]'); ok('research score' in pg.inner_text('#view'),'open from map'); pg.click('[data-act=rshow]'); pg.click('[data-act=clear]'); pg.click('[data-act=roff]'); ok('Growth map' not in pg.inner_text('#panel'),'turned off')
    nav('Alpha Radar'); pg.click('.tabs [data-v=impact]'); pg.select_option('#rs-pr','nimz'); ok('Zaheerabad' in pg.inner_text('#view') and not bad(),'impact'); snap('impact'); pg.click('[data-act=rrings]'); pg.wait_for_timeout(300); ok(pg.locator('.p-ring').count()==3,'rings'); snap('rings'); nav('Alpha Radar')
    pg.click('.tabs [data-v=money]'); t=pg.inner_text('#rmoney'); ok('₹23,14,815' in t and '₹31,10,918' in t and '₹71,89,463' in t and '₹1,43,32,723' in t,'matches the brief'); pg.fill('#money-capital','0'); ok('Enter your capital' in pg.inner_text('#rmoney'),'guard'); pg.fill('#money-capital','2500000'); pg.fill('#ceil-target','20'); ok('less than today' in pg.inner_text('#rceil'),'ceiling')
    pg.click('.tabs [data-v=find]'); ok(pg.locator('#rfind tbody tr').count()>0,'finder'); pg.select_option('#find-land','farm'); pg.fill('#find-extent','1'); pg.select_option('#find-unit','acre'); pg.wait_for_timeout(200); ok(not bad(),'farm'); snap('finder'); pg.select_option('#find-who','nri'); pg.wait_for_timeout(150); ok('No.' in pg.inner_text('#rfind'),'NRI stopped')
    pg.click('.tabs [data-v=time]'); pg.fill('#h-paid','2000000'); pg.fill('#h-bought','2020-01-01'); pg.fill('#h-worth','4000000'); pg.wait_for_timeout(150); ok('new land must grow' in pg.inner_text('#rrot') and not bad(),'rotation'); pg.click('[data-act=rthesis]'); ok('Nothing has changed' in pg.inner_text('#view'),'thesis'); snap('rotate')
    pg.click('.tabs [data-v=past]'); ok(pg.locator('svg.hist circle').count()==4,'history'); snap('history')
    pg.click('.tabs [data-v=ask]')
    for q,w in (('Compare Shadnagar, Kadthal and Yacharam','Evidence'),('Is Bhongir overpriced?','government values'),('Which villages could benefit from the Regional Ring Road?','Nearest'),('land under ₹20 lakh near Hyderabad','₹20.00 lakh'),('What could invalidate Kandukur?','wrong'),('exit liquidity','no data'),('documents before buying','deed'),('early accumulation','Early stage'),('industrial expansion','industrial'),('ten-year thesis','planning'),('who won the cricket','don’t have')): pg.fill('#askq',q); pg.keyboard.press('Enter'); pg.wait_for_timeout(120); ok(w in pg.inner_text('#answer') and not bad(),'ask '+q)
    pg.click('.tabs [data-v=trust]'); ok('Stayed in the top' in pg.inner_text('#view') and not bad(),'trust'); pg.fill('#rw-jobs','30'); pg.keyboard.press('Tab'); pg.click('[data-act=rresetw]'); snap('trust')
    for st in ('AP','KA','TN','MH',''):
        pg.select_option('#st',st); pg.click('.tabs [data-v=rank]')
        for tb in ('rank','impact','find','past','trust'): pg.click(f'.tabs [data-v={tb}]'); pg.wait_for_timeout(60); ok(not bad(),f'{st} {tb}')
    nav('Law guide'); pg.select_option('#buyst','MH'); ok('farmer' in pg.inner_text('#buyout'),'MH farm rule'); pg.click('text=Read why'); ok('Maharashtra' in pg.inner_text('details.q[open] summary'),'MH answer opens')
    pg.select_option('#st',''); nav('Infrastructure'); snap('infra-all'); nav('Compare')
    pg.goto(U+'#at-17d43670-78d17450-z13'); pg.reload(); pg.wait_for_timeout(500); ok('Shared location' in pg.inner_text('#panel'),'share link opens')
    # online basemaps, with stand-in tiles
    px=__import__('base64').b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaPhfDwAE/wH9BYmZ5QAAAABJRU5ErkJggg==')
    c3=b.new_context(viewport={'width':1040,'height':900}); q=c3.new_page()
    for h in ('openstreetmap.org','eox.at','opentopomap.org'): q.route(f'**/*{h}/**',lambda r:r.fulfill(body=px,content_type='image/png'))
    q.goto(U+'#map'); q.wait_for_selector('#bases input',state='attached'); q.click('#layers summary')
    for i in (1,2,3,4):
        q.check(f'#bases input >> nth={i}'); q.wait_for_timeout(300); ok((q.locator('.leaflet-tile').count()>0 or i==3) and all(q.evaluate(f'getComputedStyle(document.querySelector("path.{k}")).fill')=='none' for k in ('di','st')),f'basemap {i} visible')
    q.check('#bases input >> nth=0'); ok(q.evaluate('getComputedStyle(document.querySelector("path.st")).fill')!='none','plain map filled'); q.click('#layers summary')
    m=q.locator('#tools button >> nth=2').bounding_box(); l=q.locator('#layers').bounding_box(); ok(m['x']+m['width']<=l['x'] or m['y']>=l['y']+l['height'],'Measure not covered'); c3.close()
    # home, auctions, satellite, data, prices, portfolio, watchlist
    c4=b.new_context(viewport={'width':1360,'height':900},accept_downloads=True); g=c4.new_page(); g.on('pageerror',lambda e:errs.append('page error '+str(e))); seen=[]
    g.route('**/*eox.at/**',lambda r:(seen.append(r.request.url),r.fulfill(body=px,content_type='image/png')))
    W=lambda:g.inner_text('#view'); cl=lambda k:ok(not any(w in W() for w in ('NaN','undefined','Infinity','null')),'clean '+k); hop=lambda k:(g.click(f'#nav a[href="#{k}"]'),g.wait_for_timeout(200))
    g.goto(U); g.wait_for_selector('.states.wide button'); g.click('text=See all states together'); ok('5 ' not in '' and g.locator('.pan').count()>=6,'home, all states'); cl('home all'); g.select_option('#st','MH'); cl('home mh'); g.select_option('#st','TG'); g.wait_for_timeout(200); cl('home'); ok(g.locator('.mx .pt').count()>8,'matrix drawn'); ok('Sources disagree' in W() or 'sources disagree' in W(),'conflict warning')
    if shots: g.screenshot(path=f'{shots}/home.png')
    g.click('.pick summary'); g.uncheck('[data-panel=soon]'); ok(g.locator('.p-soon').count()==0,'panel hidden'); g.check('[data-panel=soon]'); ok(g.locator('.p-soon').count()==1,'panel back')
    g.click('.mx .pt >> nth=0'); g.wait_for_selector('#view .head'); ok('Back to Alpha Radar' in W(),'matrix opens a report')
    hop('map'); g.click('.rank li button >> nth=0'); g.click('#panel .star'); ok('Watching' in g.inner_text('#panel'),'watch'); ok('post offices' in g.inner_text('#panel'),'radius'); a0=g.inner_text('#panel'); g.select_option('#rad','50'); ok(g.inner_text('#panel')!=a0,'radius changes')
    for t in ['score','price','sure','limit']:
        g.select_option('#tone',t); g.wait_for_timeout(80); ok(len(set(g.evaluate("[...document.querySelectorAll('path.c-loc')].map(e=>e.style.fill)")))>1 and g.locator('#tonelg').is_visible(),'map colour '+t)
    if shots: g.screenshot(path=f'{shots}/tone.png')
    g.select_option('#tone','heat'); g.wait_for_timeout(600); ok('Growth map' in g.inner_text('#panel'),'growth map from the map'); g.select_option('#tone',''); ok(g.evaluate("[...document.querySelectorAll('path.c-loc')].every(e=>!e.style.fill)") and 'Growth map' not in g.inner_text('#panel h2'),'plain again')
    hop('home'); ok('No change since' in W(),'watchlist on home')
    hop('auctions'); cl('auctions'); ok('Held, result not found yet' in W() and '55,000' in W() and '49,737' in W(),'auctions'); g.select_option('#st','TN'); cl('auctions tn'); g.select_option('#st','TG')
    if shots: g.screenshot(path=f'{shots}/auctions.png')
    # satellite, land cover, water: outside services replaced by stand-ins
    def stac(r):
        q=json.loads(r.request.post_data); y=q['datetime'][:4]; seen.append(q['collections'][0]+' '+q['datetime']); d=q['datetime'].split('/')[1]
        r.fulfill(json={'features':[{'id':'SCENE_'+y,'properties':{'datetime':d+'T05:00:00Z','eo:cloud_cover':1,'platform':'x'}}]},headers={'access-control-allow-origin':'*'})
    fails=[0]
    def crop(r):
        seen.append(r.request.url)
        if fails[0]: return r.fulfill(status=403,body='')
        r.fulfill(body=px,content_type='image/png',headers={'access-control-allow-origin':'*'})
    def tif(r):
        f=open('/tmp/lc'+re.search(r'/lc(\d{4})/',r.request.url).group(1)+'.tif','rb').read(); m=re.match(r'bytes=(\d+)-(\d+)',r.request.headers.get('range','')); a,z=(int(m[1]),min(int(m[2]),len(f)-1)) if m else (0,len(f)-1)
        r.fulfill(status=206 if m else 200,body=f[a:z+1],headers={'content-range':f'bytes {a}-{z}/{len(f)}','accept-ranges':'bytes','access-control-allow-origin':'*','access-control-expose-headers':'*'})
    import io; from PIL import Image
    def png(c):
        o=io.BytesIO(); Image.new('RGBA',(256,256),c).save(o,'PNG'); return o.getvalue()
    g.route('**/api/stac/v1/search',stac); g.route('**/api/data/v1/item/bbox/**',crop); g.route('**/lulctimeseries.blob.core.windows.net/**',tif); wet=[(255,0,0,51)]
    g.route('**/water-world/**',lambda r:r.fulfill(body=png(wet[0]),content_type='image/png',headers={'access-control-allow-origin':'*'})); g.route('**/elevation-tiles-prod/**',lambda r:r.fulfill(body=png((130,95,0,255)),content_type='image/png',headers={'access-control-allow-origin':'*'}))
    hop('satellite'); g.wait_for_timeout(1200); ok(any(x.startswith('sentinel-2-l2a 2015-12') for x in seen) and sum('/item/bbox/' in x for x in seen)==2,'one picture for each side'); ok(g.locator('#satbox img').count()==2 and not g.locator('#satmsg').is_visible() and '2016' in g.inner_text('#satl'),'pictures and dates shown'); x0=g.evaluate("document.querySelector('.leaflet-sr-pane').style.clip"); g.evaluate("()=>{const e=document.querySelector('#satslide');e.value=20;e.dispatchEvent(new Event('input',{bubbles:true}))}"); ok(g.evaluate("document.querySelector('.leaflet-sr-pane').style.clip")!=x0,'slider moves'); g.select_option('#sat-a','2000'); g.wait_for_timeout(900); ok(any(x.startswith('landsat-c2-l2 1999') for x in seen),'old years use Landsat')
    if shots: g.screenshot(path=f'{shots}/satellite.png')
    g.click('[data-act=lcrun]'); g.wait_for_selector('#lcout .big',timeout=15000); t=g.inner_text('#lcout'); ok('Built-up' in t and '%' in t and 'NaN' not in t and 'wrong' not in t,'land counted '+t[:60])
    fails[0]=1; g.select_option('#sat-b','2022'); g.wait_for_timeout(900); ok('did not arrive' in g.inner_text('#satmsg'),'busy service explained'); fails[0]=0; g.click('[data-act=satload]'); g.wait_for_timeout(900); ok(not g.locator('#satmsg').is_visible(),'try again works')
    hop('map'); g.click('.rank li button >> nth=0') if g.locator('.rank li button').count() else None; g.click('#panel [data-act=ground]'); g.wait_for_selector('#ground .chk',timeout=15000); t=g.inner_text('#ground'); ok('Potential overlap identified' in t and '20%' in t and 'Official verification required' in t and '607' in t,'water and height'); 
    if shots: g.locator('#ground').scroll_into_view_if_needed(); g.screenshot(path=f'{shots}/ground.png')
    hop('maps'); cl('maps'); ok('Permission needed' in W() and g.locator('.mapr').count()>=10,'map register'); g.click('[data-act=askmap][data-v=hmda-mp]'); ok('Hyderabad Metropolitan' in g.input_value('#lettx'),'letter'); 
    with g.expect_download() as d: g.click('[data-act=saveletter]')
    g.fill('#ly-name','My <b>plan</b>'); g.fill('#ly-url','http://a.example/x'); g.check('#ly-ok'); g.click('#layf button'); ok(g.evaluate("JSON.parse(localStorage['bhoomi-v1']).layers.length")==0,'insecure address refused'); g.route('**/maps.example/**',lambda r:(seen.append(r.request.url),r.fulfill(body=px,content_type='image/png'))); g.fill('#ly-url','https://maps.example/arcgis/rest/services/A/MapServer'); g.fill('#ly-layers','0,2'); g.click('#layf button'); g.wait_for_timeout(200); ok('My <b>plan</b>' in W(),'private map listed'); hop('map'); g.wait_for_timeout(400); ok(any('maps.example' in x and '/export?bbox=' in x and 'show:0%2C2' in x for x in seen),'private map drawn'); hop('maps'); g.click('[data-act=dellayer]'); ok(g.locator('[data-act=dellayer]').count()==0,'private map removed')
    open('/tmp/s.png','wb').write(png((200,100,50,255))); g.set_input_files('#sh-file','/tmp/s.png'); [g.fill('#sh-'+k,v) for k,v in dict(n='17.5',s='17.3',w='78.1',e='78.4').items()]; g.click('#sheetf button'); g.wait_for_timeout(300); ok(g.locator('#canvas img.leaflet-image-layer').count()==1,'sheet laid over the map')
    g.select_option('#st',''); hop('maps'); ok(g.locator('.cmp tbody tr').count()==9,'coverage table'); cl('maps all'); g.select_option('#st','TG')
    hop('lab'); g.wait_for_selector('text=Good roads and rail',timeout=20000); cl('lab'); ok('A weak link' in W() and 'could be luck' in W() and 'You have 0' in W(),'test result shown'); 
    if shots: g.screenshot(path=f'{shots}/lab.png')
    open('/tmp/pr.csv','w').write('place,land,evidence,price,size,unit,date,note\nMokila,Plot,Registered sale deed,5500000,200,sq yd,2024-05-14,<img src=x>\nAtlantis,Plot,Asking price,1,1,sq yd,2024-05-14,\n')
    with g.expect_file_chooser() as fc: g.click('[data-act=pricein]')
    fc.value.set_files('/tmp/pr.csv'); g.wait_for_selector('#priceout .note'); ok('1 added' in g.inner_text('#priceout') and 'Row 3' in g.inner_text('#priceout'),'price import'); g.evaluate("(()=>{const s=JSON.parse(localStorage['bhoomi-v1']);s.comps=[];localStorage['bhoomi-v1']=JSON.stringify(s)})()"); g.reload(); g.wait_for_selector('.cmp, .stack')
    g.select_option('#st','KL'); g.wait_for_timeout(300); cl('lab kl'); g.select_option('#st','TG'); hop('updates'); g.wait_for_selector('text=Ten projects added'); cl('updates'); ok('not switched on' in W(),'weekly check state')
    g.route('**/data/status.json',lambda r:r.fulfill(json={'date':'2026-12-28','checked':170,'failed':[{'url':'https://bhubharati.telangana.gov.in/','why':'TypeError'},{'url':'https://not-used.example/','why':'404'}],'changed':[{'url':'https://y.example/','name':'A <i>page</i><b>','used':'Projects','lines':3}]})); g.reload(); g.wait_for_selector('text=A <i>page</i>'); g.click('summary:has-text("Show them")'); ok('28 Dec 2026' in W() and '<b>' in W() and 'Could not connect' in W() and 'TypeError' not in W() and 'not-used' not in W(),'weekly result shown safely')
    g.unroute('**/data/status.json')
    # Telugu
    g.click('#lang'); g.wait_for_selector('html[lang=te]'); g.wait_for_selector('#nav a'); g.wait_for_timeout(500); ok('హోమ్' in g.inner_text('#nav') and 'English' in g.inner_text('#lang'),'Telugu menu'); g.fill('#q','కోకా'); g.wait_for_timeout(100); ok('Kokapet' in g.inner_text('#hits') or 'కోకాపేట' in g.inner_text('#hits'),'Telugu search'); g.keyboard.press('Enter'); g.wait_for_timeout(200); ok('కోకాపేట' in g.inner_text('#panel h2'),'Telugu place name')
    for v in ['home','map','radar','navigator','infrastructure','prices','auctions','maps','lab','law','compare','calculators','land','portals','data','updates','method']:
        g.goto(U+'#'+v); g.wait_for_timeout(250); ok(g.evaluate("document.querySelector('#view').hidden||document.querySelector('#view').scrollWidth<=document.querySelector('#view').clientWidth+1"),'Telugu overflow '+v)
        if shots: g.screenshot(path=f'{shots}/te-{v}.png')
    g.goto(U+'#land'); g.click('#lang'); g.wait_for_selector('html[lang=en]'); g.wait_for_selector('#nav a'); ok('Home' in g.inner_text('#nav') and 'హోమ్' not in g.inner_text('#nav'),'back to English')
    hop('prices'); cl('prices'); ok(g.locator('.rng>div').count()>15,'price ranges')
    if shots: g.screenshot(path=f'{shots}/prices.png')
    for i,(p,d) in enumerate([('2000000','2026-03-01'),('2400000','2026-05-01'),('2600000','2026-08-01')]):
        g.select_option('#cp-place','loc-kadthal'); g.fill('#cp-price',p); g.fill('#cp-size','200'); g.fill('#cp-date',d); g.fill('#cp-ref','<b>x</b>'); g.click('text=Add sale'); g.wait_for_timeout(80); ok(('12,000' in W() and 'Middle of 3' in W())==(i==2),f'comparables {i}')
    hop('navigator'); g.click('.tabs [data-v=find]'); g.fill('#adtext','200 sq yd plot Kadthal ₹30 lakh'); g.click('text=Read it'); g.click('text=Save to shortlist'); g.wait_for_selector('.flags'); ok('25% above' in W(),'ad checked against real sales')
    hop('land'); ok('Nothing saved' in W(),'empty land'); hop('map'); g.click('.rank li button >> nth=0'); g.click('#panel >> text=Save to My land'); hop('land'); g.fill('#f-paid','1000000'); g.keyboard.press('Tab'); g.fill('#f-bought','2020-12-27'); g.keyboard.press('Tab'); g.fill('#f-worth','2000000'); g.keyboard.press('Tab'); ok('Your portfolio' in W() and '10.00 lakh' in W() and 'What your money depends on' in W(),'portfolio'); cl('portfolio')
    if shots: g.screenshot(path=f'{shots}/portfolio.png')
    open('/tmp/g.geojson','w').write('{"type":"Polygon","coordinates":[[[78.4,17.0],[78.41,17.0],[78.41,17.01],[78.4,17.0]]]}')
    with g.expect_file_chooser() as fc: g.click('text=Import GeoJSON or KML')
    fc.value.set_files('/tmp/g.geojson'); g.wait_for_timeout(200); ok('(2)' in g.inner_text('#nav'),'GeoJSON import')
    with g.expect_download() as d: g.click('#view >> text="Back up all"')
    d.value.save_as('/tmp/b2.json'); bk=json.load(open('/tmp/b2.json')); ok(len(bk['comps'])==3 and len(bk['watch'])==1,'backup has sales and watchlist')
    g.evaluate('localStorage.clear()'); g.goto(U+'?r#land'); g.wait_for_selector('text=Restore a backup')
    with g.expect_file_chooser() as fc: g.click('text=Restore a backup')
    fc.value.set_files('/tmp/b2.json'); g.wait_for_selector('#f-name'); ok(g.evaluate("(()=>{const s=JSON.parse(localStorage['bhoomi-v1']);return s.comps.length+s.watch.length})()")==4,'restore all')
    hop('data'); cl('data'); ok('All pass' in W() and 'Not switched on' in W(),'data checks'); g.fill('#srcq','deccan'); ok(0<g.locator('#view table >> nth=1').locator('tbody tr').count()<40,'source search')
    if shots: g.screenshot(path=f'{shots}/data.png')
    g.select_option('#st','TG'); hop('radar'); g.click('.tabs [data-v=impact]'); g.wait_for_timeout(150); s0=W(); g.select_option('#rs-how','d2'); ok('80%' in W() and W()!=s0,'stress test'); g.click('.tabs [data-v=matrix]'); ok(g.locator('.mx .pt').count()>8,'matrix tab'); g.select_option('#st',''); g.click('.tabs [data-v=rank]'); ok('ranked on its own' in W(),'states kept apart'); g.click('.alpha li button >> nth=7'); nm=W()[:60]; ok('Back to Alpha' in nm,'grouped row opens')
    for t in ('light','dark','auto'): g.click('#theme'); ok(t in g.inner_text('#theme'),'theme '+t)
    g.click('.slim'); ok(g.locator('#nav').bounding_box()['width']<70,'menu shrinks'); g.click('nav .slim'); g.set_viewport_size({'width':390,'height':800}); g.wait_for_timeout(350); ok(not g.locator('#nav a >> nth=0').is_visible(),'menu hidden on phone'); g.click('#menu'); g.wait_for_timeout(300); ok(g.locator('#nav a >> nth=0').is_visible(),'menu opens'); g.click('#nav a[href="#prices"]'); g.wait_for_timeout(300); ok(not g.locator('#nav a >> nth=0').is_visible() and 'Prices' in W(),'menu closes'); h1=g.locator('header h1 a').bounding_box(); s1=g.locator('#st').bounding_box(); ok(h1['x']+h1['width']<=s1['x']+1,'title clear of the state menu'); c4.close()
    # investment navigator
    N0=pg.inner_text('#nav'); P0=pg.evaluate('JSON.parse(localStorage["bhoomi-v1"]).sites.filter(s=>!s.deleted).length')
    pg.goto(U+'#map'); pg.reload(); pg.wait_for_selector('#nav a'); pg.select_option('#st','TG'); nav('Investment Navigator'); pg.wait_for_selector('#nout .stats'); T=lambda k:(pg.click(f'.tabs [data-v={k}]'),pg.wait_for_timeout(150)); V=lambda:pg.inner_text('#view'); clean=lambda k:ok(not any(w in V() for w in ('NaN','undefined','Infinity','null')),'nav clean '+k)
    t=V(); ok(all(w in t for w in ('23,14,815','14.87%','91,77,423')),'brief example'); clean('goal')
    pg.fill('#goal-years','15'); ok('9.68%' in pg.inner_text('#nout .stats'),'live recalculation'); pg.select_option('#goal-tkind','multiple'); pg.fill('#goal-tmult','2'); pg.fill('#goal-years','10'); ok('7.18%' in pg.inner_text('#nout .stats'),'multiple target'); pg.click('text=Loan, savings'); pg.fill('#goal-loan','1000000'); ok('Loan payment' in V(),'loan'); pg.fill('#goal-capital','0'); ok('above zero' in V(),'bad input'); pg.click('text=Reset figures'); ok('23,14,815' in V(),'reset')
    T('places'); k=pg.locator('.alpha li').count(); ok(k>5,f'matches {k}'); clean('places'); ok('building restriction' in V(),'restricted left out'); pg.fill('#goal-citykm','40'); ok(pg.locator('.alpha li').count()<k,'distance filter'); pg.fill('#goal-citykm','0')
    with pg.expect_download() as d: pg.click('#view >> text=Download CSV')
    d.value.save_as('/tmp/pl.csv'); ok('Asking low' in open('/tmp/pl.csv').read(),'places csv')
    pg.click('#view >> text=Bhongir'); clean('place'); pg.fill('#ask-lo','9000'); pg.keyboard.press('Tab'); pg.fill('#ask-hi','15000'); pg.keyboard.press('Tab'); ok('Your own figures' in V(),'own price'); pg.click('text=Back to matching'); ok('Bhongir' in pg.inner_text('.alpha'),'own price ranks it')
    pg.click('.alpha button >> nth=0'); pg.click('text=Find land here'); ok(all((a.get_attribute('href') or '').startswith('https://') for a in pg.locator('.links a').all()),'links'); ok(pg.locator('.links a').count()>=10,'link count')
    def add(t): pg.fill('#adtext',t); pg.click('text=Read it'); pg.wait_for_selector('#adsave')
    add('<img src=x onerror=alert(1)> 200 sq yd plot Yacharam ₹10,000/sq yd total ₹22 lakh, owner 98480 12345, near RRR https://example.com/1'); ok(pg.input_value('#ad-price')=='2200000' and pg.input_value('#ad-seller')=='owner','ad read'); pg.fill('#ad-coords','abc'); pg.click('text=Save to shortlist'); ok(pg.locator('#adsave').count()==1,'bad coordinates refused'); pg.fill('#ad-coords',''); pg.click('text=Save to shortlist'); pg.wait_for_selector('.flags'); clean('ad'); ok('rate times' in V(),'mismatch flagged'); ok('98480' not in pg.evaluate('localStorage["bhoomi-v1"]'),'phone not stored'); ok(pg.locator('#view img').count()==0,'ad text not run')
    ok(pg.inner_text('#nav')==N0,'ad is not a parcel'); pg.select_option('#ad-v3','Serious title problem'); ok('AVOID' in V(),'title gate'); pg.select_option('#ad-v3','Papers not seen'); pg.fill('#adnow','2000000'); pg.click('text=Record'); ok('20,00,000' in V(),'price history'); pg.fill('#cost-legal','50000'); pg.keyboard.press('Tab'); ok('65,000' in V(),'cost edit')
    pg.click('#view >> text="Edit"'); pg.fill('#ad-survey','45/B'); pg.click('text=Save changes'); ok('No survey' not in V(),'edit'); pg.check('[data-visit="1"]')
    pg.click('text=Start legal checks'); pg.wait_for_selector('#f-name'); ok(pg.input_value('#f-survey')=='45/B' and f'({P0+1})' in pg.inner_text('#nav'),'becomes a parcel'); pg.select_option('#c-court','litigation'); nav('Investment Navigator'); T('list'); ok('AVOID' in V(),'legal problem blocks the ad')
    T('find'); add('250 sq yards plot at Kadthal Rs 30,00,000 agent https://example.com/2'); pg.click('text=Save to shortlist'); pg.wait_for_selector('.flags'); pg.click('text=Back to my shortlist'); ok(pg.locator('.alpha li').count()==2,'two ads'); clean('list')
    open('/tmp/in.csv','w').write('name,near,price,size,unit,link,date\nA,Shadnagar,"15,00,000",150,sqyd,javascript:alert(1),2026-12-01\nB,Nowhere,1,1,sqyd,,\n'); T('find')
    with pg.expect_file_chooser() as fc: pg.click('text=Import a CSV')
    fc.value.set_files('/tmp/in.csv'); pg.wait_for_selector('.alpha li'); ok(pg.locator('.alpha li').count()==3 and 'javascript' not in pg.evaluate('localStorage["bhoomi-v1"]'),'csv import')
    T('compare'); ok(pg.locator('.cmp thead th').count()==4,'compare three'); clean('compare'); pg.uncheck('[data-off] >> nth=0'); ok(pg.locator('.cmp thead th').count()==3,'untick')
    with pg.expect_download() as d: pg.click('#view >> text=Download CSV')
    T('split'); clean('split'); pg.select_option('#split-p0','loc-yadagirigutta'); pg.select_option('#split-p1','loc-choutuppal'); pg.wait_for_timeout(80); ok(pg.locator('#nout b.good').count()>=2,'split possible')
    T('cyc'); clean('cyc'); pg.select_option('#cyc-n','3'); ok(pg.locator('#nout tbody tr').count()==3,'three purchases')
    T('ask'); 
    for i in range(8): pg.click(f'#view .row button.small >> nth={i}'); pg.wait_for_timeout(60); clean(f'ask {i}'); ok('don’t have an answer' not in V(),f'ask {i}')
    pg.fill('#naskq','Compare Shadnagar and Kadthal'); pg.click('#naskf button'); ok('Main project' in V(),'falls back to the radar analyst')
    T('report'); pg.fill('#nsname','Plan <i>A</i>'); pg.click('text=Save this search'); ok('No change' in V() and 'Plan <i>A</i>' in V(),'saved search')
    with pg.expect_download() as d: pg.click('text=Download report')
    d.value.save_as('/tmp/rep.html'); r=open('/tmp/rep.html').read(); ok(not any(w in r for w in ('NaN','undefined','<img','javascript:')) and 'Yacharam' in r and '45/B' not in r.split('<title>')[0],'report'); 
    with pg.expect_download() as d: pg.click('text=Back up ads and land')
    d.value.save_as('/tmp/bk.json'); ok(len(json.load(open('/tmp/bk.json'))['sites'])==4+P0,'backup has ads'); T('list'); pg.click('text=Show on map'); pg.wait_for_timeout(200); ok(pg.locator('.p-ad').count()==3,'ads on map'); snap('nav-map')
    pg.reload(); pg.wait_for_selector('#nav a'); nav('Investment Navigator'); T('list'); ok(pg.locator('.alpha li').count()==3,'ads persist'); pg.select_option('#st','MH'); T('places'); clean('mh'); pg.select_option('#st',''); T('places'); clean('all'); pg.select_option('#st','TG')
    T('goal'); pg.select_option('#goal-land','farm'); pg.select_option('#goal-who','nri'); T('places'); ok('NRIs and OCIs cannot' in V(),'eligibility gate'); T('report'); pg.click('text=Delete all ads'); pg.click('text=Press again to delete everything'); T('list'); ok('No advertisements yet' in V(),'wipe')
    nav('Alpha Radar'); T('rank'); pg.wait_for_selector('.alpha li'); ok('0.0 km' not in V(),'no zero distance'); pg.select_option('#rs-kind','scan'); pg.wait_for_timeout(800); pg.select_option('#rs-band','0-25'); pg.wait_for_timeout(400); z=pg.locator('text=Show 50'); z.count() and z.first.click(); ok('N.P.A' not in V() and 'PIN' in V(),'scanner cleaned')
    # layouts
    for w,h,scheme in [(390,844,'light'),(720,900,'dark'),(1360,860,'dark')]:
        c2=b.new_context(viewport={'width':w,'height':h},color_scheme=scheme); q=c2.new_page(); q.on('pageerror',lambda e:errs.append('page error '+str(e))); q.goto(U+'#map'); q.click('#panel .states button >> nth=1'); q.wait_for_selector('.rank li')
        for v in ['home','map','auctions','satellite','maps','lab','updates','data','compare','infrastructure','prices','calculators','land','law','portals','method']:
            q.goto(U+'#'+v); q.wait_for_timeout(120); ok(q.evaluate('document.documentElement.scrollWidth<=innerWidth && (document.querySelector("#view").hidden || document.querySelector("#view").scrollWidth<=document.querySelector("#view").clientWidth+1)'),f'overflow {v} {w}')
            if shots: q.screenshot(path=f'{shots}/{v}-{w}-{scheme}.png')
        for tb in ['rank','matrix','impact','money','find','past','ask','trust']:
            q.goto(U+'#radar'); q.wait_for_selector('.tabs'); q.click(f'.tabs [data-v={tb}]'); q.wait_for_timeout(150); ok(q.evaluate('document.querySelector("#view").scrollWidth<=document.querySelector("#view").clientWidth+1'),f'overflow radar {tb} {w}')
            if shots: q.screenshot(path=f'{shots}/radar-{tb}-{w}-{scheme}.png')
        q.evaluate("localStorage.clear()"); q.goto(U+'?n'+str(w)+'#navigator'); q.wait_for_selector('.tabs'); q.select_option('#st','TG')
        for tb in ['goal','places','find','list','compare','split','cyc','ask','report']:
            q.click(f'.tabs [data-v={tb}]'); q.wait_for_timeout(150)
            if tb=='find' and q.locator('#adtext').count(): q.fill('#adtext','200 sq yd plot Kadthal ₹24 lakh'); q.click('text=Read it'); q.wait_for_timeout(80)
            ok(q.evaluate('document.querySelector("#view").scrollWidth<=document.querySelector("#view").clientWidth+1'),f'overflow nav {tb} {w}')
            if shots: q.screenshot(path=f'{shots}/nav-{tb}-{w}-{scheme}.png')
        q.click('.tabs [data-v=find]'); q.fill('#adtext','200 sq yd plot Kadthal ₹24 lakh'); q.click('text=Read it'); q.click('text=Save to shortlist'); q.wait_for_selector('.flags'); ok(q.evaluate('document.querySelector("#view").scrollWidth<=document.querySelector("#view").clientWidth+1'),f'overflow nav ad {w}')
        if shots: q.screenshot(path=f'{shots}/nav-ad-{w}-{scheme}.png')
        c2.close()
    b.close()
print(n,'checks,',len(errs),'problems'); [print(e) for e in errs]; sys.exit(bool(errs))
