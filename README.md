# lowpoly-biome-engine

从 `lowpoly-biome-maps/biome-explorer.html` 拆出的 **React + Vite + TypeScript + Three.js** 引擎化重构项目。

## 架构

- **React**：仅 UI（Panel / Hud / CanvasHost）
- **Engine**：`Game` 主循环 + Systems + SceneManager；世界命令式构建（非 R3F）
- **Facade**：UI ↔ 引擎唯一通道

## 开发

```bash
npm install
npm run dev
```

## 当前进度

- [x] 引擎核：Game / Time / Input / World / Facade / RendererHost
- [x] plains：地形 + 土路 + 湖泊鱼草 + 花丛蝴蝶 + 弯曲草叶 + 远山剪影 + 树/草/石 + 动物飞鸟
- [x] 玩家 / 双跳 / 步态膝弯与贴地起伏 / 分群系镜头 lookAt / 昼夜雾 / 群系切换加载态
- [x] 战斗：刷怪、J 近战扇形、暴击飘字、受击闪红、R 复活；村庄安全区
- [x] 专属地貌：雪山盘山路+木质路标+雪松可站立枝叶 / 峡谷河桥绳索扶手与阴影 / 雨林瀑布舞台+巨树藤蔓 / 冰湖平面反射+滑行脚印企鹅编队 / 火山熔岩双层喷发+岸线描边
- [x] 新手村 v14：广场地标、路网截路、路侧房、村界/路侧栅栏花带、农田循环、马棚马匹、村民 NPC、烟火钟摆；建筑建模对齐 legacy（民居/祠堂/铁匠/杂货/钟楼/拱门/灯笼/水井）
- [x] 群系场景动态 import 拆包；three / react vendor 拆包；平原湖面 CubeCamera envMap

旧 Demo 对照：`../lowpoly-biome-maps/biome-explorer.html`
