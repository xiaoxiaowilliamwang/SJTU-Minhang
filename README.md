# 上海交通大学闵行校区 · SJTU Minhang

[**在线漫游**](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/)　·　[下载离线漫游](https://github.com/xiaoxiaowilliamwang/SJTU-Minhang/releases/latest/download/SJTU-Walk.zip)　·　[模型下载](https://github.com/xiaoxiaowilliamwang/SJTU-Minhang/releases/latest)　·　[操作说明](web/README.md)　·　[从源码构建](BUILD.md)

![思源门从三角网格到完整模型的过渡](images/cover.jpg)

从思源门出发，沿思源湖走到包图，或者骑车去三餐。你也可以直接飞到主图书馆上空，看看自己平时走的路。

这是上海交通大学闵行校区的非官方三维模型和 WebGL 2 漫游模拟器。我在 Codex 中用 GPT-6.3 Astra 辅助开发，参考校园电子地图、思源·交境、方块交大和公开实景资料，逐步调整建筑、校门、题字、树池与场地。欢迎用现场观察帮助校对。

## 三步进校园

1. [打开网页版，从思源门出发](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/)，也可以[直达三餐](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?third=1)或[主图书馆](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?library=1)。需要离线漫游时，下载 [SJTU-Walk.zip](https://github.com/xiaoxiaowilliamwang/SJTU-Minhang/releases/latest/download/SJTU-Walk.zip)，解压后用支持 WebGL 2 的电脑浏览器打开 **SJTU-Walk.html**。可以离线使用，无需安装 Python 或 Blender。
2. 按 **G**，输入「思源门」「三餐」「东转」或「南体」，按回车直达。按 **M** 打开地图，选择目的地。
3. 用 **WASD** 移动，拖动鼠标环顾。按 **1 / 2 / 3** 切换步行、骑行或飞行。靠近地图上标记的停放车辆后按 **E** 或 **4** 上车，驾驶中按 **E** 下车。自行车和汽车可以驶离道路，穿过草地和广场。用 **− / +** 调节移动速度或汽车自动跟随车速。手动开车时按住 **Shift** 可加大油门。按 **P** 跟随已规划的路线，按 **H** 隐藏界面。

点击左上角模式按钮，或按 **Tab** 打开菜单。选择「背景音乐」或按 **B**，可以开关背景音乐《湖畔慢行》。首次进入默认静音，浏览器会记住你的选择。

和朋友一起玩时，按 **L** 或通过菜单里的联机入口创建房间，把邀请链接或房间码分享给朋友。最多 6 人。雷达用编号标出好友，远处的好友会有方向箭头。游览时按 **L**，点击好友的距离即可在地图上跟随。房主需保持页面在线。按 **V** 后显示自己的血条。双方都进入对战模式时才会显示对方的血条，命中才会扣血。游戏优先尝试 WebRTC，连接不通会自动改用加密中转。短暂掉线后会自动重连。请只邀请信任的人。[联机说明](web/README.md#好友联机)

按 **V** 在游览和对战之间切换。游览时数字键 1–4 切换交通方式。进入对战时结束导航，锁定步行，保留联机小雷达，暂停大地图和传送功能。此时 **1** 选择主武器，**2** 选择手榴弹，**3** 选择烟雾弹。手机可点右上角的装备栏。可[直接体验对战模式](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?play=pulse)。

网页版按 **G** 搜「桥洞」可选择 S4 沿线的五处通道。也可以直接查看[宣怀大道通道](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?view=s4-3)、[凯旋门石狮子](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?view=lion)、[仰思坪的「百岁雄风」](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?view=eagle)，或[俯瞰二餐北侧的东15和东16](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?view=east15-16)。这些更新已包含在源码中，早期发布的下载包保留原版本。

网页版按位置加载场景，初次访问建议连接 Wi-Fi。打开左上角菜单或按 **Tab**，在「画质」一栏选择自动、流畅、均衡或高清，切换后立即生效。画面卡顿时可以试试[流畅档](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?quality=low)。GitHub 的绿色 Code 按钮下载的是源码，预生成的场景请从上方链接下载。

## 选择模型

| 下载 | 适合做什么 |
| --- | --- |
| [Blender 整校工程](https://github.com/xiaoxiaowilliamwang/SJTU-Minhang/releases/latest/download/SJTU-Blender.zip) | 编辑建筑和场景、切换 352 台相机、重新布光 |
| [368 个独立 GLB](https://github.com/xiaoxiaowilliamwang/SJTU-Minhang/releases/latest/download/SJTU-Landmarks.zip) | 挑一栋建筑或一个场地进行修改，配有[坐标还原说明](单体使用说明.md) |
| [整校分区 GLB](https://github.com/xiaoxiaowilliamwang/SJTU-Minhang/releases/latest/download/SJTU-Campus-GLB.zip) | 分区导入，另附主图书馆、思源湖和三餐场景 |

| 思源湖 · 燕云亭 | 主图书馆 |
| --- | --- |
| ![燕云亭](images/lake.jpg) | ![主图书馆](images/library.jpg) |
| 第三餐饮大楼 | 南区体育场 |
| ![三餐](images/third.jpg) | ![南体](images/south.jpg) |

上图为《循光》的离线渲染帧。浏览器采用[实时渲染](web/RENDERING.md)，光影、材质和植被精度会有差别。建筑比例、停车和设施位置含推算，导航仅用于虚拟体验。

## 参与校对

欢迎在 [Issues](https://github.com/xiaoxiaowilliamwang/SJTU-Minhang/issues) 写下地点、观察方向、拍摄时间和需要修改的细节。请只附有权分享的照片，遮挡路人面部和车牌。可先查看[思源门](GATELETTERS12.md)、[南体](SOUTH13.md)、[东转](EAST13.md)和[店铺招牌](SHOPS12.md)的依据。

## 许可和来源

代码采用 [MIT](LICENSE)，原创模型采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。地图 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，衍生数据库遵循 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。部分食堂题字改绘自 Jucember 的照片，沿用 CC BY-SA 3.0。校名、校徽、品牌标识等另有权利归属。详见[许可范围](NOTICE.md)及[参考资料](SOURCES.md)。

**English** · An unofficial, explorable 3D model of Shanghai Jiao Tong University’s Minhang campus. Download the offline walk above, unzip it and open SJTU-Walk.html in a WebGL 2 browser. Press 1–4 to walk, cycle, fly or drive. Source includes the Python scene generators, GIS data, WebGL renderer and navigation simulator.
