# 漫游交大 · 上海交通大学闵行校区

[**开始漫游**](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/)　·　[东中院](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?view=visit-east)　·　[主图书馆](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?view=visit-main)　·　[三餐](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?view=visit-dining3)　·　[九曲桥](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?view=visit-lotus)

这是上海交通大学闵行校区的非官方三维模型和 WebGL 2 漫游模拟器。打开即到思源门。剧情、射击与联机对战已独立到[交大 GTA](https://xiaoxiaowilliamwang.github.io/SJTU-GTA/)。

[**B 站实机演示 · 三餐室内漫游，点一杯生椰拿铁**](https://www.bilibili.com/video/BV1fDSazwEVf/)

我想让第一次来交大的人也能认出从校门到教室的路。接下来会重点打磨建筑比例、室内布局和沿途细节，尝试把这些场景拍成校园宣传短片。也希望未来能与校方合作，校对模型、制作校园导览。

![思源门从三角网格到完整模型的过渡](images/cover.jpg)

## 步行进楼

按 **G** 选择「可进入的建筑」，或在 **M** 地图中搜索地名后点「传送至门口」。步行靠近门扇，按 **E** 或点屏幕提示开门，等门打开后向前走。进入后按 **M** 看楼层图，用 **Tab → 操作说明** 查看当前位置的交互。

步行时按 **← / →** 原地转身，**A / D** 横移。坐下、拎购物篮时也能用鼠标或手指拖动画面向四周看。查看商品时拖动会旋转包装，按 **C** 放回后恢复转身。

东中院一楼玻璃连廊里，走到红沙发前，低头看白茶几上的《漫游交大》。按 **E** 或点互动提示，翻开立体书里的红砖中庭。再次操作可以合上它。

| 地点 | 体验 |
| --- | --- |
| [东中院](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?view=visit-east) | 上楼、自习、智慧屏、充电、寄存和影展 |
| [主图书馆](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?view=visit-main) | 找座、借还书、阅读和留言 |
| [第一餐饮大楼](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?view=visit-dining1) | 排队点餐、二楼自选、用餐还盘 |
| [第二餐饮大楼](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?view=visit-dining2) | 生煎、自选菜和绿园露台 |
| [第三餐饮大楼](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?view=visit-dining3) | 米线、甜品、民族风味餐厅 |
| [第四餐饮大楼](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?view=visit-dining4) | 美食广场、扶梯、二楼选座。点餐尚未开放 |
| [教育超市交大二店](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?view=visit-market) | 取篮、选购、扫码和小票 |
| [甜魔咖啡](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?view=visit-coffee) | 点单、甜品、窗边阅读 |
| [捭阖塘咖啡店](https://xiaoxiaowilliamwang.github.io/SJTU-Minhang/?view=visit-lotus) | 冷热饮、平台临水门、九曲桥 |

当前仅上表地点开放室内。其他景点仍可在校园中参观外观。按 **L** 可以邀请好友同行，室内互动仅限单人漫游，离开好友房间后恢复。早期 Release 里的离线文件对应历史版本，最新体验请使用在线站点或自行构建。

[操作说明](web/README.md) · [从源码构建](BUILD.md) · [场景参考](docs/interiors/references.md)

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
