# 从源码生成校园

所有命令都从仓库根目录执行。推荐 Python 3.13，下面以 macOS 或 Linux 为例。Python 仅用于重建。只想漫游时可直接[打开网页版](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/)，或使用 [Release](https://github.com/xiaoxiaowilliamwang/SJTU-Minhang/releases/latest) 中的离线 HTML。

## 生成网页

先从 [Noto CJK](https://github.com/notofonts/noto-cjk/tree/main/Sans/OTF/SimplifiedChinese) 取得 NotoSansCJKsc-Medium.otf，修改下方字体路径。Windows PowerShell 可用 `$env:SJTU_FONT` 设置字体文件。字体仅供生成普通文字，专门校对的题字采用仓库内的轮廓。

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
export SJTU_FONT="/path/to/NotoSansCJKsc-Medium.otf"
python generate.py base buildings environment export
python -c "from shutil import copyfile; copyfile('build/instances.json','gis/instances.json')"
python web/prepare.py
python database.py
python bundle.py
```

在新目录中构建。上述命令将重写生成的瓦片、路网和导出文件。请仅使用本地生成的 build 缓存，里面有 Python pickle 文件。打开根目录的 SJTU-Walk.html 即可使用。调试时也可用 `python -m http.server 8080 --bind 127.0.0.1 --directory web` 后访问 http://127.0.0.1:8080/ 。

## 构建在线漫游

完成上述网页构建后，使用同一份模型瓦片生成静态网站。每次构建会清空 `build/pages/` 并重新生成。离线版 HTML 保留在根目录。

```sh
python build_pages.py
python -m http.server 8080 --bind 127.0.0.1 --directory build/pages
```

浏览器打开 http://127.0.0.1:8080/ 。发布时将 `build/pages/` 内的文件（含 `.nojekyll` 和 `mesh/`）一起放在网站目录。本项目用 `gh-pages` 分支根目录发布。模型使用相对路径，需通过 HTTP 或 HTTPS 加载。首次进入先加载附近场景，随后补充远景和精细模型。

如已安装 Chrome，可在仓库根目录用 `python -m pip install playwright` 安装测试工具，再执行 `python qa/pages.py`。脚本会临时启动本地服务，检查首屏、四种移动模式、三餐定位和窄屏布局。

`python qa/pulse.py` 检查第一人称界面、模型表面弹孔、音效开关和触屏操作。可在命令后附加网页版地址或离线文件的 `file://` 地址。

## 可选的模型导出

生成网页之后，在同一环境中运行下面的命令。Blender 导出单独需要 bpy，本版检查使用 bpy 5.3.1。

```sh
python gltf.py base
python gltf.py
python sites_glb.py
python library_glb.py
python third_glb.py
python lake_glb.py
python -m pip install bpy==5.3.1
python blender_scene.py
```

整校工程使用 ENU 米制坐标。glTF 采用东、上、南三轴。场景几何从 generate.py 进入，站牌和迎宾牌见 welcome11.py，南体与东转见 south13.py、east13.py。修改地标后需要检查 web/prepare.py 的路网、web/app.js 的碰撞和 closeups12.py 的近景机位。

## 检查

安装 Node.js 后可执行以下控制器和路网测试。最后两项用 Python 检查车辆与禁停区域。

```sh
node qa/driving.cjs
node qa/underpasses.cjs
node qa/site10.cjs
node qa/places13.cjs
node qa/closeups12.cjs
node qa/routes.cjs
node qa/tiles.cjs
python qa/check_parking12.py
python qa/check_cycles12.py
```

本版重建环境使用 Python 3.13、NumPy 2.5.5、Shapely 2.2.0、SciPy 1.18.1、pyproj 3.8.0、Pillow 13.0.0、fonttools 4.69.1。历史校对文档中的旧版对照图和中间文件未随源码分发。
