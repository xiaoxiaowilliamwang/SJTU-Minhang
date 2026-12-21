"""Verify quality controls on desktop, a phone viewport, and shared preset links."""
from urllib.parse import urlsplit, urlunsplit
from room import sync_playwright, url, expect, enter_explore


def preset(value):
    parts = urlsplit(url)
    return urlunsplit(parts._replace(query=(parts.query + '&' if parts.query else '')+'quality='+value))


with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', headless=True,
        args=['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    p = b.new_page(viewport=dict(width=1100, height=720), device_scale_factor=2)
    p.set_default_timeout(60000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))

    def load(link, expected):
        p.goto(link, wait_until='domcontentloaded', timeout=90000)
        p.wait_for_function('window.campus?.ready')
        enter_explore(p)
        assert p.evaluate('campus.state.quality') == expected
        p.locator('#menuBtn').click()
        expect(p.locator('#quality :checked')).to_have_value(expected)

    def choose(value):
        radio = p.locator('#quality input[value="'+value+'"]')
        radio.check()
        p.wait_for_function('q=>campus.state.quality===q && (q==="auto" || campus.state.viewScale===1)',arg=value)
        p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')
        assert p.locator('#hub').evaluate('d=>d.open && d.scrollWidth<=d.clientWidth')
        expect(p.locator('#quality :checked')).to_have_value(value)
        if value != 'auto':
            limit = p.evaluate("""()=>{
                const gl=document.querySelector('#scene').getContext('webgl2');
                const ext=gl.getExtension('EXT_texture_filter_anisotropic');
                return ext ? gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1
            }""")
            assert p.evaluate('renderer.stats.anisotropy') == min(limit, {'low':1,'mid':4,'high':8}[value])
        return p.evaluate('renderer.stats.width')

    load(url, 'auto')
    # Simulate sustained slow frames without depending on the test GPU.
    p.evaluate("""() => {
        const draw=renderer.render;
        renderer.render=s=>{s.dt=.05; draw(s)}
    }""")
    p.wait_for_function('renderer.stats.scale<.83')
    sizes = [choose(q) for q in ['low', 'mid', 'high']]
    assert sizes[0] < sizes[1] < sizes[2], sizes
    p.wait_for_function('n=>renderer.stats.frame>n+28',arg=p.evaluate('renderer.stats.frame'))
    assert p.evaluate('renderer.stats.scale===1 && campus.state.quality==="high"')
    print('Desktop widths', sizes, flush=True)
    p.screenshot(path='build/quality-desktop.jpg', quality=90)
    p.set_viewport_size(dict(width=360, height=740))
    load(url, 'high')
    expect(p.locator('#travelMenu')).to_be_visible()
    expect(p.locator('#quality :checked')).to_have_value('high')
    choose('low')
    assert p.evaluate("document.querySelector('#scene').clientWidth<=innerWidth")
    p.screenshot(path='build/quality-mobile.jpg', quality=90)
    load(preset('mid'), 'mid')
    assert p.evaluate("localStorage.getItem('sjtu.quality')") == 'low'
    choose('auto')
    assert 'quality=' not in p.url
    load(url, 'auto')
    p.locator('#quality :checked').press('ArrowRight')
    expect(p.locator('#quality :checked')).to_have_value('low')
    p.add_init_script("""Object.defineProperty(window,'localStorage',{get(){throw new Error('disabled')}})""")
    p.add_init_script("""{
        const proto=WebGL2RenderingContext.prototype, original=proto.getExtension;
        proto.getExtension=function(name){
            return name==='EXT_texture_filter_anisotropic'?null:original.call(this,name)
        };
    }""")
    load(preset('invalid'), 'auto')
    choose('mid')
    assert not errors,errors
    assert not p.evaluate("document.querySelector('#scene').getContext('webgl2').getError()")
    print('Mobile, persistence, preset override, keyboard and disabled storage OK')
    b.close()
