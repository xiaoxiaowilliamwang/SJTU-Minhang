"""Opt-in transport tests. Exercise the shipped room code without loading 7 maps.

Run after build_pages.py. Like room.py, this uses real public services and
opens only randomly generated rooms for the duration of the test.
"""
import re
from time import monotonic
from urllib.parse import urlsplit
from room import url, expect, sync_playwright


def player(browser, offline_rtc=False, slow_rtc=False, mobile=False):
    p = browser.new_page(viewport=dict(width=360 if mobile else 980, height=740))
    p.on('pageerror', lambda e: errors.append(str(e)))

    def scripts(route):
        name = urlsplit(route.request.url).path.split('/')[-1]
        if re.fullmatch(r'(?:room(?:-net)?|peerjs)(?:-[a-f0-9]+)?\.js', name):
            route.continue_()
        else:
            route.fulfill(content_type='application/javascript', body='')

    p.route('**/*.js', scripts)
    if offline_rtc:
        p.route_web_socket('**/0.peerjs.com/**',lambda ws:ws.close(code=1000))
    elif slow_rtc:
        p.route_web_socket('**/0.peerjs.com/**',lambda ws:None)
    p.goto(url,wait_until='domcontentloaded',timeout=90000)
    p.evaluate("""() => {
        document.querySelector('#loading').remove();
        window.sockets=[];
        const WS=window.WebSocket;
        window.WebSocket=class extends WS {
            constructor(...args){super(...args);sockets.push(this)}
            send(data){
                if(this.url.startsWith('wss://itty.ws/')){
                    if(!/^[A-Za-z0-9+/=]+$/.test(JSON.parse(data)))throw Error('Unsealed packet');
                    window.sent=(window.sent||0)+1
                }
                super.send(data)
            }
        };
        window.Peer=class extends Peer {
            constructor(...args){super(...args);window.testPeer=this}
        };
        window.state={mode:'walk',game:'explore',player:{x:0,y:0,z:0,yaw:0}};
        window.meets=0;
        window.createRoom({state,spawns:[],stop(){},meet(){meets++}});
        state.room.show()
    }""")
    assert p.evaluate("sockets.length===0")
    return p


def open_room(p):
    p.locator('#hostRoom').click()
    expect(p.locator('#liveCode')).to_be_visible(timeout=15000)
    return p.locator('#liveCode').inner_text()


def join(p, code, route):
    start=monotonic()
    p.locator('#roomCode').fill(code)
    p.locator('#enterRoom button').click()
    if route=='full':
        expect(p.locator('#roomInfo')).to_contain_text('房间已满',timeout=13000)
        return
    p.wait_for_function('state.room.others.size>0', timeout=16000)
    p.wait_for_function('route=>document.querySelector("#roomRoute").textContent.includes(route)',arg=route,timeout=4000)
    print('Joined',route,round(monotonic()-start,2),'s',flush=True)


def close_socket(p):
    p.evaluate("""sockets.find(s=>s.url.startsWith('wss://itty.ws/') && s.readyState===1).close()""")


def count(p,n,timeout=12000):
    p.wait_for_function('n=>state.room.others.size===n-1',arg=n,timeout=timeout)


def test(browser):
    host=player(browser)
    code=open_room(host)
    expect(host.locator('#roomRoute')).to_contain_text('均可用', timeout=15000)
    direct=player(browser)
    join(direct,code,'WebRTC')
    assert direct.evaluate("!sockets.some(s=>s.url.startsWith('wss://itty.ws/'))")
    relay=player(browser,offline_rtc=True,mobile=True)
    invite=url.split('#')[0]+'#room='+code[:5].lower()+'-'+code[5:]+'&test=1'
    join(relay,invite,'加密中转')
    count(direct,3)
    count(host,3)
    relay.evaluate('state.player.x=11')
    direct.wait_for_function('state.room.others.get(2)?.goal.x===11')
    relay.evaluate("state.mode='bike'")
    direct.wait_for_function("state.room.others.get(2)?.mode==='bike'")
    assert relay.evaluate("sent>0 && !sockets.some(s=>s.url.includes(document.querySelector('#liveCode').textContent))")
    print('Mixed routes and encrypted relay OK',flush=True)
    # Recreate the listening socket while its guests still have open sockets.
    close_socket(host)
    relay.evaluate('state.player.x=13')
    host.wait_for_function('state.room.others.get(2)?.goal.x===13',timeout=14000)
    count(host,3)
    assert relay.evaluate("state.mode==='bike' && meets===1")
    print('Host relay restart preserved seat and travel mode',flush=True)
    # Drop only the guest route, then exercise a direct -> relay failover.
    close_socket(relay)
    relay.evaluate('state.player.x=15')
    host.wait_for_function('state.room.others.get(2)?.goal.x===15',timeout=14000)
    assert relay.evaluate("state.mode==='bike' && meets===1")
    direct.evaluate("state.mode='fly'")
    host.wait_for_function("state.room.others.get(1)?.mode==='fly'")
    direct.evaluate('Object.values(testPeer.connections)[0][0].close()')
    direct.wait_for_function("document.querySelector('#roomRoute').textContent.includes('加密中转')",timeout=14000)
    direct.evaluate('state.player.x=19')
    host.wait_for_function('state.room.others.get(1)?.goal.x===19')
    assert direct.evaluate("state.mode==='fly' && meets===1")
    count(host,3)
    print('Guest reconnect and WebRTC -> relay failover OK',flush=True)
    # A Wi-Fi change can leave an open socket with no incoming messages.
    relay.evaluate("""() => {
        const s=sockets.find(s=>s.url.startsWith('wss://itty.ws/') && s.readyState===1);
        s.onmessage=()=>{};
        window.previousSocket=s;
    }""")
    relay.wait_for_function("previousSocket.readyState!==1",timeout=11500)
    host.evaluate("state.player.x=12")
    relay.wait_for_function('state.room.others.get(0)?.goal.x===12',timeout=13000)
    assert relay.evaluate("state.mode==='bike' && meets===1")
    count(host,3)
    print('Stalled socket detected and replaced OK',flush=True)
    # Retrying or cancelling must not leak a slot. A silent handshake must
    # time out to the alternative path without the player intervening.
    slow=player(browser,slow_rtc=True)
    slow.locator('#roomCode').fill(code)
    slow.locator('#enterRoom button').click()
    slow.locator('#cancelRoom').click()
    expect(slow.locator('#roomStart')).to_be_visible()
    join(slow,code,'加密中转')
    for i in range(2):
        join(player(browser,offline_rtc=True),code,'加密中转')
    count(host,6)
    count(direct,6)
    seventh=player(browser,offline_rtc=True)
    join(seventh,code,'full')
    relay.evaluate('state.room.show()')
    relay.locator('#leaveRoom').click()
    count(host,5)
    join(seventh,code,'加密中转')
    count(host,6)
    print('Cancel, silent signaling timeout, 6 seats, full room, seat release OK',flush=True)
    host.locator('#leaveRoom').click()
    count(seventh,1,timeout=5000)
    count(direct,1,timeout=5000)
    # Neither side can reach PeerJS.
    code=open_room(relay)
    seventh.evaluate('state.room.show()')
    join(seventh,code,'加密中转')
    count(relay,2)
    relay.locator('#leaveRoom').click()
    count(seventh,1,timeout=5000)
    print('Relay-only room, graceful shutdown OK',flush=True)
    assert not errors, errors


if __name__=='__main__':
    errors=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True)
        try:
            test(browser)
        finally:
            browser.close()
