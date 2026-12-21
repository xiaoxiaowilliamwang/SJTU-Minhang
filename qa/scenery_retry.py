"""Hold back the largest gate tile, then retry it without reloading the tour."""
from interior_views import launch,server,sync_playwright
from pathlib import Path

def run(p,url):
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    target='**/mesh/t23-*.bin'
    p.route(target, lambda route:route.abort('failed'))
    p.goto(url,wait_until='domcontentloaded')
    p.wait_for_function('window.campus?.ready',timeout=30000)
    p.wait_for_selector('#retryMesh', timeout=15000)
    assert p.evaluate("""() => {
        const t=TILES.find(t=>t.url==='tiles/t23.js');
        return !!(t.base.gpu && !t.gpu && t.error && renderer.stats.visible>0);
    }""")
    # The first pass includes lettering smaller than the 4 m LOD cutoff.
    assert p.evaluate("TILES.some(t=>t.base?.gpu && t.base.n>t.counts[0])")
    p.keyboard.press('2')
    assert p.evaluate("campus.state.mode==='bike'")
    p.keyboard.press('1')
    assert p.evaluate("""() => {
        const mini=document.getElementById('mini');
        return mini.querySelector('.detail').getBoundingClientRect().bottom<=mini.getBoundingClientRect().bottom+1;
    }""")
    p.screenshot(path='build/preview.jpg')
    p.unroute(target)
    p.click('#retryMesh')
    p.wait_for_function("""()=> {
        const t=TILES.find(t=>t.url==='tiles/t23.js');
        return !!t.gpu && !t.base.gpu && !renderer.stats.requested;
    }""",timeout=30000)
    assert p.evaluate("""!renderer.stats.failed.length &&
        document.getElementById('retryMesh').hidden && !scene.getContext('webgl2').getError()""")
    assert not errors,errors
    print('First pass visible, controls active during failure, full detail restored.')

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=launch(pw)
        try:run(browser.new_page(viewport={'width':960,'height':600}),server('build/pages'))
        finally:browser.close()
