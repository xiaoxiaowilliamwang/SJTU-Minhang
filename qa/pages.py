"""Smoke-test the built web app locally, or on the published GitHub Pages URL."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,time
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,fmt,*args): pass
 def __init__(self,*args,**kw):super().__init__(*args,directory='build/pages',**kw)
if len(sys.argv)==1:
 server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
 Thread(target=server.serve_forever,daemon=True).start()
 url='http://127.0.0.1:%d/'%server.server_port
else:url=sys.argv[1]
assert url.startswith(('http://127.0.0.1:', 'https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/'))
Path('build').mkdir(exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--disable-background-networking'])
 p=b.new_page(viewport={'width':1024,'height':620})
 p.set_default_timeout(90000)
 errors=[]
 def error(e):print('error',str(e)[:250],flush=True);errors.append(str(e))
 p.on('pageerror',error)
 p.on('console',lambda m:print(m.type,m.text[:155],flush=True) if m.type=='error' else None)
 p.on('response',lambda r:print('HTTP',r.status,r.url,flush=True) if r.status>=400 else None)
 def status():
  return p.evaluate("""()=>({loaded:!!window.campus?.loadedMs,ready:window.campus?.ready,near:document.querySelector('#near')?.textContent,mode:window.campus?.state.mode,
  y:window.campus?.state.player.y,visible:window.renderer?.stats.visible,pending:window.renderer?.stats.requested,failed:window.renderer?.stats.failed,
  gl:document.querySelector('#scene')?.getContext('webgl2')?.getError(),mb:performance.getEntriesByType('resource').reduce((s,r)=>s+r.encodedBodySize,0)/1e6})""")
 try:
  start=time.monotonic()
  r=p.goto(url,wait_until='domcontentloaded')
  print('HTTP',r.status,p.url,flush=True)
  assert r.ok
  p.wait_for_function("window.campus?.ready")
  print('Start',round(time.monotonic()-start,2),status(),flush=True)
  p.wait_for_function("window.campus.loadedMs && renderer.stats.requested===0")
  print('Loaded',status(),flush=True)
  p.screenshot(path='build/pages-desktop.jpg',quality=86)
  assert p.evaluate("""campus.state.game==="explore" && !campus.state.pulse &&
    !window.createWorld && !window.createPulseGame && !window.WorldSave && campus.state.cars.length===27""")
  p.locator('#menuBtn').click()
  music=p.get_by_role('button',name='背景音乐')
  assert music.get_attribute('aria-pressed')=='false'
  assert p.locator('#bgm').evaluate('a=>a.paused && a.loop && a.preload==="none"')
  music.click()
  p.wait_for_function("document.getElementById('bgm').currentTime>0")
  assert music.get_attribute('aria-pressed')=='true'
  p.keyboard.press('b')
  assert music.get_attribute('aria-pressed')=='false' and p.locator('#bgm').evaluate('a=>a.paused')
  music.press('Space')
  assert music.get_attribute('aria-pressed')=='true'
  music.press('Enter')
  assert music.get_attribute('aria-pressed')=='false'
  p.keyboard.press('Escape')
  for mode,key in [('bike','2'),('fly','3'),('walk','1')]:
   p.keyboard.press(key)
   p.wait_for_function('m=>campus.state.mode===m',arg=mode,timeout=7000)
  p.keyboard.press('4')
  assert p.evaluate("campus.state.mode==='walk' && campus.state.vehicle===null")
  p.evaluate("""() => {
    const car=campus.state.cars.find(car=>!car.play);
    Object.assign(campus.state.player,{x:car.x+1.65,y:car.y,z:car.z});
  }""")
  p.keyboard.press('e')
  p.wait_for_function("campus.state.mode==='car' && !campus.state.cars[campus.state.vehicle].play")
  p.evaluate("campus.setRate(5)")
  p.keyboard.down('w')
  p.keyboard.down('Shift')
  try:
   p.wait_for_function('campus.state.drive.speed*3.6 > 50',timeout=12000)
   assert p.evaluate('campus.rates.car===5')
   p.wait_for_function("parseFloat(document.querySelector('#status').textContent.replace('D · ','')) > 45")
  finally:
   p.keyboard.up('w')
   p.keyboard.up('Shift')
  p.keyboard.down('Space')
  try:
   p.wait_for_function('campus.state.drive.speed===0')
  finally:
   p.keyboard.up('Space')
  parked = p.evaluate("""() => {
   const {cars,vehicle,player}=campus.state;
   return {id:cars[vehicle].id,x:player.x,y:player.y};
  }""")
  p.set_viewport_size({'width':390,'height':844})
  p.locator('#menuBtn').click()
  music.click()
  p.wait_for_function("!document.getElementById('bgm').paused")
  music.click()
  assert p.locator('#bgm').evaluate('a=>a.paused')
  print('Music button and keyboard OK',flush=True)
  p.keyboard.press('Escape')
  p.keyboard.press('g')
  p.locator('#viewQuery').fill('三餐')
  p.locator('#viewQuery').press('Enter')
  p.wait_for_function("!document.getElementById('tour').open && window.campus.state.player.y>200")
  p.wait_for_function("document.getElementById('near').textContent==='第三餐饮大楼' && renderer.stats.requested===0")
  assert p.evaluate("""car => {
    const now=campus.state.cars[car.id];
    return campus.state.mode==="walk" && campus.state.vehicle===null &&
      now.driver===null && Math.hypot(now.x-car.x,now.y-car.y)<.002;
  }""",arg=parked)
  p.screenshot(path='build/pages-phone.jpg',quality=88)
  print('Modes and teleport',status(),flush=True)
  assert 280<status()["y"]<470 and status()["near"]=="第三餐饮大楼"
  assert not errors and not status()['failed'] and not status()['gl'] and status()['visible']
  assert p.evaluate('document.body.scrollWidth<=innerWidth')
 finally:
  print('Final',status(),p.locator('#message').text_content(timeout=2000),flush=True)
  b.close()
