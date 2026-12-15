# TokenGotchi 设计交接（给 Orca 里的 agent）

> 这个文件夹来自 Claude 里的设计对话，会被持续更新。每次开工：
> 1. 先读 `CHANGELOG.md` 最新条目，把其中「代码要跟进」的设计变更同步到代码；
> 2. 再按需读本文件、`README.md`（品牌手册）和组件文档。
>
> 这个文件夹只由设计侧改写：在代码里别改这里的文件，有问题写进 `QUESTIONS.md` 留给设计侧。
>
> **和仓库根目录 `ART-HANDOFF.md` 的关系**：ART-HANDOFF 定产品规则（画面流程、数值、阈值、状态列表、素材路径与尺寸），这里定视觉风格（颜色、字体、像素规则、组件外观、手感）。两边冲突时，数值和流程按 ART-HANDOFF，外观按这里，并把冲突写进 `QUESTIONS.md`。

## 项目是什么

TokenGotchi = 电子宠物 × 千禧年网页小镇 × 多 Agent 管理。每个游戏行为对应一个真实 Agent 功能：

| 游戏 | 真实功能 |
|---|---|
| 喂食（拖食物给宠物） | 分配 Token 预算 |
| 饱腹度 / 体力 / 记忆 | Token 预算 / 服务商剩余额度 / Context Window |
| 宠物状态帧 idle/work/ask/hungry/happy/sleep | Agent 空闲 / 执行中 / 等批准 / 预算低 / 任务被验收 / 下线 |
| 学技能、装备道具 | Skills、MCP 工具 |
| 信箱 | 待批准请求（Approval） |
| 经验值 | 被验收的任务（不是 Token 消耗量） |

原型里已经跑通：孵化、真实 Codex 对话、Token 消耗、拖拽喂食、工作状态、角色移动。

## 已定下的视觉方向（v3：插画世界 + 像素宠物）

- **场景、主人 Ran、所有界面保持现在的千禧年网页游戏插画风**（`web/art/room.png`、`sprites.png` 里的 Ran、现有 HUD 和聊天栏），不改。
- **只有宠物（Mochi、Pip、Momo）换成拓麻歌子式彩色像素**：整数倍放大、最近邻采样、两帧跳动。
- 宠物是「住在网页里的电子宠物」：世界是手绘的，宠物是数码的。

## 文件

| 路径 | 内容 |
|---|---|
| `CHANGELOG.md` | 设计变更记录，每次开工先读最新一条 |
| `README.md` | 品牌手册：两个世界、色彩、字体、角色绘制规范、游戏手感、语气、禁忌 |
| `tokens.json` / `styles/tokens.css` | 设计 token |
| `styles/tokengotchi.css` | 组件与主画面样式（`.tg-*`） |
| `components/RoomScene.html` | **主画面目标效果图**（1585×992）：现有插画树屋 + 像素宠物 |
| `components/<Name>.html` + `.md` | 其他组件：GameWindow、EggDevice、PixelButton、StatMeter、SpeechBubble、ItemSlot、RewardPop、PetCard |
| `assets/` | 设计源文件（SVG / PNG）：Scenes、Characters、Props、Food、Icons、Pets(LCD) |
| `export/pets-pixel/` | **这次要用的**：像素宠物 1× PNG（Mochi 七帧 18×20、Pip 18×18、Momo 16×20），代码里整数倍放大 |
| `export/` 其他目录 | v2 全像素方案的导出，**现在不用**，路径和尺寸按 ART-HANDOFF：`home/back.png` 2880×1800、`home/bowl-*.png`、`pets/mochi/{idle,hungry,eat,work,wait,happy,sleep,portrait}.png` 512×512 脚底 (256,448)、`pets/pip|momo/idle.png`、`player/ran-idle.png` 512×768 脚底 (256,704)、`food/{berry,onigiri,bento}.png` 256×256 |
| `index.html` | 所有组件一页预览 |

## 下一个任务（只做这一个）

把三只宠物换成像素版，其他全部不动。目标效果见 `components/RoomScene.html`。

1. 把 `design/tokengotchi-design/export/pets-pixel/*.png` 复制到 `web/art/pets/`。
2. `web/art.js`：
   - `custom` 填上 `Mochi:'/art/pets/mochi-idle.png'`、`eat:'/art/pets/mochi-eat.png'`、`work:'/art/pets/mochi-work.png'`、`Pip:'/art/pets/pip.png'`、`Momo:'/art/pets/momo.png'`。其余 Mochi 帧（hungry / wait / happy / sleep）也注册进去，现有状态里能对上的就用上（预算低 → hungry，等批准 → wait，回答完成 → happy），对不上的先不接。
   - `positions` 的宽度改成整数倍：`Mochi:[695,760,180]`（×10）、`Pip:[204,754,198]`（×11）、`Momo:[952,465,128]`（×8）。现有缩放公式 `w/max(width,height*.71)` 对这些尺寸正好得到整数。
3. `web/game.js`：
   - 加载后对这些像素贴图设最近邻采样：`this.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST)`；宠物的坐标取整，避免半像素模糊。
   - 宠物的浮动从 sine 平滑 tween 改成两帧跳：每 500ms 在 `y=0` 和 `y=-倍数`（上移 1 个像素）之间切换。Ran 保持原来的平滑动画。
   - 阴影椭圆保留。
4. 不改 `room.png`、`sprites.png`、Ran、HUD、聊天栏、气泡、数值逻辑。旧宠物在 sprites.png 里保留，`custom` 清空就能切回。

改完截图和 `components/RoomScene.html` 对比。

## 要保持的原则

- 游戏化是为了让 Agent 更好懂、更好管，不能让操作更绕：高频操作（喂食、批准、开始工作）在任何画面一键可达。
- 素材不够时按 README 的「角色绘制规范」画新的 SVG 像素图，不要用 emoji 或外部图库，也不要复刻任何现成游戏的角色。
