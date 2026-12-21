"""Two-browser integration test. Use --relay to block PeerJS on both sides."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect


class Quiet(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory='build/pages', **kwargs)

    def log_message(self, *args):
        pass

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError):
            pass


relay_only = '--relay' in sys.argv
targets = [s for s in sys.argv[1:] if s != '--relay']
if targets:
    url = targets[0]
else:
    server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
    Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/'
Path('build').mkdir(exist_ok=True)


def capture(p, name):
    p.screenshot(path=f'build/room-{name}.jpg', quality=88)


def enter_explore(p):
    assert p.evaluate("campus.state.game==='explore' && campus.state.cars.length===27")
    expect(p.locator('#menuBtn')).to_be_visible()


def load_game(p, link):
    p.goto(link, wait_until='domcontentloaded', timeout=90000)
    p.wait_for_function('window.campus?.ready && campus.loadedMs', timeout=90000)
    enter_explore(p)


def visit(browser, link):
    p = browser.new_page(viewport=dict(width=1080, height=660))
    if relay_only:
        p.route_web_socket('**/0.peerjs.com/**',lambda ws:ws.close(code=1000))
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: print(m.text[:170]) if m.type == 'error' else None)
    load_game(p, link)
    return p


def board_touring(page):
    page.evaluate("""() => {
        campus.change('walk');
        const car=campus.state.cars.find(car=>!car.play);
        Object.assign(campus.state.player,{x:car.x+1.65,y:car.y,z:car.z,yaw:0});
    }""")
    page.keyboard.press('4')
    page.wait_for_function("campus.state.mode==='car' && !campus.state.cars[campus.state.vehicle].play")


def car_contact(driver, walker):
    board_touring(driver)
    assert driver.evaluate("campus.state.mode==='car' && campus.state.vehicle!==null")
    start = driver.evaluate('campus.state.player')
    target = round(start['y']+5,3)
    walker.evaluate("""({x,y}) => {
        campus.change('walk');
        Object.assign(campus.state.player,{x,y,z:0,yaw:Math.PI});
    }""",dict(x=start['x'],y=target))
    driver.wait_for_function("y=>Math.abs([...campus.state.room.others.values()][0]?.goal.y-y)<.002",arg=target)
    walker.wait_for_function("[...campus.state.room.others.values()][0]?.mode==='car'")
    # Keep the throttle down and verify that the walker stays in place.
    driver.keyboard.down('w')
    try:
        driver.wait_for_function("y=>y-campus.state.player.y<2.83 && campus.state.drive.braking",arg=target,timeout=9000)
        expect(driver.locator('#hint')).to_contain_text('已刹车')
        driver.wait_for_timeout(1250)
    finally:
        driver.keyboard.up('w')
    assert driver.evaluate("""y=>{
        const s=campus.state,gap=y-s.player.y;
        return gap>=2.60 && gap<2.83 && s.drive.speed===0;
    }""",target)
    assert walker.evaluate("y=>Math.abs(campus.state.player.y-y)<.002",target)
    for page in (driver,walker):
        assert page.evaluate("campus.state.game==='explore' && campus.state.room.others.size===1")

    # From the other side, a pedestrian cannot walk through a parked car.
    walker.evaluate("""() => {
        const car=[...campus.state.room.others.values()][0].goal;
        Object.assign(campus.state.player,{x:car.x,y:car.y+4,yaw:Math.PI});
    }""")
    walker.keyboard.down('w')
    try:
        walker.wait_for_function("""() => {
            const car=[...campus.state.room.others.values()][0];
            return campus.state.player.y-car.y < 2.85
        }""",timeout=6000)
        walker.wait_for_timeout(800)
    finally:
        walker.keyboard.up('w')
    assert walker.evaluate("""() => {
        const car=[...campus.state.room.others.values()][0];
        const gap=campus.state.player.y-car.y;
        return gap>=2.60 && gap<2.85
    }""")
    driver.keyboard.press('1')
    driver.wait_for_function("campus.state.mode==='walk' && campus.state.vehicle===null")
    walker.wait_for_function("campus.state.cars.find(car=>!car.play).driver===null")


def parking_bay(driver, watcher):
    # Pick an added bay in the B Administration Building lot. The moving
    # vehicle and the released parking position must agree in both clients.
    car = driver.evaluate("""() => {
        const car=campus.state.cars.find(car=>!car.play && car.lot==='w130800183');
        for(const side of [1,-1]){
            const x=car.x+side*1.58*Math.cos(car.yaw), y=car.y-side*1.58*Math.sin(car.yaw);
            const z=campus.collision.floor(x,y);
            if(z<0)continue;
            Object.assign(campus.state.player,{x,y,z,yaw:car.yaw});
            return car;
        }
    }""")
    assert car is not None
    expect(driver.locator('#tourVehicle')).to_be_visible()
    driver.keyboard.press('e')
    driver.wait_for_function('id=>campus.state.vehicle===id',arg=car['id'])
    watcher.wait_for_function('id=>campus.state.cars[id].driver===0',arg=car['id'])
    driver.keyboard.down('w')
    try:
        driver.wait_for_function("""car=>Math.hypot(car.x-campus.state.player.x,
            car.y-campus.state.player.y)>5""",arg=car,timeout=9000)
    finally:
        driver.keyboard.up('w')
    driver.keyboard.press('e')
    driver.wait_for_function('campus.state.mode==="walk" && campus.state.vehicle===null')
    parking = driver.evaluate('id=>campus.state.cars[id]',car['id'])
    watcher.wait_for_function("""p=>{
        const remote=campus.state.cars[p.id];
        return remote.driver===null && remote.x===p.x && remote.y===p.y
    }""",arg=parking)
    assert len(watcher.evaluate('campus.state.cars.filter(car=>!car.play)'))==27
    print('Added parking bay, departure, and shared vehicle position OK',flush=True)


def host_room(a):
    a.locator('#hostRoom').click()
    expect(a.locator('#liveCode')).to_be_visible(timeout=25000)
    code = a.locator('#liveCode').inner_text()
    # Capture the real invitation without touching the user's system clipboard.
    a.evaluate("""() => {
        window.inviteText = null;
        Object.defineProperty(navigator, 'clipboard', {configurable:true,
            value:{async writeText(text) { window.inviteText = text }}});
    }""")
    a.locator('#copyRoom').click()
    link = a.evaluate('window.inviteText')
    assert link.endswith('#room=' + code)
    assert link.split('#',1)[0] == a.url.split('#',1)[0].split('?',1)[0]
    a.locator('#playRoom').click()
    return code, link


def join_room(a, b, code):
    expect(b.locator('#roomCode')).to_have_value(code)
    assert b.evaluate('!campus.state.room.active && campus.state.room.others.size===0')
    b.locator('#enterRoom button').click()
    try:
        b.wait_for_function('campus.state.room.others.size===1', timeout=27000)
    except Exception:
        print('Join failed', b.locator('#roomInfo').text_content())
        raise
    a.wait_for_function('campus.state.room.others.size===1')
    route=b.locator('#roomRoute').text_content()
    if relay_only:
        assert '加密中转' in route
    for p in (a, b):
        assert p.evaluate("campus.state.game==='explore' && campus.state.room.active")
    print('Two browsers connected', route, flush=True)


def test(a, other):
    # A clear patch of open ground for a repeatable two-client test.
    a.evaluate("""() => {
        campus.change('walk');
        Object.assign(campus.state.player,{x:-390,y:-420,z:0,yaw:0});
        campus.turn(0,campus.state.camera.pitch+.08);
    }""")
    a.locator('#menuBtn').click()
    expect(a.locator('#travelMenu')).to_be_visible()
    a.locator('#roomBtn').click()
    code, link = host_room(a)
    b = visit(other, link)
    join_room(a, b, code)
    a.keyboard.press('l')
    expect(a.locator('#roster div')).to_have_count(2)
    expect(a.locator('#roster button[data-friend="1"]')).to_contain_text(' m')
    capture(a, 'roster')
    a.locator('#roster button[data-friend="1"]').click()
    expect(a.locator('#friendName')).to_contain_text('玩家 2')
    assert a.evaluate('campus.map.tracking===1 && campus.map.badges.length===1')
    a.keyboard.press('Escape')
    b.keyboard.down('w')
    try:
        a.wait_for_function('campus.state.room.others.get(1).stride>.10',timeout=7000)
    finally:
        b.keyboard.up('w')
    a.wait_for_timeout(350)
    capture(a, 'walk')
    for key, mode in [('2','bike'),('3','fly'),('1','walk')]:
        b.keyboard.press(key)
        a.wait_for_function('m => campus.state.room.others.get(1)?.mode===m',arg=mode,timeout=8000)
    car_contact(a,b)
    car_contact(b,a)
    print('Touring drivers brake for walkers. Parked-car collision OK',flush=True)
    parking_bay(a,b)
    a.keyboard.press('l')
    a.locator('#leaveRoom').click()
    for p in (a,b):
        p.wait_for_function("!campus.state.room.active && !campus.state.room.others.size")
        enter_explore(p)
    assert not errors, errors
    print('Room closed OK', flush=True)


if __name__=='__main__':
    errors=[]
    with sync_playwright() as pw:
        opts=dict(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        a,b=[pw.chromium.launch(**opts) for _ in range(2)]
        try:
            test(visit(a,url),b)
        finally:
            for browser in [a,b]:
                for context in browser.contexts:
                    for page in context.pages:
                        capture(page,'last-'+('a' if browser==a else 'b'))
                        print(page.evaluate("""() => {
                          const {player,mode,camera,room}=campus.state;
                          return {mode,player,camera,others:room.others.size}
                        }"""))
                browser.close()
