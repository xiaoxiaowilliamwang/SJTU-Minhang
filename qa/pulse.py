"""Smoke-test the in-place visual effect on build/pages or a supplied file/site URL."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import urljoin
import sys

from playwright.sync_api import expect, sync_playwright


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


def desktop(p):
    key, el = p.keyboard.press, p.locator
    position = '[campus.state.player.x, campus.state.player.y]'
    start = p.evaluate(position)
    ammo = el('#pulseAmmo')
    key('r')
    expect(el('#pulse')).to_be_visible()
    expect(ammo).to_have_text('30')
    assert p.evaluate(position) == start
    key('v')
    expect(el('#pulse')).to_be_hidden()
    key('r')
    assert p.evaluate(position) == start
    key('v')
    expect(el('#pulse')).to_be_visible()
    assert p.evaluate(position) == start
    assert el('#blaster').evaluate("c => !!c.getContext('webgl2')")
    sound = el('#pulseSound')
    was_on = sound.get_attribute('aria-pressed') == 'true'
    sound.click()
    expect(sound).to_have_attribute('aria-pressed', 'false' if was_on else 'true')

    # The walkthrough opens facing a blank surface. Keep the cursor centred.
    count = p.evaluate('renderer.stats.marks')
    p.mouse.click(p.viewport_size['width'] / 2, p.viewport_size['height'] / 2)
    p.wait_for_function('n => renderer.stats.marks > n', arg=count)
    assert p.evaluate("campus.state.mode === 'walk'")
    count = p.evaluate('renderer.stats.marks')
    expect(ammo).to_have_text('29')
    key('r')
    expect(el('#reloadLabel')).to_have_text('换弹中')
    key('r')
    p.mouse.click(p.viewport_size['width'] / 2, p.viewport_size['height'] / 2)
    expect(ammo).to_have_text('30', timeout=10000)
    expect(el('#pulse')).to_be_visible()
    assert p.evaluate(position) == start
    assert p.evaluate('renderer.stats.marks') == count
    p.mouse.down()
    try:
        p.wait_for_function('n => renderer.stats.marks >= n + 2', arg=count)
    finally:
        p.mouse.up()
    count = p.evaluate('renderer.stats.marks')
    p.keyboard.down('d')
    try:
        p.wait_for_function('([x,y]) => Math.hypot(campus.state.player.x-x, campus.state.player.y-y) > .25', arg=start)
    finally:
        p.keyboard.up('d')
    assert p.evaluate('renderer.stats.marks') >= count
    p.mouse.down(button='right')
    p.wait_for_function("campus.state.camera.fov < .9")
    p.mouse.up(button='right')
    p.wait_for_function("campus.state.camera.fov > 1.05")
    assert p.evaluate("""['scene','blaster'].every(id=>
        document.getElementById(id).getContext('webgl2').getError()===0)""")

    for number, mode in enumerate(['walk', 'bike', 'fly', 'car'], 1):
        expect(el('#pulse')).to_be_visible()
        key(str(number))
        expect(el('#pulse')).to_be_hidden()
        p.wait_for_function('mode => campus.state.mode === mode', arg=mode)
        key('r')
        assert p.evaluate('campus.state.mode') == mode
        if mode != 'car':
            key('1')
            key('v')


def mobile(p):
    count = p.evaluate('renderer.stats.marks')
    p.locator('#pulseFire').tap()
    p.wait_for_function('n => renderer.stats.marks > n', arg=count)
    p.locator('#pulseReload').tap()
    expect(p.locator('#reloadLabel')).to_have_text('换弹中')
    expect(p.locator('#pulseAmmo')).to_have_text('30', timeout=10000)
    p.locator('#pulseExit').tap()
    expect(p.locator('#pulse')).to_be_hidden()
    p.locator('#pulseBtn').tap()
    expect(p.locator('#pulse')).to_be_visible()


if __name__ == '__main__':
    if len(sys.argv) > 1:
        url = sys.argv[1]
    else:
        server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
        Thread(target=server.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True, args=[
            '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
        for test, width, height in [(desktop, 1024, 620), (mobile, 390, 844)]:
            p = browser.new_page(viewport=dict(width=width, height=height),
                                 has_touch=test is mobile, is_mobile=test is mobile)
            errors = []
            p.on('pageerror', lambda e: errors.append(str(e)))
            p.goto(urljoin(url, '?play=pulse'), wait_until='domcontentloaded', timeout=90000)
            p.wait_for_function('window.campus?.ready && campus.loadedMs', timeout=90000)
            expect(p.locator('#pulse')).to_be_visible()
            test(p)
            assert not errors, errors
            print('Pulse', test.__name__, 'OK', flush=True)
            p.close()
        browser.close()
