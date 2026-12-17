"""Two-browser integration test. Use --relay to block PeerJS on both sides."""
from http.server import ThreadingHTTPServer
from threading import Thread
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect
from pulse import Quiet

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


def visit(browser, link):
    p = browser.new_page(viewport=dict(width=1080, height=660))
    if relay_only:
        p.route_web_socket('**/0.peerjs.com/**',lambda ws:ws.close(code=1000))
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: print(m.text[:170]) if m.type == 'error' else None)
    p.goto(link, wait_until='domcontentloaded', timeout=90000)
    p.wait_for_function('window.campus?.ready && campus.loadedMs', timeout=90000)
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
    start = driver.evaluate('campus.state.player')
    target = round(start['y']+5,3)
    walker.evaluate("""({x,y}) => {
        campus.change('walk');
        Object.assign(campus.state.player,{x,y,z:0,yaw:Math.PI});
    }""",dict(x=start['x'],y=target))
    driver.wait_for_function("y=>Math.abs([...campus.state.room.others.values()][0]?.goal.y-y)<.002",arg=target)
    walker.wait_for_function("[...campus.state.room.others.values()][0]?.mode==='car'")
    driver.keyboard.down('w')
    try:
        walker.wait_for_function('campus.state.hp===0',timeout=9000)
    finally:
        driver.keyboard.up('w')
    expect(walker.locator('#recovery')).to_contain_text('倒地')
    expect(walker.locator('#vitals')).to_be_hidden()
    walker.wait_for_function('campus.state.fall===1')
    driver.wait_for_function('[...campus.state.room.others.values()][0]?.fall===1')
    expect(driver.locator('#hint')).to_contain_text('已刹车')
    assert driver.evaluate("campus.state.hp===100")
    walker.wait_for_function('campus.state.hp===100', timeout=6500)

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


def combat_car(driver, walker):
    # Returning to battle on a touring car always drops the touring vehicle.
    driver.keyboard.press('v')
    driver.evaluate("""() => Object.assign(campus.state.player,{x:-390,y:-420,z:0,yaw:0})""")
    driver.keyboard.press('4')
    assert driver.evaluate("campus.state.mode==='walk' && campus.state.vehicle===null")
    board_touring(driver)
    driver.keyboard.press('v')
    assert driver.evaluate("campus.state.pulse && campus.state.mode==='walk' && campus.state.vehicle===null")

    def near_car(page, side):
        page.evaluate("""side => {
            const car=campus.state.cars[0];
            Object.assign(campus.state.player,{x:car.x+side*1.65,y:car.y,z:car.z,yaw:0})
        }""",side)

    # The two clients try to board together. A single driver takes the seat.
    near_car(driver,1)
    near_car(walker,-1)
    expect(driver.locator('#battleBoard')).to_be_visible()
    expect(walker.locator('#battleBoard')).to_be_visible()
    driver.keyboard.press('e')
    walker.keyboard.press('e')
    driver.wait_for_function('campus.state.cars[0].driver!==null')
    walker.wait_for_function('campus.state.cars[0].driver!==null')
    assert sum(p.evaluate("campus.state.mode==='car'") for p in (driver,walker))==1
    occupant=driver if driver.evaluate("campus.state.mode==='car'") else walker
    occupant.keyboard.press('e')
    for page in (driver,walker):
        page.wait_for_function("campus.state.cars[0].driver===null && campus.state.mode==='walk'")

    near_car(driver,1)
    walker.evaluate("""() => {
        const car=campus.state.cars[0];
        Object.assign(campus.state.player,{x:car.x,y:car.y+5,z:car.z,yaw:Math.PI})
    }""")
    driver.keyboard.press('e')
    expect(driver.locator('#carDurability')).to_have_text('100')
    expect(driver.locator('#belt .slots')).to_be_hidden()
    driver.wait_for_function("[...campus.state.room.others.values()][0]?.goal.y===-415")
    walker.wait_for_function("[...campus.state.room.others.values()][0]?.mode==='car'")
    driver.keyboard.down('w')
    try:
        walker.wait_for_function('campus.state.hp===50',timeout=9000)
    finally:
        driver.keyboard.up('w')
    driver.wait_for_function('[...campus.state.room.others.values()][0]?.hp===50')
    assert driver.evaluate('campus.state.hp===25 && campus.state.carHp===100')

    walker.keyboard.press('1')
    walker.wait_for_timeout(310)
    walker.evaluate("""() => {
        const {player,camera,room}=campus.state;
        const car=[...room.others.values()][0];
        const heading=Math.atan2(car.x-player.x,car.y-player.y);
        const pitch=Math.atan2(car.z+.8-camera.z,Math.hypot(car.x-player.x,car.y-player.y));
        campus.turn(heading-player.yaw,camera.pitch-pitch);
    }""")
    for p in (driver,walker):
        p.evaluate("""() => {
            window.sawCarBurst=false;
            const timer=setInterval(()=>{
                if(campus.state.arena.effects.some(e=>e.item===4)){
                    window.sawCarBurst=true;clearInterval(timer);
                }
            },25);
        }""")
    for hp in range(95,-1,-5):
        walker.mouse.click(540,330)
        driver.wait_for_function('hp=>campus.state.cars[0].hp===hp',arg=hp,timeout=6000)
        walker.wait_for_timeout(200)
    for p in (driver,walker):
        p.wait_for_function("window.sawCarBurst",timeout=6000)
    driver.wait_for_function("campus.state.mode==='walk' && campus.state.pulse && campus.state.hp===25")
    walker.wait_for_function("[...campus.state.room.others.values()][0]?.mode==='walk'")
    expect(driver.locator('#blaster')).to_be_visible()
    for page in (driver,walker):
        page.wait_for_function("campus.state.cars[0].hp===100 && campus.state.cars[0].y===-420",timeout=12000)
    walker.evaluate("""() => {
        const {player,camera,cars}=campus.state,car=cars[0];
        const heading=Math.atan2(car.x-player.x,car.y-player.y);
        const pitch=Math.atan2(car.z+.8-camera.z,Math.hypot(car.x-player.x,car.y-player.y));
        campus.turn(heading-player.yaw,camera.pitch-pitch);
    }""")
    walker.mouse.click(540,330)
    driver.wait_for_function("campus.state.cars[0].hp===95",timeout=6000)
    print('Fixed touring vehicles and 5-point shots against occupied and parked cars OK',flush=True)


