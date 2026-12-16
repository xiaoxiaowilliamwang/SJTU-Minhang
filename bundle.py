from meshpack10 import encode
import json,re,base64
from pathlib import Path
web=Path('web')
data={}
for p in sorted((web/'tiles').glob('*.js')):
 url,s=json.loads('['+p.read_text().split('(',1)[1].split(')')[0]+']')
 data[url]=base64.b64encode(encode(base64.b64decode(s))).decode()
html=(web/'index.html').read_text()
music=base64.b64encode((web/'lakeside.mp3').read_bytes()).decode()
html=html.replace('src="lakeside.mp3"', 'src="data:audio/mpeg;base64,'+music+'"')
html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+(web/'style.css').read_text()+'</style>')
for f in re.findall('<script src="([^"]+)"></script>',html):
 js=(web/f).read_text()
 if f=='render.js':
  js=js[:js.index(' window.tileData=')]+(web/'packed.inc').read_text()+js[js.index(' function pump()'):]
  js='window.TILE_BYTES='+json.dumps(data,separators=(',',':'))+';\n'+js
 html=html.replace('<script src="'+f+'"></script>','<script>'+js+'</script>')
Path('SJTU-Walk.html').write_text(html)
