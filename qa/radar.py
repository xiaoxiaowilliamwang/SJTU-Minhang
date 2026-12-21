"""Exercise the shipped renderer and room UI with controlled guest snapshots."""
from room import url, sync_playwright, expect, enter_explore


def join_mock_room(p):
    p.evaluate("""() => {
        const link={route:'rtc',send(){},close(){}};
        window.roomNetwork.rtc=({connected})=>{connected(link)};
        window.roomNetwork.relay=()=>{throw Error('Unexpected relay fallback')};
        const {x,y,z}=campus.state.player;
        window.world=(offsets)=>{
            const me={x,y,z,id:5,yaw:0,hp:100,mode:'walk',play:false,vehicle:null};
            link.ondata({you:5,players:[me,...offsets.map(([dx,dy],id)=>({...me,id,x:x+dx,y:y+dy}))],
                plaza:1,fleet:[]})
        };
        const c=document.querySelector('#miniCanvas').getContext('2d'),paint=c.fillText.bind(c);
        window.positions=()=>{
            const points=[];
            c.fillText=(s,...args)=>{
                if(/^[1-6]$/.test(s) && args[0]===0 && args[1]===.5){
                    const m=c.getTransform();
                    points.push([s,m.e/devicePixelRatio,m.f/devicePixelRatio])
                }
                paint(s,...args)
            };
            campus.map.paint();c.fillText=paint;
            return points
        };
    }""")
    p.locator('#roomCode').fill("ABCDEFGHJK")
    p.locator('#enterRoom button').click()
    p.evaluate('world([[0,0],[0,0],[0,0],[0,0],[0,0]])')
    p.wait_for_function("campus.state.room.others.size===5")
    p.evaluate("""()=>{
      const {player}=campus.state;
      const {x,y,z}=campus.state.room.others.get(0).goal;
      Object.assign(player,{x,y,z})
    }""")


def check(browser, mobile=False):
    p = browser.new_page(viewport=dict(width=360 if mobile else 1180, height=760),
                         has_touch=mobile, device_scale_factor=2 if mobile else 1)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto(url, wait_until="domcontentloaded", timeout=90000)
    p.wait_for_function("window.campus?.ready", timeout=90000)
    enter_explore(p)
    p.keyboard.press('l')
    join_mock_room(p)

    def markers(case):
        p.wait_for_timeout(310)
        count = p.evaluate("""()=>{
            const a=document.querySelector('#miniCanvas'),w=a.clientWidth,h=a.clientHeight;
            const points=positions();
            return points.filter(([,x,y],i)=>x>=17 && x<=w-17 && y>=17 && y<=h-17 &&
              Math.hypot(x-w/2,y-h/2)>20 &&
              points.every(([,u,v],j)=>j===i||Math.hypot(x-u,y-v)>21)).length
        }""")
        assert count == 5, (case,p.evaluate('positions()'))
        if mobile:
            p.locator('#mini').screenshot(path='build/radar-'+case+'.png')
    markers('spawn')
    p.evaluate('world([[650,0],[820,0],[800,0],[300,0],[880,0]])')
    markers('east')
    assert p.evaluate('positions().every(([,x])=>x>document.getElementById("miniCanvas").clientWidth/2)')
    p.evaluate('world([[0,650],[820,0],[-780,0],[0,-440],[800,800]])')
    markers('far')
    p.keyboard.press('l')
    expect(p.locator('#roster button').first).to_have_text('北 650 m')
    if mobile:
        p.screenshot(path='build/radar-list.jpg')
    p.locator('#roster button').first.click()
    expect(p.locator('#friendName')).to_have_text('房主 · 北 650 m')
    expect(p.locator('#choice')).to_be_hidden()
    p.evaluate('world([[0,840],[820,0],[-780,0],[0,-440],[800,800]])')
    p.wait_for_function("Math.abs(campus.map.cy-campus.state.player.y-840)<.5",timeout=3000)
    if not mobile:
        p.screenshot(path='build/radar-follow.jpg')
    p.locator('#fit').click()
    expect(p.locator('#friendFocus')).to_be_hidden()
    badge = p.evaluate('campus.map.badges.find(b=>b.id===2)')
    p.locator('#atlas').click(position=dict(x=badge['x'], y=badge['y']))
    expect(p.locator('#friendName')).to_contain_text('玩家 3')
    p.evaluate('world([[0,840]])')
    expect(p.locator('#friendFocus')).to_be_hidden()
    p.evaluate('world([[0,650],[820,0],[-780,0],[0,-440],[800,800]])')
    p.keyboard.press('Escape')
    if mobile:
        p.set_viewport_size(dict(width=740,height=360))
    markers('landscape')
    p.screenshot(path='build/radar-wide-'+str(mobile)+'.jpg')
    p.locator('#mini').click()
    expect(p.locator('#map')).to_be_visible()
    expect(p.locator('#mapTravelActions')).to_be_visible()
    assert p.evaluate('campus.map.badges.length===5')
    badge = p.evaluate('campus.map.badges.find(b=>b.id===2)')
    p.locator('#atlas').click(position=dict(x=badge['x'], y=badge['y']))
    expect(p.locator('#friendName')).to_contain_text('玩家 3')
    p.keyboard.press('m')
    assert p.evaluate('!document.querySelector("#map").open')
    p.evaluate('world([[0,0]])')
    p.wait_for_timeout(220)
    assert len(p.evaluate('positions()')) == 1
    p.keyboard.press('l')
    p.locator('#leaveRoom').click()
    expect(p.locator('#roomStart')).to_be_visible()
    p.locator('#roomClose').click()
    assert p.evaluate('!campus.state.room.active && !campus.state.room.others.size')
    if mobile:
        # In solo landscape the joystick takes precedence over the minimap.
        p.set_viewport_size(dict(width=360,height=760))
    expect(p.locator('#mini')).to_be_visible()
    assert not errors, errors
    p.close()
    print('Radar OK', 'touch' if mobile else 'desktop', flush=True)


with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True,channel='chrome',args=['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
    check(b, True)
    check(b)
    b.close()
