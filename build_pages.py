"""Create a static site from the same tile inputs as bundle.py. Run from repo root."""
from pathlib import Path
from base64 import b64decode
from hashlib import sha256
import json, re, shutil
from meshpack10 import encode

web = Path("web")
out = Path("build/pages")
if out.exists():
    shutil.rmtree(out)
(out / "mesh").mkdir(parents=True)
(out / ".nojekyll").touch()
for name in ("LICENSE", "NOTICE.md", "SHOPS12.md"):
    shutil.copy(name, out / name)

def emit(name, data):
    path = Path(name)
    dest = path.with_name(f"{path.stem}-{sha256(data).hexdigest()[:12]}{path.suffix}")
    (out / dest).write_bytes(data)
    return dest.as_posix()

# Many small objects always appear together. Keep their gzip streams separate
# inside a few shared responses, so each model can be decoded independently.
mesh = {}
group = []
def flush():
    if not group:
        return
    file = emit("mesh/group.bin", b"".join(data for _, data in group))
    offset = 0
    for key, data in group:
        mesh[key] = [file, offset, len(data)]
        offset += len(data)
    group.clear()

manifest = (web / "tiles.js").read_text()
for key in sorted(set(re.findall(r'"url":"(tiles/[atl]\d+\.js)"', manifest))):
    source = (web / key).read_text()
    url, payload = json.loads("[" + source.split("(",1)[1].split(")",1)[0] + "]")
    assert url == key
    data = encode(b64decode(payload, validate=True))
    if key.startswith("tiles/t") or len(data) > 350000:
        mesh[key] = [emit(f"mesh/{Path(key).stem}.bin", data), 0, len(data)]
    else:
        group.append((key, data))
        if sum(len(b) for _,b in group) > 430000:
            flush()
flush()
assert len(mesh) == manifest.count('"url":') and mesh
manifest += '\nwindow.MESH_FILES=' + json.dumps(mesh,separators=(',',':')) + ';\n'
renderer = (web / "render.js").read_text()
offline = (web / "packed.inc").read_text()
decoder = offline[:offline.index(' const jobs=')]
stream = (web / "stream.inc").read_text()
renderer = renderer[:renderer.index(" window.tileData=")] + decoder + stream + renderer[renderer.index(" function pump()"):]
html = (web / "index.html").read_text()
music = emit("lakeside.mp3", (web / "lakeside.mp3").read_bytes())
html = html.replace('"lakeside.mp3"', f'"{music}"')
for name in ["style.css","data.js","tiles.js","impacts.js","avatar.js","render.js","blasters.js","pulse-sound.js","arena.js","pulse.js","peerjs.js","room-net.js","room.js","app.js"]:
    contents = {"render.js":renderer, "tiles.js":manifest}.get(name) or (web / name).read_text()
    if name=="style.css":
        contents += '\n'+(web/'online.css').read_text()
    html = html.replace('"'+name+'"', '"'+emit(name,contents.encode())+'"')
splash = (web / 'loading.html').read_text()
html = re.sub(r'<div id="loading">.*?</div>', lambda _:splash, html, count=1)
html = html.replace('<title>上海交通大学闵行校区</title>', '''<title>上海交通大学闵行校区 · 3D 漫游模拟器</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%23932332'/%3E%3Cpath d='M4 25H28M8 25V12L16 6L24 12V25M13 25V16H19V25' fill='none' stroke='white' stroke-width='2'/%3E%3C/svg%3E">
<meta name="description" content="打开浏览器逛上海交大闵行校区，步行、骑车、开车或飞行。独立制作的开源 3D 校园。">''')
(out/'index.html').write_text(html)
print(len(mesh),'models •',len(list((out/'mesh').glob('*.bin'))),'bundles •',round(sum(p.stat().st_size for p in out.rglob('*') if p.is_file())/1e6,2),'MB')