def parking_bay(driver, watcher):
    # Pick an added bay in the B Administration Building lot. The moving
    # vehicle and the released parking position must agree in both clients.
    car = driver.evaluate("""() => {
        const car=campus.state.cars.find(car=>car.play && car.lot==='w130800183');
        for(const side of [1,-1]){
            const x=car.x+side*1.58*Math.cos(car.yaw), y=car.y-side*1.58*Math.sin(car.yaw);
            const z=campus.collision.floor(x,y);
            if(z<0)continue;
            Object.assign(campus.state.player,{x,y,z,yaw:car.yaw});
            return car;
        }
    }""")
    assert car is not None
    expect(driver.locator('#battleBoard')).to_be_visible()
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
    assert len(watcher.evaluate('campus.state.cars.filter(car=>car.play)'))==27
    print('Added parking bay, departure, and shared vehicle position OK',flush=True)


def test(a, other):
    # A clear patch of open ground for a repeatable two-client test.
    a.evaluate("""() => {
        campus.change('walk');
        Object.assign(campus.state.player,{x:-390,y:-420,z:0,yaw:0});
        campus.turn(0,campus.state.camera.pitch+.08);
    }""")
    a.locator('#menuBtn').click()
    a.locator('#roomBtn').click()
    a.locator('#hostRoom').click()
    expect(a.locator('#liveCode')).to_be_visible(timeout=25000)
    code = a.locator('#liveCode').inner_text()
    a.locator('#playRoom').click()
    b = visit(other, url+'#room='+code)
    expect(b.locator('#roomCode')).to_have_value(code)
    assert b.evaluate('campus.state.room.others.size===0')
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
    print('Two browsers connected', route, flush=True)
    a.keyboard.press('l')
    expect(a.locator('#roster div')).to_have_count(2)
    expect(a.locator('#roster button[data-friend="1"]')).to_contain_text(' m')
    assert '♥' not in a.locator('#roster').inner_text()
    for p in (a,b):
        expect(p.locator('#vitals')).to_be_hidden()
        assert p.evaluate('renderer.stats.healthBars')==0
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
    print('Host and guest cars cause a fall in touring. Recovery and parked-car collision OK',flush=True)
    for i,p in enumerate((a,b)):
        p.evaluate("""i => Object.assign(campus.state.player,
            {x:-390,y:-420+i*5,z:0,yaw:i*Math.PI})""",i)
    a.wait_for_function("campus.state.room.others.get(1)?.goal.y===-415")
    b.wait_for_function("campus.state.room.others.get(0)?.goal.y===-420")
    a.keyboard.press('v')
    a.wait_for_timeout(500)
    expect(a.locator('#miniCanvas')).to_be_visible()
    expect(a.locator('#vitals')).to_be_visible()
    assert a.evaluate('renderer.stats.healthBars')==0
    expect(b.locator('#vitals')).to_be_hidden()
    a.mouse.click(540,330)
    a.wait_for_timeout(550)
    assert b.evaluate('campus.state.hp')==100
    b.keyboard.press('v')
    a.wait_for_function('campus.state.room.others.get(1)?.play')
    for p in [a,b]:
        p.evaluate("""() => {
            const {player:p,camera:c,room}=campus.state;
            const r=[...room.others.values()][0];
            const angle=Math.atan2(r.x-p.x,r.y-p.y);
            campus.turn(angle-p.yaw,c.pitch+.09);
        }""")
    a.wait_for_timeout(450)
    a.wait_for_function('renderer.stats.healthBars===1')
    capture(a, 'visitors')
    for sender, target, hp in [(b,a,75),(a,b,75),(a,b,50),(a,b,25),(a,b,0)]:
        sender.mouse.click(540,330)
        target.wait_for_function('hp=>campus.state.hp===hp',arg=hp,timeout=4800)
        sender.wait_for_function('hp=>[...campus.state.room.others.values()][0].hp===hp',arg=hp,timeout=4800)
        if hp==50:
            capture(a, 'tag')
            b.keyboard.press('v')
            expect(b.locator('#vitals')).to_be_hidden()
            a.wait_for_function('renderer.stats.healthBars===0')
            assert b.evaluate('renderer.stats.healthBars')==0
            expect(b.locator('#roomNotice')).to_be_hidden()
            capture(b, 'holstered')
            b.keyboard.press('v')
            expect(b.locator('#hpNumber')).to_have_text('50')
            a.wait_for_function('renderer.stats.healthBars===1')
        if hp==0:
            a.evaluate("campus.turn(.24,.21)")
            b.wait_for_function("campus.state.fall===1",timeout=2400)
            a.wait_for_function("campus.state.room.others.get(1).fall===1",timeout=2400)
            assert a.evaluate('renderer.stats.healthBars')==0
            assert b.evaluate('renderer.stats.healthBars')==0
            assert b.evaluate('campus.state.camera.z-campus.state.player.z < .31')
            expect(b.locator('#hpNumber')).to_be_hidden()
            expect(b.locator('#blaster')).to_be_hidden()
            expect(b.locator('#hpNote')).to_contain_text('倒地')
            for key in ['v','2','Space']:
                b.keyboard.press(key)
            assert b.evaluate('campus.state.pulse && campus.state.slot===1')
            capture(a,'fallen')
            capture(b,'down')
            a.evaluate("campus.turn(-.24,-.21)")
        sender.wait_for_timeout(230)
    b.wait_for_function('campus.state.hp===100',timeout=6000)
    a.wait_for_function('campus.state.room.others.get(1)?.safe')
    b.wait_for_function("campus.state.fall===0 && campus.state.camera.z-campus.state.player.z>1.6")
    expect(b.locator('#blaster')).to_be_visible()
    assert a.evaluate('campus.state.room.others.get(1).fall===0')
    print('Fall, camera, locked controls and recovery OK',flush=True)
    a.mouse.click(540,330)
    b.wait_for_timeout(340)
    assert b.evaluate('campus.state.hp')==100
    print('Consent, health, recovery and protection OK',flush=True)
    # Put a visitor behind the same solid wall used by the single-player test.
    for i,p in enumerate([a,b]):
        p.evaluate("""i => {
           const {player,camera}=campus.state;
           Object.assign(player,{x:37.192+i*12*Math.sin(2.29),y:-355.478+i*12*Math.cos(2.29),yaw:2.29,z:0});
           campus.turn(0,camera.pitch+.04);
        }""",i)
    a.wait_for_function("campus.state.room.others.get(1)?.x>45 && !campus.state.room.others.get(1).safe")
    a.wait_for_timeout(750)
    a.wait_for_function("renderer.stats.requested===0")
    marks=a.evaluate('renderer.stats.marks')
    a.mouse.click(540,330)
    a.wait_for_function('n=>renderer.stats.marks>n',arg=marks,timeout=4000)
    b.wait_for_timeout(360)
    assert b.evaluate('campus.state.hp')==100
    print('Wall occlusion OK',flush=True)
    # Test the two alternate slots on separate clients.
    for i,p in enumerate([a,b]):
        p.evaluate("""i => {
            const {player,camera}=campus.state;
            Object.assign(player,{x:-390,y:-420+8*i,z:0,yaw:i*Math.PI});
            campus.turn(0,camera.pitch);
        }""",i)
    a.wait_for_function("campus.state.room.others.get(1)?.x < -389.9 && renderer.stats.healthBars===1")
    b.wait_for_function("campus.state.room.others.get(0)?.x < -389.9 && renderer.stats.healthBars===1")
    a.keyboard.press('3')
    a.mouse.click(540,330)
    for p in (a,b):
        p.wait_for_function("campus.state.arena.effects.some(e=>e.item===3&&e.t>1.25) && !renderer.stats.healthBars",timeout=6000)
    assert a.evaluate('campus.state.hp')==75 and b.evaluate('campus.state.hp')==100
    b.keyboard.press('2')
    b.mouse.click(540,330)
    a.wait_for_function("campus.state.hp===25",timeout=6000)
    b.wait_for_function("campus.state.room.others.get(0).hp===25",timeout=6000)
    b.mouse.click(540,330)
    b.wait_for_timeout(950)
    assert a.evaluate('campus.state.hp')==25
    a.wait_for_function("renderer.stats.healthBars===1 && !campus.state.arena.effects.length",timeout=11000)
    print('Both equipment slots, smoke, cooldown and synced health OK',flush=True)
    combat_car(a,b)
    parking_bay(a,b)
    for p in [a,b]:
        assert p.evaluate("document.getElementById('scene').getContext('webgl2').getError()===0")
    a.keyboard.press('l')
    a.locator('#leaveRoom').click()
    b.wait_for_function('campus.state.room.others.size===0',timeout=20000)
    assert a.evaluate('campus.state.hp===100')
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
                          const {player,mode,camera,room,hp}=campus.state;
                          return {mode,hp,player,camera,others:room.others.size}
                        }"""))
                browser.close()
