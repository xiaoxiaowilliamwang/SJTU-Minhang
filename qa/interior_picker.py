"""Enter at the actual door from each G shortcut and check modal isolation."""
from interior_views import launch, server, sync_playwright
from interiors import Walk
from pathlib import Path
import argparse

SITES={'east':(11.8,-2.32,-4,-6.479,'东中院'),'main':(32,.14,1.527,3.444,'主图书馆'),
       'dining1':(-5.25,-1.65,-.16,3.627,'一餐南门 · 左'),'market':(0,-1.736,0,2.331,'教育超市'),
       'coffee':(0,-1.636,-.178,1.856,'思源西路'),
       'dining2':(-11.32,-1.688,-.151,2.3,'二餐南门 · 西'),
       'dining3':(-3.625,3.702,5.249,6.652,'学生餐厅'),
       'dining4':(-5.94,-1.78,-.315,1.418,'美食广场'),
       'lotus':(6.746,-1.397,.132,1.628,'文俊路')}

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('tag')
    parser.add_argument('--directory',default='build/pages')
    parser.add_argument('--file')
    parser.add_argument('--url')
    args=parser.parse_args()
    url=Path(args.file).resolve().as_uri() if args.file else args.url or server(args.directory)
    with sync_playwright() as pw:
        b=launch(pw)
        p=b.new_page(viewport=dict(width=1280,height=720))
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        w=Walk(p,Path('build/interiors')/args.tag)
        try:
            p.goto(url,timeout=120000,wait_until='domcontentloaded')
            w.wait("window.campus?.ready && campus.loadedMs",timeout=90000)
            w.shot('home')
            assert w.ev("campus.state.game==='explore' && !window.createWorld && !window.createPulseGame")
            w.key('g')
            w.wait("document.getElementById('tour').open&&[...document.querySelectorAll('#doors img')].every(t=>t.naturalWidth>0)")
            for width,height in [(1280,720),(390,844),(844,390),(320,568)]:
                p.set_viewport_size(dict(width=width,height=height))
                w.shot('tour'+str(width))
                assert w.ev("""()=>['tour','shortcuts','doors'].every(k=>{
                  const t=document.getElementById(k);return t.scrollWidth<=t.clientWidth+1;
                })""")
            p.set_viewport_size(dict(width=1280,height=720))
            for k,(x,wait,y,end,label) in SITES.items():
                if k=='east':
                    p.fill('#viewQuery','1-201')
                    w.shot('filter')
                    p.press('#viewQuery','Enter')
                elif k in ('coffee','dining2','dining3','dining4','lotus'):
                    w.key('g')
                    p.fill('#viewQuery',{'coffee':'TIMO','dining2':'绿园餐厅','dining3':'三餐','dining4':'四餐','lotus':'生椰拿铁'}[k])
                    w.shot('filter-'+k)
                    p.press('#viewQuery','Enter')
                else:
                    w.key('g')
                    p.click('#doors [data-site="'+k+'"]')
                w.wait("k=>campus.state.interiors.scene?.site.id===k",arg=k,timeout=12000)
                if k=='east':w.init()
                assert w.ev("!s.interiors.inside && !s.pulse && s.mode==='walk'")
                assert w.ev("""()=>{
                  const [,u,v,a]=site().site.entry;
                  return Math.hypot(at().x-u,at().y-v)<.18 && Math.cos(s.player.yaw-site().site.yaw(a))>.995;
                }""")
                w.wait('!renderer.stats.requested&&!renderer.stats.active',timeout=120000)
                assert w.ev('!renderer.stats.failed.length&&!scene.getContext("webgl2").getError()')
                w.shot(k)
                w.walk((x,wait))
                w.face(x,y)
                w.open(label)
                w.walk((x,end))
                assert w.ev("s.interiors.inside && s.game==='explore'")
                w.key('Tab')
                p.click('#helpBtn')
                assert p.is_visible('#keys-'+k)
                assert p.locator('#keys-'+k+'-tab').get_attribute('aria-selected')=='true'
                assert w.ev("!hub.open && s.game==='explore' && s.interiors.inside")
                w.shot('guide-'+k)
                w.key('Escape')
                assert w.ev("!document.querySelector('dialog[open]') && s.interiors.inside")
                for key in ['2','3','4','p']:
                    w.key(key)
                    assert w.ev("s.mode==='walk' && s.interiors.inside")
                if k=='east':
                    w.key('l')
                    p.click('#hostRoom')
                    assert '走出建筑' in p.inner_text('#roomInfo')
                    w.key('Escape')
                    assert w.ev("!s.room.active&&s.game==='explore'")
                print(k, w.ev('at()'),flush=True)
            assert not errors,errors
        except Exception:
            print(errors,w.ev("""()=>[document.querySelector('dialog[open]')?.id,
              window.at?.(),window.action?.(),campus.state.game]"""))
            w.shot('failure')
            raise
        finally:b.close()
if __name__=='__main__':main()
