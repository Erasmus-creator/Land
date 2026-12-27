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
    pg.goto(U); pg.wait_for_selector('.states button'); ok(pg.locator('.states button').count()==5,'five states'); snap('overview'); pg.click('.states >> text=Telangana'); pg.wait_for_selector('.rank li'); ok(pg.locator('.rank li').count()==41,'41 Telangana locations'); snap('map')
    pg.wait_for_timeout(700)
    # search: locality, PIN, coordinates, Google link, short link
    def find(q): pg.fill('#q',q); pg.wait_for_timeout(80); return pg.locator('#hits').inner_text()
    ok('Mokila' in find('mokila'),'search name'); pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); ok('Mokila' in pg.inner_text('#panel h2'),'enter selects'); snap('panel')
    ok('501203' in find('501203'),'search PIN'); ok('coordinates' in find('https://maps.app.goo.gl/x'),'short link message'); ok('No match' in find('zzzzqq'),'no match')
    find('https://www.google.com/maps/@17.10,78.30,14z'); pg.keyboard.press('Enter'); ok('17.10000, 78.30000' in pg.inner_text('#panel'),'google link'); ok('Ranga Reddy' in pg.inner_text('#panel'),'district found')
    find('Vikarabad'); pg.keyboard.press('Enter')
    find('682001'); pg.keyboard.press('Enter'); ok('Outside the five' in pg.inner_text('#panel'),'outside coverage')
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
    want=dict(AP=(18,7),KA=(15,6),TN=(15,6),MH=(20,7))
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
    for h in ('openstreetmap.org','eox.at'): q.route(f'**/*{h}/**',lambda r:r.fulfill(body=px,content_type='image/png'))
    q.goto(U); q.wait_for_selector('#bases input',state='attached'); q.click('#layers summary')
    for i in (1,2):
        q.check(f'#bases input >> nth={i}'); q.wait_for_timeout(300); ok(q.locator('.leaflet-tile').count()>0 and all(q.evaluate(f'getComputedStyle(document.querySelector("path.{k}")).fill')=='none' for k in ('di','st')),f'basemap {i} visible')
    q.check('#bases input >> nth=0'); ok(q.evaluate('getComputedStyle(document.querySelector("path.st")).fill')!='none','plain map filled'); q.click('#layers summary')
    m=q.locator('#tools button >> nth=2').bounding_box(); l=q.locator('#layers').bounding_box(); ok(m['x']+m['width']<=l['x'] or m['y']>=l['y']+l['height'],'Measure not covered'); c3.close()
    # layouts
    for w,h,scheme in [(390,844,'light'),(720,900,'dark'),(1360,860,'dark')]:
        c2=b.new_context(viewport={'width':w,'height':h},color_scheme=scheme); q=c2.new_page(); q.on('pageerror',lambda e:errs.append('page error '+str(e))); q.goto(U); q.click('.states button >> nth=1'); q.wait_for_selector('.rank li')
        for v in ['map','compare','infrastructure','prices','calculators','land','law','portals','method']:
            q.goto(U+'#'+v); q.wait_for_timeout(120); ok(q.evaluate('document.documentElement.scrollWidth<=innerWidth && (document.querySelector("#view").hidden || document.querySelector("#view").scrollWidth<=document.querySelector("#view").clientWidth+1)'),f'overflow {v} {w}')
            if shots: q.screenshot(path=f'{shots}/{v}-{w}-{scheme}.png')
        for tb in ['rank','impact','money','find','past','ask','trust']:
            q.goto(U+'#radar'); q.wait_for_selector('.tabs'); q.click(f'.tabs [data-v={tb}]'); q.wait_for_timeout(150); ok(q.evaluate('document.querySelector("#view").scrollWidth<=document.querySelector("#view").clientWidth+1'),f'overflow radar {tb} {w}')
            if shots: q.screenshot(path=f'{shots}/radar-{tb}-{w}-{scheme}.png')
        c2.close()
    b.close()
print(n,'checks,',len(errs),'problems'); [print(e) for e in errs]; sys.exit(bool(errs))
