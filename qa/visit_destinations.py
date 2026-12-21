"""Check G and M search using real keyboard input and the registered entry poses."""
import argparse

from interior_views import launch, server, sync_playwright


DOORS = [
    ('east', '东中院', '东中院'),
    ('main', '图书馆', '图书馆'),
    ('dining1', '一餐', '第一食堂'),
    ('dining2', '二餐', '第二餐饮大楼'),
    ('dining3', '三餐', '第三食堂'),
    ('dining4', '四餐', '第四餐厅'),
    ('market', '教育超市', '教育超市'),
    ('lotus', '瑞幸', '湖畔咖啡'),
    ('coffee', 'TIMO', '甜魔咖啡'),
]


def check(page, url):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url, wait_until='domcontentloaded', timeout=90000)
    page.wait_for_function('window.campus?.ready', timeout=90000)
    if page.evaluate("campus.state.game==='menu'"):
        page.click('[data-game="explore"]')
    page.set_default_timeout(12000)
    for mode in ('g', 'm'):
        field = '#viewQuery' if mode == 'g' else '#query'
        for site, shortcut, name in DOORS:
            word = shortcut if mode == 'g' else name
            page.keyboard.press(mode)
            page.fill(field, word)
            page.press(field, 'Enter')
            if mode == 'm':
                if site == 'main':
                    assert page.inner_text('#selected') == '主图书馆'
                    assert '包玉刚图书馆' in page.inner_text('#matches')
                assert page.inner_text('#warp') == '传送至门口', word
                page.click('#warp')
            page.wait_for_function("""id => {
              const {game,mode,interiors,player} = campus.state;
              const site = interiors.scene?.site;
              if (game!=='explore' || mode!=='walk' || site?.id!==id || interiors.inside) return false;
              const [,u,v,a] = site.entry, p = site.local(player.x,player.y);
              return Math.hypot(p.x-u,p.y-v)<.18 && Math.cos(player.yaw-site.yaw(a))>.995;
            }""", arg=site)
            print(mode, word, site, flush=True)
    page.keyboard.press('m')
    for word in ('包玉刚图书馆', '李政道图书馆', '东10教育超市', '麦当劳', '蔬果每日'):
        page.fill('#query', word)
        assert page.is_visible('#warp') and page.inner_text('#warp') == '传送至附近', word
    assert not errors, errors


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--directory', default='build/pages')
    parser.add_argument('--url')
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = launch(pw)
        try:
            check(browser.new_page(), args.url or server(args.directory))
        finally:
            browser.close()
